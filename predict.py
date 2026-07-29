"""
AI Image Forensics Platform - predict.py
Single image / folder prediction utility.
"""

import argparse
from pathlib import Path
import json
import pandas as pd
import numpy as np
import tensorflow as tf

from config import Config
from model import load_model

Config.create_directories()
model = load_model()

IMG_EXTS = {".jpg",".jpeg",".png",".bmp",".webp"}

def preprocess(image_path):
    img = tf.io.read_file(str(image_path))
    img = tf.image.decode_image(img, channels=3, expand_animations=False)
    img = tf.image.resize(img, Config.IMAGE_SIZE)
    img = tf.cast(img, tf.float32)
    return tf.expand_dims(img,0)

def predict_image(image_path):
    x = preprocess(image_path)
    score = float(model.predict(x, verbose=0)[0][0])
    label = 1 if score >= Config.CONFIDENCE_THRESHOLD else 0
    return {
        "file": str(image_path),
        "prediction": Config.CLASS_NAMES[label],
        "confidence": round(score if label else 1-score,4),
        "raw_score": round(score,4)
    }

def predict_folder(folder):
    results=[]
    for p in sorted(Path(folder).rglob("*")):
        if p.suffix.lower() in IMG_EXTS:
            try:
                results.append(predict_image(p))
            except Exception as e:
                results.append({"file":str(p),"error":str(e)})
    return results

def save_results(results):
    out_json = Config.OUTPUTS_DIR/"predictions.json"
    out_csv = Config.OUTPUTS_DIR/"predictions.csv"
    with open(out_json,"w") as f:
        json.dump(results,f,indent=2)
    pd.DataFrame(results).to_csv(out_csv,index=False)
    print(f"Saved:\n{out_json}\n{out_csv}")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--image",help="Path to one image")
    parser.add_argument("--folder",help="Folder of images")
    args=parser.parse_args()

    if args.image:
        res=[predict_image(args.image)]
    elif args.folder:
        res=predict_folder(args.folder)
    else:
        raise SystemExit("Use --image or --folder")

    for r in res:
        print(r)

    save_results(res)
