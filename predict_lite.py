"""Single-image inference using the float32 export of the trained Keras model."""

from pathlib import Path
from threading import Lock

import numpy as np
import simplejpeg
from ai_edge_litert.interpreter import Interpreter
from PIL import Image

from config import Config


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
    x = preprocess(image_path)
    with inference_lock:
        model.set_tensor(input_tensor["index"], x)
        model.invoke()
        score = float(model.get_tensor(output_tensor["index"])[0, 0])
    label = int(score >= Config.CONFIDENCE_THRESHOLD)
    return {
        "file": str(image_path),
        "prediction": Config.CLASS_NAMES[label],
        "confidence": round(score if label else 1 - score, 4),
        "raw_score": round(score, 4),
    }
