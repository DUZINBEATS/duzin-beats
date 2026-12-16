"""Ponto de entrada para DESENVOLVIMENTO (servidor do Flask). Em produção use o Gunicorn com wsgi.py."""
from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()

from app import create_app  # noqa: E402  (precisa vir depois do load_dotenv)

app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=bool(app.config["DEBUG"]))
