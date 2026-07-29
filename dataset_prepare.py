"""
=========================================================
Dataset Preparation
=========================================================
"""

import pandas as pd
import tensorflow as tf

from sklearn.model_selection import train_test_split
from config import Config


AUTOTUNE = tf.data.AUTOTUNE


class DatasetBuilder:

    def __init__(self):

        self.df = pd.read_csv(Config.TRAIN_CSV)

        self.train_df = None
        self.val_df = None

    def prepare_dataframe(self):

        self.train_df, self.val_df = train_test_split(

            self.df,
            test_size=Config.VALIDATION_SPLIT,
            random_state=Config.RANDOM_SEED,
            stratify=self.df["label"]

        )

        print("=" * 50)
        print("Training Images :", len(self.train_df))
        print("Validation Images :", len(self.val_df))
        print("=" * 50)

    def load_image(self, image_path, label):

        image = tf.io.read_file(image_path)

        image = tf.image.decode_jpeg(image, channels=3)

        image = tf.image.resize(image, Config.IMAGE_SIZE)

        image = tf.cast(image, tf.float32) / 255.0

        return image, label

    def augment(self, image, label):

        image = tf.image.random_flip_left_right(image)

        image = tf.image.random_brightness(image, 0.15)

        image = tf.image.random_contrast(image, 0.8, 1.2)

        return image, label

    def build_dataset(self, dataframe, training=True):

        image_paths = dataframe["file_name"].apply(

            lambda x: str(Config.DATASET_ROOT / x)

        )

        labels = dataframe["label"].astype("float32")

        dataset = tf.data.Dataset.from_tensor_slices(

            (
                image_paths.values,
                labels.values
            )

        )

        dataset = dataset.map(

            self.load_image,
            num_parallel_calls=AUTOTUNE

        )

        if training:

            dataset = dataset.map(

                self.augment,
                num_parallel_calls=AUTOTUNE

            )

            dataset = dataset.shuffle(2000)

        dataset = dataset.batch(Config.BATCH_SIZE)

        dataset = dataset.prefetch(AUTOTUNE)

        return dataset

    def get_datasets(self):

        self.prepare_dataframe()

        train_ds = self.build_dataset(

            self.train_df,
            training=True

        )

        val_ds = self.build_dataset(

            self.val_df,
            training=False

        )

        return train_ds, val_ds