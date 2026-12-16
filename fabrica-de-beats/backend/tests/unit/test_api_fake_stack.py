"""Bateria HTTP completa sobre rotas e serviços reais, com repositórios em memória (sem banco)."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from tests.api_scenarios import HIGH_REGISTER, ApiScenarios
from tests.studio_scenarios import StudioScenarios
from tests.fakes import build_fake_app


class FakeStackApiTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER)
        self.client = self.app.test_client()
        self.mail = self.app.env_.mail

    def tearDown(self):
        self.tmp.cleanup()

    def audit_entries(self):
        return [e.__dict__ for e in self.app.env_.sink.entries]


if __name__ == "__main__":
    unittest.main()
