"""
AI Image Forensics Platform - gradcam.py
Generate Grad-CAM visualization for a prediction.
"""

from pathlib import Path
import cv2
import numpy as np
import tensorflow as tf

from config import Config
from model import load_model

Config.create_directories()

def preprocess(image_path):
    img = tf.keras.utils.load_img(image_path, target_size=Config.IMAGE_SIZE)
    arr = tf.keras.utils.img_to_array(img)
    arr = np.expand_dims(arr, 0)
    return img, arr

def find_last_conv_layer(model):
    for layer in reversed(model.layers):
        try:
            shape = layer.output_shape
            if len(shape) == 4:
                return layer.name
        except Exception:
            pass
    raise ValueError("No convolutional layer found.")

def make_gradcam_heatmap(img_array, model, last_conv_name):
    grad_model = tf.keras.models.Model(
        [model.inputs],
        [model.get_layer(last_conv_name).output, model.output]
    )

    with tf.GradientTape() as tape:
        conv_out, preds = grad_model(img_array)
        loss = preds[:, 0]

    grads = tape.gradient(loss, conv_out)
    pooled = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_out = conv_out[0]

    heatmap = conv_out @ pooled[..., tf.newaxis]
    heatmap = tf.squeeze(heatmap)
    heatmap = tf.maximum(heatmap, 0) / (tf.reduce_max(heatmap) + 1e-8)
    return heatmap.numpy()

def overlay(image_path, heatmap, alpha=0.4):
    image = cv2.imread(str(image_path))
    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    heatmap = cv2.resize(heatmap, (image.shape[1], image.shape[0]))
    heatmap = np.uint8(255 * heatmap)
    heatmap = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)

    output = cv2.addWeighted(image, 1-alpha, heatmap, alpha, 0)

    out_path = Config.OUTPUTS_DIR / (Path(image_path).stem + "_gradcam.jpg")
    cv2.imwrite(str(out_path), cv2.cvtColor(output, cv2.COLOR_RGB2BGR))
    return out_path

def generate(image_path):
    model = load_model()
    _, arr = preprocess(image_path)

    preds = model.predict(arr, verbose=0)[0][0]
    label = Config.CLASS_NAMES[int(preds >= Config.CONFIDENCE_THRESHOLD)]

    last_conv = find_last_conv_layer(model)
    heatmap = make_gradcam_heatmap(arr, model, last_conv)
    output = overlay(image_path, heatmap)

    print(f"Prediction : {label}")
    print(f"Confidence : {preds:.4f}")
    print(f"Saved Grad-CAM : {output}")
    return output

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True, help="Image path")
    args = parser.parse_args()

    generate(args.image)
