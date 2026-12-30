"""Single-image inference using the float32 export of the trained Keras model."""

from pathlib import Path
from threading import Lock

import numpy as np
import simplejpeg
from ai_edge_litert.interpreter import Interpreter
from PIL import Image

class Config:
    MODEL_SAVE_PATH = Path(__file__).with_name("classifier.tflite")
    IMAGE_SIZE = (224, 224)
    CONFIDENCE_THRESHOLD = 0.5
    CLASS_NAMES = ("Real Image", "AI Generated Image")



model = Interpreter(
    model_path=str(Config.MODEL_SAVE_PATH.with_suffix(".tflite")), num_threads=1
)
model.allocate_tensors()
input_tensor, = model.get_input_details()
output_tensor, = model.get_output_details()
inference_lock = Lock()


def _coordinates(size, target):
    # Match tf.image.resize's half-pixel centers without a full-size float copy.
    x = (np.arange(target, dtype=np.float32) + 0.5) * np.float32(size / target) - 0.5
    x = x.clip(0, size - 1)
    lo = x.astype(np.int32)
    return lo, np.minimum(lo + 1, size - 1), x - lo.astype(np.float32)


def preprocess(image_path):
    with Image.open(image_path) as img:
        if img.format == "JPEG" and img.mode in ("L", "RGB"):
            # TensorFlow decodes JPEGs with the fast integer IDCT.
            pixels = simplejpeg.decode_jpeg(
                Path(image_path).read_bytes(), colorspace="RGB", fastdct=True
            )
        else:
            pixels = np.asarray(img.convert("RGB"))
    height, width = Config.IMAGE_SIZE
    y0, y1, dy = _coordinates(pixels.shape[0], height)
    x0, x1, dx = _coordinates(pixels.shape[1], width)

    def interpolate(rows):
        left = pixels[rows[:, None], x0].astype(np.float32)
        right = pixels[rows[:, None], x1].astype(np.float32)
        return left + (right - left) * dx[None, :, None]

    top = interpolate(y0)
    resized = top + (interpolate(y1) - top) * dy[:, None, None]
    return resized[None, ...]


def predict_image(image_path):
    return classify(preprocess(image_path))


def classify(x):
    with inference_lock:
        model.set_tensor(input_tensor["index"], x)
        model.invoke()
        score = float(model.get_tensor(output_tensor["index"])[0, 0])
    label = int(score >= Config.CONFIDENCE_THRESHOLD)
    return {
        "prediction": Config.CLASS_NAMES[label],
        "confidence": round(score if label else 1 - score, 4),
        "raw_score": round(score, 4),
    }

from http.server import BaseHTTPRequestHandler
from tempfile import NamedTemporaryFile
import json


class handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_GET(self):
        self.reply(200, {"success": True, "model": "EfficientNetB0"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        if not 0 < length <= 4 * 1024 * 1024:
            return self.reply(413, {"success": False})
        try:
            if self.headers.get_content_type() == "application/x-rgb-f32":
                if length != 224 * 224 * 3 * 4:
                    return self.reply(400, {"success": False})
                x = np.frombuffer(self.rfile.read(length), dtype="<f4").reshape(1,224,224,3)
                if not np.isfinite(x).all() or x.min() < 0 or x.max() > 255:
                    return self.reply(400, {"success": False})
                return self.reply(200, {"success": True, **classify(x)})
            with NamedTemporaryFile() as f:
                f.write(self.rfile.read(length))
                f.flush()
                with Image.open(f.name) as img:
                    if img.width * img.height > 24000000:
                        return self.reply(413, {"success": False})
                result = predict_image(f.name)
        except (OSError, ValueError, Image.DecompressionBombError):
            return self.reply(400, {"success": False})
        self.reply(200, {"success": True, **result})
