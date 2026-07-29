"""
AI Image Forensics Platform - metadata.py
Extract forensic metadata from image files.
"""

from pathlib import Path
import json
import hashlib
from datetime import datetime
from PIL import Image, ExifTags

from config import Config

Config.create_directories()

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()

def extract_metadata(image_path):
    image_path = Path(image_path)
    info = {
        "file_name": image_path.name,
        "absolute_path": str(image_path.resolve()),
        "extension": image_path.suffix.lower(),
        "size_bytes": image_path.stat().st_size,
        "created": datetime.fromtimestamp(image_path.stat().st_ctime).isoformat(),
        "modified": datetime.fromtimestamp(image_path.stat().st_mtime).isoformat(),
        "sha256": sha256(image_path),
    }

    try:
        img = Image.open(image_path)
        info["format"] = img.format
        info["mode"] = img.mode
        info["width"] = img.width
        info["height"] = img.height

        exif = img.getexif()
        exif_data = {}
        if exif:
            for tag, value in exif.items():
                name = ExifTags.TAGS.get(tag, str(tag))
                exif_data[name] = str(value)
        info["exif"] = exif_data
    except Exception as e:
        info["error"] = str(e)

    return info

def save_report(data):
    out = Config.REPORTS_DIR / "metadata_report.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    return out

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True, help="Image path")
    args = parser.parse_args()

    report = extract_metadata(args.image)
    output = save_report(report)

    print(json.dumps(report, indent=2))
    print(f"\nSaved report: {output}")
