"""
AI Image Forensics Platform - train.py
Production-ready training pipeline (starter)

Requires:
- config.py
- model.py
"""

import os
import random
import numpy as np
import pandas as pd
import tensorflow as tf
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_class_weight
from sklearn.metrics import confusion_matrix, classification_report

from tensorflow.keras.callbacks import (
    EarlyStopping,
    ModelCheckpoint,
    ReduceLROnPlateau,
    TensorBoard,
    CSVLogger,
)

from config import Config
from model import build_model, save_model


Config.create_directories()

random.seed(Config.RANDOM_SEED)
np.random.seed(Config.RANDOM_SEED)
tf.random.set_seed(Config.RANDOM_SEED)

df = pd.read_csv(Config.TRAIN_CSV)

# Remove the extra index column if it exists
if "Unnamed: 0" in df.columns:
    df = df.drop(columns=["Unnamed: 0"])

# Correct column names
image_col = "file_name"
label_col = "label"

df["filepath"] = df[image_col].apply(
    lambda x: os.path.join(
        Config.DATASET_ROOT,
        str(x)
    )
)
train_df, val_df = train_test_split(
    df,
    test_size=Config.VALIDATION_SPLIT,
    random_state=Config.RANDOM_SEED,
    stratify=df[label_col]
)

def load_image(path, label):
    image = tf.io.read_file(path)
    image = tf.image.decode_jpeg(image, channels=3)
    image = tf.image.resize(image, Config.IMAGE_SIZE)
    image = tf.cast(image, tf.float32)
    return image, tf.cast(label, tf.float32)

train_ds = tf.data.Dataset.from_tensor_slices(
    (train_df["filepath"].values, train_df[label_col].values)
).map(load_image, num_parallel_calls=tf.data.AUTOTUNE)

augment = tf.keras.Sequential([
    tf.keras.layers.RandomFlip("horizontal"),
    tf.keras.layers.RandomRotation(0.1),
    tf.keras.layers.RandomZoom(0.1),
])

train_ds = train_ds.map(lambda x,y:(augment(x,training=True),y))
train_ds = train_ds.shuffle(1000).batch(Config.BATCH_SIZE).prefetch(tf.data.AUTOTUNE)

val_ds = tf.data.Dataset.from_tensor_slices(
    (val_df["filepath"].values, val_df[label_col].values)
).map(load_image).batch(Config.BATCH_SIZE).prefetch(tf.data.AUTOTUNE)

weights = compute_class_weight(
    class_weight="balanced",
    classes=np.unique(train_df[label_col]),
    y=train_df[label_col]
)
class_weight = dict(enumerate(weights))

model = build_model()

callbacks = [
    ModelCheckpoint(
        Config.MODEL_SAVE_PATH,
        save_best_only=True,
        monitor="val_accuracy",
        mode="max" 
    ),
    EarlyStopping(
        monitor="val_loss",
        patience=5,
        restore_best_weights=True
    ),
    ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.2, 
        patience=2
    ),
    CSVLogger(str(Config.LOGS_DIR/"training_history.csv")),
    TensorBoard(log_dir=str(Config.LOGS_DIR/"tensorboard"))
]

history = model.fit(
    train_ds,
    validation_data=val_ds,
    epochs=Config.EPOCHS,
    callbacks=callbacks,
    class_weight=class_weight
)

plt.figure(figsize=(8,5))
plt.plot(history.history["accuracy"],label="Train")
plt.plot(history.history["val_accuracy"],label="Validation")
plt.legend()
plt.title("Accuracy")
plt.savefig(Config.OUTPUTS_DIR/"accuracy.png")
plt.close()

plt.figure(figsize=(8,5))
plt.plot(history.history["loss"],label="Train")
plt.plot(history.history["val_loss"],label="Validation")
plt.legend()
plt.title("Loss")
plt.savefig(Config.OUTPUTS_DIR/"loss.png")
plt.close()

pred=[]
true=[]
for x,y in val_ds:
    p=(model.predict(x,verbose=0)>0.5).astype(int).flatten()
    pred.extend(p)
    true.extend(y.numpy().astype(int))

print(confusion_matrix(true,pred))
print(classification_report(true,pred,digits=4))

print("Training Complete.")
