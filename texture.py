"""
AI Image Forensics Platform - texture.py
Texture feature extraction using LBP, GLCM and entropy.
"""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from skimage.feature import graycomatrix, graycoprops, local_binary_pattern
from skimage.measure import shannon_entropy

from config import Config

Config.create_directories()

RADIUS = 2
POINTS = 8 * RADIUS

def extract_features(image_path):
    img = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
    if img is None:
        raise FileNotFoundError(image_path)

    if Config.LITE_RUNTIME:
        # Uniform LBP codes fit in a byte. Include neighboring rows so that
        # strip boundaries have the same pixels as the full-frame calculation.
        lbp = np.empty_like(img)
        for start in range(0, img.shape[0], 256):
            stop = min(start + 256, img.shape[0])
            top = max(0, start - RADIUS)
            block = local_binary_pattern(img[top:stop + RADIUS], POINTS, RADIUS, method="uniform")
            lbp[start:stop] = block[start - top:stop - top]
    else:
        lbp = local_binary_pattern(img, POINTS, RADIUS, method="uniform")
    hist, _ = np.histogram(lbp.ravel(),
                           bins=np.arange(0, POINTS + 3),
                           range=(0, POINTS + 2))
    hist = hist.astype(float)
    hist /= (hist.sum() + 1e-8)

    glcm = graycomatrix(
        img,
        distances=[1],
        angles=[0],
        levels=256,
        symmetric=True,
        normed=True
    )

    features = {
        "contrast": float(graycoprops(glcm, "contrast")[0,0]),
        "dissimilarity": float(graycoprops(glcm, "dissimilarity")[0,0]),
        "homogeneity": float(graycoprops(glcm, "homogeneity")[0,0]),
        "energy": float(graycoprops(glcm, "energy")[0,0]),
        "correlation": float(graycoprops(glcm, "correlation")[0,0]),
        "ASM": float(graycoprops(glcm, "ASM")[0,0]),
        "entropy": float(shannon_entropy(img)),
        "lbp_histogram": hist.tolist()
    }

    return img, lbp, features

def save_outputs(img, lbp, features, image_path):
    stem = Path(image_path).stem

    import matplotlib.pyplot as plt
    fig = plt.figure(figsize=(10,4))
    plt.subplot(1,2,1)
    plt.imshow(img,cmap="gray")
    plt.title("Original")
    plt.axis("off")

    plt.subplot(1,2,2)
    plt.imshow(lbp,cmap="gray")
    plt.title("LBP Texture")
    plt.axis("off")

    fig.tight_layout()
    img_out = Config.OUTPUTS_DIR / f"{stem}_texture.png"
    plt.savefig(img_out, dpi=300)
    plt.close(fig)

    json_out = Config.REPORTS_DIR / f"{stem}_texture_features.json"
    with open(json_out,"w",encoding="utf-8") as f:
        json.dump(features,f,indent=2)

    return img_out, json_out

def generate_texture(image_path):

    img, lbp, features = extract_features(image_path)
    if Config.LITE_RUNTIME:
        from fft import plot_size
        img, lbp = plot_size(img), plot_size(lbp)

    image_out, json_out = save_outputs(
        img,
        lbp,
        features,
        image_path,
    )

    return image_out, json_out

def analyze(image_path):
    img, lbp, feats = extract_features(image_path)
    img_out, json_out = save_outputs(img, lbp, feats, image_path)

    print("Texture Analysis Complete")
    print(f"Visualization : {img_out}")
    print(f"Features      : {json_out}")
    print("\nSummary")
    for k,v in feats.items():
        if k!="lbp_histogram":
            print(f"{k:15}: {v}")

if __name__=="__main__":
    parser = argparse.ArgumentParser(description="Texture analysis")
    parser.add_argument("--image", required=True)
    args = parser.parse_args()
    analyze(args.image)
