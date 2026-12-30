"""
=========================================================
AI Image Forensics Platform
Production Flask Backend
=========================================================
"""

import logging
import re
import traceback

from flask import (
    Flask,
    jsonify,
    request,
    send_from_directory,
)

from flask_cors import CORS

from config import Config

from investigation import register
# =========================================================
# Initial Configuration
# =========================================================

Config.create_directories()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger("ForensicsAPI")

app = Flask(__name__)

app.config["SECRET_KEY"] = Config.SECRET_KEY
MAX_IMAGE_BYTES = 20 * 1024 * 1024
# Multipart boundaries and filenames are outside the 20 MiB file allowance.
app.config["MAX_CONTENT_LENGTH"] = MAX_IMAGE_BYTES + 64 * 1024

CORS(
    app,
    resources={
        r"/(api|uploads)/.*": {
            "origins": "*"
        }
    },
)

register(app)


@app.after_request
def private_response(response):
    response.headers["Cache-Control"]="private, no-store"
    response.headers["X-Content-Type-Options"]="nosniff"
    return response


def error(message,status):
    return jsonify(success=False,message=message), status


@app.get("/api/image/<filename>")
def image(filename):
    if not re.fullmatch(r"[0-9a-f]{32}_(Original|ELA|Edges|Noise|Texture|Frequency|fft|texture)\.png",filename):
        return error("Layer unavailable",404)
    return send_from_directory(Config.OUTPUTS_DIR,filename)


@app.get("/api/report/<filename>")
def report(filename):
    if not re.fullmatch(r"[0-9a-f]{32}_Forensics_Report\.pdf",filename):
        return error("Unavailable report",404)
    return send_from_directory(Config.REPORTS_DIR, filename, mimetype="application/pdf",
                               as_attachment=request.args.get("download")=="1")


@app.errorhandler(404)
def missing(e):
    return error("This temporary file is missing or expired.",404)


@app.errorhandler(413)
def request_entity_too_large(e):

    return error(
        "Maximum upload size is 20 MB.",
        413,
    )


@app.errorhandler(Exception)
def handle_exception(e):

    logger.error(traceback.format_exc())

    return error(
        "Internal server error.",
        500,
    )


# =========================================================
# Serve Uploaded Images
# =========================================================

@app.route("/uploads/<path:filename>")
def uploaded_image(filename):
    if not re.fullmatch(r"[0-9a-f]{32}\.(jpg|jpeg|webp|bmp|png|tiff|tif)",filename):
        return error("Unknown file",404)

    return send_from_directory(
        Config.UPLOADS_DIR,
        filename,
    )


# =========================================================
# Root Endpoint
# =========================================================

@app.route("/")
def home():

    return jsonify(

        {
            "application": "AI Image Forensics Platform",

            "model": Config.MODEL_NAME,

            "status": "Running",

            "version": "1.0.0",

            "api": {

                "health": "/api/health",

                "analyze": "/api/analyze",

                "history": "/api/history",

            },

        }

    )


# =========================================================
# Start Application
# =========================================================

if __name__ == "__main__":

    logger.info("=" * 60)
    logger.info("AI Image Forensics Platform Started")
    logger.info("=" * 60)
    logger.info(f"Model      : {Config.MODEL_NAME}")
    logger.info(f"Uploads    : {Config.UPLOADS_DIR}")
    logger.info(f"Outputs    : {Config.OUTPUTS_DIR}")
    logger.info(f"Reports    : {Config.REPORTS_DIR}")
    logger.info(f"Database   : {Config.DATABASE_NAME}")
    logger.info(f"Running on : http://{Config.HOST}:{Config.PORT}")
    logger.info("=" * 60)

    app.run(

        host=Config.HOST,

        port=Config.PORT,

        debug=Config.DEBUG,

    )
