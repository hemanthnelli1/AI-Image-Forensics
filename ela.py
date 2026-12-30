"""
AI Image Forensics Platform - ela.py
Error Level Analysis (ELA) for image forensics.
"""

from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance
import argparse

from config import Config

Config.create_directories()

def generate_ela(image_path, quality=90, scale=15):
    image_path = Path(image_path)

    original = Image.open(image_path).convert("RGB")

    temp_path = Config.OUTPUTS_DIR / "__ela_temp.jpg"
    original.save(temp_path, "JPEG", quality=quality)

    recompressed = Image.open(temp_path)

    diff = ImageChops.difference(original, recompressed)
    original.close()
    recompressed.close()

    extrema = diff.getextrema()
    max_diff = max([v[1] for v in extrema])

    if max_diff == 0:
        max_diff = 1

    factor = 255.0 / max_diff
    factor *= scale

    ela_image = ImageEnhance.Brightness(diff).enhance(factor)
    diff.close()

    output_path = Config.OUTPUTS_DIR / f"{image_path.stem}_ELA.png"
    ela_image.save(output_path)

    try:
        temp_path.unlink()
    except Exception:
        pass

    return output_path


def analyze(image_path):
    output = generate_ela(image_path)

    print("=" * 50)
    print("Error Level Analysis Complete")
    print("=" * 50)
    print(f"Input Image : {image_path}")
    print(f"ELA Output  : {output}")
    print("\nInterpretation:")
    print("- Uniform dark image -> likely unmodified.")
    print("- Bright isolated regions -> possible manipulation.")
    print("- AI-generated images may show abnormal compression patterns.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate Error Level Analysis image")
    parser.add_argument("--image", required=True, help="Path to image")
    parser.add_argument("--quality", type=int, default=90, help="JPEG quality (default=90)")
    parser.add_argument("--scale", type=float, default=15, help="Brightness scaling factor")

    args = parser.parse_args()

    generate_ela(args.image, args.quality, args.scale)

    analyze(args.image)
