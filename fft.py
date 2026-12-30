"""
AI Image Forensics Platform - fft.py
Frequency-domain analysis using Fast Fourier Transform (FFT).
"""

from pathlib import Path
import argparse

import cv2
import numpy as np

from config import Config

Config.create_directories()


def compute_fft(image_path):
    image = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)

    if image is None:
        raise FileNotFoundError(f"Unable to read image: {image_path}")

    if Config.LITE_RUNTIME:
        # A real input has a conjugate-symmetric spectrum. Compute one half
        # in single precision and avoid two full complex128 arrays.
        from scipy.fft import rfft2

        width = image.shape[1]
        half = np.abs(rfft2(image.astype(np.float32), overwrite_x=True, workers=1))
        np.log1p(half, out=half)
        half *= 20
        magnitude = np.empty(image.shape, dtype=np.float32)
        magnitude[:, :half.shape[1]] = half
        mirrored = half[:, 1:(width + 1) // 2][:, ::-1]
        magnitude[0, half.shape[1]:] = mirrored[0]
        magnitude[1:, half.shape[1]:] = mirrored[:0:-1]
        del mirrored, half
        return image, np.fft.fftshift(magnitude)

    fft = np.fft.fft2(image)
    fft_shift = np.fft.fftshift(fft)

    magnitude = 20 * np.log(np.abs(fft_shift) + 1)

    return image, magnitude


def save_visualization(original, spectrum, image_path):
    import matplotlib.pyplot as plt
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


def plot_size(data):
    # Each panel of the 300 dpi plot is at most 1500 pixels wide.
    scale = 1500 / max(data.shape)
    if scale >= 1:
        return data
    size = tuple(max(1, round(n * scale)) for n in data.shape[::-1])
    return cv2.resize(data, size, interpolation=cv2.INTER_AREA)

def generate_fft(image_path):

    original, spectrum = compute_fft(image_path)
    if Config.LITE_RUNTIME:
        original, spectrum = plot_size(original), plot_size(spectrum)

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
