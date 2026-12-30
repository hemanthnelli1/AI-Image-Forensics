"""Leave capacity for health checks and predictions while maps render."""
import os

if os.getenv("TRUELENS_RUNTIME") == "lite":
    workers = 1
    threads = 6
    worker_class = "gthread"
