"""A MESMA bateria HTTP dos testes unitários, agora com SQLAlchemy, banco e Argon2 reais."""
from __future__ import annotations

import tempfile
import unittest

from tests.api_scenarios import HIGH_REGISTER, ApiScenarios
from tests.studio_scenarios import StudioScenarios
from tests.integration.support import HAS_STACK, SKIP_REASON, make_real_app


@unittest.skipUnless(HAS_STACK, SKIP_REASON)
class RealStackApiTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    def setUp(self):
        from app.extensions.database import db

        self.tmp = tempfile.TemporaryDirectory()
        self.app = make_real_app(self.tmp.name, rate_rules=HIGH_REGISTER)
        with self.app.app_context():
            db.drop_all()
            db.create_all()
        self.client = self.app.test_client()  # sem app_context aberto: cada requisição tem a sua sessão, como em produção
        self.mail = self.app.extensions["fabrica"].mail_transport

    def tearDown(self):
        from app.extensions.database import db

        with self.app.app_context():
            db.session.remove()
            db.drop_all()
        self.tmp.cleanup()

    def audit_entries(self):
        from sqlalchemy import select

        from app.extensions.database import db
        from app.models.audit import AuditLog

        with self.app.app_context():
            rows = db.session.execute(select(AuditLog)).scalars().all()
            return [{"event": r.event, "outcome": r.outcome, "details": r.details, "ip": r.ip, "actor_id": str(r.actor_id)} for r in rows]


if __name__ == "__main__":
    unittest.main()
