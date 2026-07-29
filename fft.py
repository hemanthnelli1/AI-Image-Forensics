"""
AI Image Forensics Platform - fft.py
Frequency-domain analysis using Fast Fourier Transform (FFT).
"""

from pathlib import Path
import argparse

import cv2
import numpy as np
import matplotlib.pyplot as plt

from config import Config

Config.create_directories()


def compute_fft(image_path):
    image = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)

    if image is None:
        raise FileNotFoundError(f"Unable to read image: {image_path}")

    fft = np.fft.fft2(image)
    fft_shift = np.fft.fftshift(fft)

    magnitude = 20 * np.log(np.abs(fft_shift) + 1)

    return image, magnitude


def save_visualization(original, spectrum, image_path):
    fig = plt.figure(figsize=(10, 5))

    plt.subplot(1, 2, 1)
    plt.imshow(original, cmap="gray")
    plt.title("Original")
    plt.axis("off")

    plt.subplot(1, 2, 2)
    plt.imshow(spectrum, cmap="inferno")
    plt.title("FFT Magnitude Spectrum")
    plt.axis("off")

    output = Config.OUTPUTS_DIR / f"{Path(image_path).stem}_fft.png"
    fig.tight_layout()
    plt.savefig(output, dpi=300)
    plt.close(fig)

    return output

def generate_fft(image_path):

    original, spectrum = compute_fft(image_path)

    return save_visualization(
        original,
        spectrum,
        image_path,
    )


def analyze(image_path):
    original, spectrum = compute_fft(image_path)
    output = save_visualization(original, spectrum, image_path)

    print("=" * 60)
    print("Fast Fourier Transform Analysis")
    print("=" * 60)
    print(f"Input Image : {image_path}")
    print(f"Output File : {output}")
    print("\nInterpretation:")
    print("- Bright center: Low-frequency information.")
    print("- Outer regions: High-frequency details.")
    print("- Repeating peaks or grid-like patterns may indicate")
    print("  AI-generated textures or image manipulation.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="FFT Image Analysis")
    parser.add_argument("--image", required=True, help="Path to image")

    args = parser.parse_args()

    analyze(args.image)
