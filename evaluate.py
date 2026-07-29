"""
AI Image Forensics Platform - evaluate.py
Evaluate trained model on validation dataset.
"""

import os
import numpy as np
import pandas as pd
import tensorflow as tf
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score

from config import Config
from model import load_model

Config.create_directories()

# -----------------------
# Load CSV
# -----------------------
df = pd.read_csv(Config.TRAIN_CSV)

if "Unnamed: 0" in df.columns:
    df = df.drop(columns=["Unnamed: 0"])

image_col = "file_name"
label_col = "label"

df["filepath"] = df[image_col].apply(
    lambda x: os.path.join(Config.DATASET_ROOT, str(x))
)

# -----------------------
# Validation Split
# -----------------------
_, val_df = train_test_split(
    df,
    test_size=0.2,
    random_state=42,
    stratify=df[label_col]
)

# -----------------------
# Dataset
# -----------------------
def load_image(path, label):
    img = tf.io.read_file(path)
    img = tf.image.decode_jpeg(img, channels=3)
    img = tf.image.resize(img, Config.IMAGE_SIZE)
    img = tf.cast(img, tf.float32)
    return img, tf.cast(label, tf.float32)

val_ds = tf.data.Dataset.from_tensor_slices(
    (val_df["filepath"].values, val_df[label_col].values)
)

val_ds = (
    val_ds
    .map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
    .batch(Config.BATCH_SIZE)
    .prefetch(tf.data.AUTOTUNE)
)

# -----------------------
# Load Model
# -----------------------
model = load_model()



loss, acc, prec, rec, auc = model.evaluate(val_ds)

# -----------------------
# Predictions
# -----------------------
y_true = []
y_prob = []

for x, y in val_ds:
    pred = model.predict(x, verbose=0).flatten()
    y_prob.extend(pred)
    y_true.extend(y.numpy())

y_pred = (np.array(y_prob) >= Config.CONFIDENCE_THRESHOLD).astype(int)

print("\n========== MODEL EVALUATION ==========")
print(f"Loss       : {loss:.4f}")
print(f"Accuracy   : {acc:.4f}")
print(f"Precision  : {prec:.4f}")
print(f"Recall     : {rec:.4f}")
print(f"AUC        : {auc:.4f}")
print(f"ROC AUC    : {roc_auc_score(y_true, y_prob):.4f}")

print("\nConfusion Matrix")
print(confusion_matrix(y_true, y_pred))

print("\nClassification Report")
print(
    classification_report(
        y_true,
        y_pred,
        target_names=["Real", "AI Generated"],
        digits=4
    )
)