"""As migrações criam o esquema esperado e (no PostgreSQL) não divergem dos modelos."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from tests.integration.support import BACKEND_DIR, HAS_STACK, SKIP_REASON, database_url, make_real_app

EXPECTED_TABLES = {"users", "sessions", "refresh_tokens", "email_tokens", "audit_logs", "media"}


@unittest.skipUnless(HAS_STACK, SKIP_REASON)
class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        url = database_url()
        if url.startswith("sqlite"):
            url = f"sqlite+pysqlite:///{Path(self.tmp.name) / 'migracao.db'}"  # arquivo, para a migração enxergar o mesmo banco
        self.app = make_real_app(self.tmp.name, database_url=url)
        self.directory = str(BACKEND_DIR / "migrations")

    def tearDown(self):
        from app.extensions.database import db

        with self.app.app_context():
            db.session.remove()
            db.drop_all()
            db.session.execute(db.text("DROP TABLE IF EXISTS alembic_version"))
            db.session.commit()
        self.tmp.cleanup()

    def test_upgrade_creates_all_tables_and_downgrade_removes_them(self):
        from flask_migrate import downgrade, upgrade
        from sqlalchemy import inspect

        from app.extensions.database import db

        with self.app.app_context():
            upgrade(directory=self.directory)
            self.assertTrue(EXPECTED_TABLES <= set(inspect(db.engine).get_table_names()))
            downgrade(directory=self.directory, revision="base")
            self.assertFalse(EXPECTED_TABLES & set(inspect(db.engine).get_table_names()))

    @unittest.skipUnless(database_url().startswith("postgresql"), "comparação modelos x migrações só no PostgreSQL")
    def test_models_and_migrations_are_in_sync(self):
        from flask_migrate import check, upgrade

        with self.app.app_context():
            upgrade(directory=self.directory)
            check(directory=self.directory)  # levanta erro se os modelos mudaram sem nova migração


if __name__ == "__main__":
    unittest.main()
