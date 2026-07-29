"""
AI Image Forensics Platform - compression.py
JPEG compression forensic analysis.
"""

import argparse
import json
from pathlib import Path

from PIL import Image
import numpy as np

from config import Config

Config.create_directories()


def estimate_compression(image_path):
    image_path = Path(image_path)

    img = Image.open(image_path)

    width, height = img.size
    size_bytes = image_path.stat().st_size

    bpp = (size_bytes * 8) / (width * height)

    quant_tables = img.quantization if hasattr(img, "quantization") else None

    result = {
        "file": image_path.name,
        "format": img.format,
        "width": width,
        "height": height,
        "size_bytes": size_bytes,
        "bits_per_pixel": round(bpp, 4),
        "jpeg": img.format == "JPEG",
        "quantization_tables": len(quant_tables) if quant_tables else 0,
    }

    if quant_tables:
        vals = np.concatenate([np.array(v) for v in quant_tables.values()])
        result["avg_quantization"] = float(vals.mean())
        result["min_quantization"] = int(vals.min())
        result["max_quantization"] = int(vals.max())

        if vals.mean() < 20:
            quality = "Very High"
        elif vals.mean() < 50:
            quality = "High"
        elif vals.mean() < 90:
            quality = "Medium"
        else:
            quality = "Low"

        result["estimated_quality"] = quality
    else:
        result["estimated_quality"] = "Unknown"

    return result


def save_report(report):
    out = Config.REPORTS_DIR / "compression_report.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    return out


def analyze(image_path):
    report = estimate_compression(image_path)
    out = save_report(report)

    print("=" * 60)
    print("Compression Analysis")
    print("=" * 60)
    for k, v in report.items():
        print(f"{k:22}: {v}")

    print("\nIndicators")
    if report["jpeg"]:
        print("- JPEG image detected.")
        print("- Multiple compression cycles can introduce artifacts.")
    else:
        print("- Non-JPEG image; JPEG quantization analysis unavailable.")

    print(f"\nReport saved to: {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Compression Forensics")
    parser.add_argument("--image", required=True, help="Input image")
    args = parser.parse_args()

    analyze(args.image)
