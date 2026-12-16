"""Apoio aos testes de integração: pilha REAL (SQLAlchemy + Argon2). Pulados se as libs não existirem.

Por padrão usam SQLite em memória. Para testar no PostgreSQL de verdade (recomendado antes de implantar):
    docker compose --profile test up -d db-test
    $env:TEST_DATABASE_URL = "postgresql+psycopg://fabrica:fabrica_test@localhost:5433/fabrica_test"
"""
from __future__ import annotations

import importlib.util
import os
from pathlib import Path

STACK_MODULES = ("flask_sqlalchemy", "flask_migrate", "sqlalchemy", "argon2")
HAS_STACK = all(importlib.util.find_spec(name) is not None for name in STACK_MODULES)
SKIP_REASON = "dependências ausentes (rode: pip install -r requirements-dev.txt)"
BACKEND_DIR = Path(__file__).resolve().parents[2]


def database_url() -> str:
    return os.getenv("TEST_DATABASE_URL", "sqlite+pysqlite:///:memory:")


def make_real_app(tmp_root, **overrides):  # noqa: ANN001, ANN003, ANN201
    from app import create_app

    options = {
        "database_url": database_url(),
        "argon2_time_cost": 1,  # custo mínimo: só para o teste ser rápido (produção usa t=3, m=64MiB, p=2)
        "argon2_memory_cost": 1024,
        "argon2_parallelism": 1,
        "upload_dir": Path(tmp_root) / "uploads",
        **overrides,
    }
    return create_app("testing", options)
