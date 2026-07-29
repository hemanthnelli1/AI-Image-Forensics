"""
=========================================================
AI Image Forensics Platform
Deep Learning Model
=========================================================
"""

import tensorflow as tf

from tensorflow.keras import Model
from tensorflow.keras.layers import (
    Dense,
    Dropout,
    GlobalAveragePooling2D,
    BatchNormalization,
    Input,
)
from tensorflow.keras.applications import EfficientNetB0
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.metrics import (
    BinaryAccuracy,
    Precision,
    Recall,
    AUC,
)

from config import Config


# =========================================================
# GPU Configuration
# =========================================================

gpus = tf.config.list_physical_devices("GPU")

if gpus:
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)

        print(f"[INFO] GPU Detected : {len(gpus)}")

    except RuntimeError as e:
        print(e)

else:
    print("[INFO] Running on CPU")


# =========================================================
# Build EfficientNetB0
# =========================================================

def build_model():

    base_model = EfficientNetB0(

        include_top=False,
        weights="imagenet",

        input_shape=(
            Config.IMAGE_SIZE[0],
            Config.IMAGE_SIZE[1],
            3,
        )

    )

    # Freeze backbone initially
    base_model.trainable = False

    inputs = Input(

        shape=(
            Config.IMAGE_SIZE[0],
            Config.IMAGE_SIZE[1],
            3,
        )

    )

    x = tf.keras.applications.efficientnet.preprocess_input(inputs)

    x = base_model(
        x,
        training=False
    )

    x = GlobalAveragePooling2D()(x)

    x = BatchNormalization()(x)

    x = Dropout(0.30)(x)

    x = Dense(

        256,
        activation="relu"

    )(x)

    x = BatchNormalization()(x)

    x = Dropout(0.25)(x)

    x = Dense(

        128,
        activation="relu"

    )(x)

    x = BatchNormalization()(x)

    x = Dropout(0.20)(x)

    outputs = Dense(

        1,
        activation="sigmoid"

    )(x)

    model = Model(

        inputs,
        outputs,
        name="AI_Image_Forensics"

    )

    model.compile(

        optimizer=Adam(

            learning_rate=Config.LEARNING_RATE

        ),

        loss="binary_crossentropy",

        metrics=[

            BinaryAccuracy(name="accuracy"),

            Precision(name="precision"),

            Recall(name="recall"),

            AUC(name="auc")

        ]

    )

    return model


# =========================================================
# Fine Tune
# =========================================================

def unfreeze_model(model, layers_to_unfreeze=30):

    backbone = None

    for layer in model.layers:

        if isinstance(layer, tf.keras.Model):
            backbone = layer
            break

    if backbone is None:
        print("[WARNING] Backbone not found.")
        return model

    backbone.trainable = True

    for layer in backbone.layers[:-layers_to_unfreeze]:
        layer.trainable = False

    model.compile(

        optimizer=Adam(

            learning_rate=Config.LEARNING_RATE / 10

        ),

        loss="binary_crossentropy",

        metrics=[

            BinaryAccuracy(name="accuracy"),

            Precision(name="precision"),

            Recall(name="recall"),

            AUC(name="auc")

        ]

    )

    return model


# =========================================================
# Save Model
# =========================================================

def save_model(model):

    Config.create_directories()

    model.save(Config.MODEL_SAVE_PATH)

    print(f"\nModel saved to\n{Config.MODEL_SAVE_PATH}")


# =========================================================
# Load Model
# =========================================================

def load_model():

    model = tf.keras.models.load_model(

        Config.MODEL_SAVE_PATH

    )

    return model


# =========================================================
# Summary
# =========================================================

def print_summary():

    model = build_model()

    model.summary()


# =========================================================
# Main
# =========================================================

if __name__ == "__main__":

    model = build_model()

    model.summary()