#!/usr/bin/env bash
set -euo pipefail

# Export in a disposable build environment so the web worker never loads
# TensorFlow or ships its training dependencies.
python -m pip install -r requirements-render.txt
build_env="$(mktemp -d)"
trap 'rm -rf -- "$build_env"' EXIT
python -m venv "$build_env"
"$build_env/bin/python" -m pip install tensorflow-cpu==2.21.0 keras==3.15.0
"$build_env/bin/python" export_lite.py
