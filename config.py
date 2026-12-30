"""
=========================================================
AI Image Forensics Platform
Configuration File
=========================================================
"""

import os
from pathlib import Path


class Config:

    # =====================================================
    # Project Directories
    # =====================================================

    PROJECT_ROOT = Path(__file__).resolve().parent

    MODELS_DIR = PROJECT_ROOT / "models"
    OUTPUTS_DIR = PROJECT_ROOT / "outputs"
    UPLOADS_DIR = PROJECT_ROOT / "uploads"
    REPORTS_DIR = PROJECT_ROOT / "reports"
    DATABASE_DIR = PROJECT_ROOT / "database"
    HISTORY_DIR = PROJECT_ROOT / "history"
    LOGS_DIR = PROJECT_ROOT / "logs"

    # =====================================================
    # Dataset Location
    # =====================================================
    

    # Change this if your DATA folder is elsewhere
    DATASET_ROOT = PROJECT_ROOT / "dataset"

    TRAIN_CSV = DATASET_ROOT / "train.csv"
    TEST_CSV = DATASET_ROOT / "test.csv"

    TRAIN_IMAGES = DATASET_ROOT / "train_data"
    TEST_IMAGES = DATASET_ROOT / "test_data_v2"

    # =====================================================
    # Training
    # =====================================================

    IMAGE_SIZE = (224, 224)

    BATCH_SIZE = 16

    EPOCHS = 25

    LEARNING_RATE = 1e-4

    RANDOM_SEED = 42

    VALIDATION_SPLIT = 0.20

    NUM_CLASSES = 2

    # =====================================================
    # Model
    # =====================================================

    MODEL_NAME = "EfficientNetB0"

    MODEL_SAVE_PATH = MODELS_DIR / "cifake_model.keras"
    LITE_RUNTIME = os.getenv("TRUELENS_RUNTIME") == "lite"

    # =====================================================
    # Prediction
    # =====================================================

    CLASS_NAMES = {
    0: "Real Image",
    1: "AI Generated Image"
    }

    CONFIDENCE_THRESHOLD = 0.50

    # =====================================================
    # Flask
    # =====================================================

    HOST = "0.0.0.0"

    PORT = 5000

    DEBUG = False

    SECRET_KEY = "AI_IMAGE_FORENSICS"

    # =====================================================
    # Database
    # =====================================================

    DATABASE_NAME = DATABASE_DIR / "history.db"

    # =====================================================
    # Logging
    # =====================================================

    LOG_FILE = LOGS_DIR / "training.log"

    # =====================================================
    # Create folders automatically
    # =====================================================

    @staticmethod
    def create_directories():

        directories = [

            Config.MODELS_DIR,
            Config.OUTPUTS_DIR,
            Config.UPLOADS_DIR,
            Config.REPORTS_DIR,
            Config.DATABASE_DIR,
            Config.HISTORY_DIR,
            Config.LOGS_DIR,

        ]

        for directory in directories:
            directory.mkdir(parents=True, exist_ok=True)
