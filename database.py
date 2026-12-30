"""
AI Image Forensics Platform - database.py
SQLite database manager for prediction history and forensic results.
"""

import sqlite3
from datetime import datetime

from config import Config

Config.create_directories()


class ForensicsDatabase:
    def __init__(self, db_path=Config.DATABASE_NAME):
        self.conn = sqlite3.connect(
            db_path,
            check_same_thread=False
        )
        self.conn.row_factory = sqlite3.Row
        self.create_tables()

    def create_tables(self):
        self.conn.execute("""
        CREATE TABLE IF NOT EXISTS analysis_history(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            image_name TEXT,
            image_hash TEXT,
            prediction TEXT,
            confidence REAL,
            model_name TEXT,
            ela_report TEXT,
            fft_report TEXT,
            texture_report TEXT,
            compression_report TEXT,
            metadata_report TEXT,
            analyzed_at TEXT
        )
        """)
        self.conn.commit()

    def insert_analysis(
        self,
        image_name,
        image_hash,
        prediction,
        confidence,
        model_name,
        ela_report=None,
        fft_report=None,
        texture_report=None,
        compression_report=None,
        metadata_report=None,
    ):
        self.conn.execute(
            """
            INSERT INTO analysis_history(
            image_name,image_hash,prediction,confidence,
            model_name,ela_report,fft_report,
            texture_report,compression_report,
            metadata_report,analyzed_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                image_name,
                image_hash,
                prediction,
                confidence,
                model_name,
                ela_report,
                fft_report,
                texture_report,
                compression_report,
                metadata_report,
                datetime.now().isoformat(timespec="seconds"),
            ),
        )
        self.conn.commit()

    def get_by_stem(self, stem):
        row = self.conn.execute(
            "SELECT image_name, prediction, confidence FROM analysis_history "
            "WHERE image_name LIKE ? LIMIT 1", (stem + ".%",)
        ).fetchone()
        return dict(row) if row else None

    def get_all(self):
        cur = self.conn.execute(
            "SELECT * FROM analysis_history ORDER BY id DESC"
        )
        return [dict(r) for r in cur.fetchall()]

    def search_by_prediction(self, prediction):
        cur = self.conn.execute(
            "SELECT * FROM analysis_history WHERE prediction=? ORDER BY id DESC",
            (prediction,),
        )
        return [dict(r) for r in cur.fetchall()]

    def search_by_hash(self, image_hash):
        cur = self.conn.execute(
            "SELECT * FROM analysis_history WHERE image_hash=?",
            (image_hash,),
        )
        row = cur.fetchone()
        return dict(row) if row else None

    def delete(self, record_id):
        self.conn.execute(
            "DELETE FROM analysis_history WHERE id=?",
            (record_id,),
        )
        self.conn.commit()

    def clear(self):
        self.conn.execute("DELETE FROM analysis_history")
        self.conn.commit()

    def count(self):
        cur = self.conn.execute(
            "SELECT COUNT(*) FROM analysis_history"
        )
        return cur.fetchone()[0]

    def close(self):
        self.conn.close()


if __name__ == "__main__":
    db = ForensicsDatabase()

    print("Database:", Config.DATABASE_NAME)
    print("Records :", db.count())

    # Example
    db.insert_analysis(
        image_name="sample.jpg",
        image_hash="abc123",
        prediction="AI Generated",
        confidence=0.982,
        model_name=Config.MODEL_NAME,
    )

    print("Records after insert:", db.count())

    for row in db.get_all():
        print(row)

    db.close()
