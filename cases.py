"""Temporary browser-scoped case index alongside legacy SQLite history."""
from contextlib import contextmanager
import sqlite3
import json
import time
import re
from hashlib import sha256
from config import Config


def account(token):
    return sha256(token.encode()).hexdigest() if re.fullmatch("[0-9a-f]{64}",token) else None


@contextmanager
def connect():
    db = sqlite3.connect(Config.DATABASE_NAME,timeout=8)
    db.execute("CREATE TABLE IF NOT EXISTS cases (id TEXT PRIMARY KEY, owner TEXT, created REAL, payload TEXT)")
    try:
        with db:
            yield db
    finally:
        db.close()


def save(owner,item):
    with connect() as db:
        db.execute("INSERT INTO cases VALUES (?,?,?,?)",(item["id"],owner,time.time(),json.dumps(item)))


def list_cases(owner):
    with connect() as db:
        return [json.loads(row[0]) for row in db.execute("SELECT payload FROM cases WHERE owner=? ORDER BY created DESC",(owner,))]


def clean(key):
    if re.fullmatch("[a-f0-9]{32}",key):
        for directory in (Config.OUTPUTS_DIR,Config.REPORTS_DIR,Config.UPLOADS_DIR):
            for file in directory.glob(key+"*"):
                file.unlink(missing_ok=True)


def remove(owner,key):
    with connect() as db:
        if db.execute("DELETE FROM cases WHERE owner=? AND id=?",(owner,key)).rowcount:
            clean(key)
            return True
    return False


def expire():
    with connect() as db:
        cutoff = time.time()-86400
        keys = db.execute("SELECT id FROM cases WHERE created<?",(cutoff,)).fetchall()
        for key, in keys:
            clean(key)
        db.execute("DELETE FROM cases WHERE created<?",(cutoff,))

