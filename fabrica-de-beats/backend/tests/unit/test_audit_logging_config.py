from __future__ import annotations

import io
import json
import logging
import unittest
from dataclasses import replace

from app.config.settings import ConfigError, Settings, validate_production, validate_settings
from app.security.audit import AuditLogger, sanitize_details
from app.utils.logging import JsonFormatter, redact, scrub

JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhYmMifQ.assinaturaXYZ123"


class AuditTests(unittest.TestCase):
    def test_sensitive_keys_are_removed_at_any_depth(self):
        clean = sanitize_details({"password": "x", "Refresh_Token": "y", "ok": 1, "nested": {"authorization": "Bearer z", "cookie": "c", "fine": "v"}, "lista": [{"csrf": "1", "a": 2}]})
        self.assertEqual(clean, {"ok": 1, "nested": {"fine": "v"}, "lista": [{"a": 2}]})

    def test_long_values_and_depth_are_limited(self):
        clean = sanitize_details({"a": "x" * 1000, "b": {"c": {"d": {"e": {"f": 1}}}}})
        self.assertEqual(len(clean["a"]), 300)
        self.assertIn("[truncado]", json.dumps(clean))

    def test_sink_failure_never_raises(self):
        class Broken:
            def add(self, entry):
                raise RuntimeError("banco fora")

        AuditLogger(Broken()).record("x.y", details={"a": 1})  # não levanta

    def test_user_agent_is_truncated(self):
        entries = []

        class Sink:
            def add(self, entry):
                entries.append(entry)

        AuditLogger(Sink()).record("x", user_agent="u" * 999)
        self.assertEqual(len(entries[0].user_agent), 255)


class LoggingTests(unittest.TestCase):
    def test_scrub_removes_jwt_and_bearer(self):
        self.assertNotIn("assinaturaXYZ123", scrub(f"token {JWT} fim"))
        self.assertNotIn("abc.def", scrub("Authorization: Bearer abc.def-123"))

    def test_redact_nested_secrets(self):
        out = redact({"user": "ana", "password": "p", "headers": {"Authorization": "Bearer x", "Cookie": "y"}, "msg": f"jwt={JWT}"})
        self.assertEqual(out["password"], "[REDACTED]")
        self.assertEqual(out["headers"], {"Authorization": "[REDACTED]", "Cookie": "[REDACTED]"})
        self.assertNotIn("assinaturaXYZ123", out["msg"])

    def test_json_formatter_outputs_valid_json_without_secrets(self):
        stream = io.StringIO()
        handler = logging.StreamHandler(stream)
        handler.setFormatter(JsonFormatter())
        log = logging.getLogger("teste.json")
        log.handlers[:] = [handler]
        log.propagate = False
        log.setLevel(logging.INFO)
        log.info("login %s", JWT, extra={"password": "123", "event": "auth", "details": {"refresh_token": "r"}})
        try:
            raise ValueError(f"falhou com {JWT}")
        except ValueError:
            log.exception("erro")
        lines = [json.loads(line) for line in stream.getvalue().splitlines()]
        self.assertEqual(lines[0]["event"], "auth")
        self.assertEqual(lines[0]["password"], "[REDACTED]")
        self.assertNotIn("assinaturaXYZ123", stream.getvalue())
        self.assertNotIn('"123"', stream.getvalue())
        self.assertIn("exception", lines[1])


GOOD_PROD = dict(
    secret_key="Kq8vZp3Lm9XaT2wRb7YnC4dEf6GhJ1sU0oIiNtPyBxVz",
    jwt_secret="M5nB8vC1xZ4aS7dF0gH3jK6lP9oI2uYtR5eWqAzXcVbN",
    csrf_secret="T9yU2iO5pA8sD1fG4hJ7kL0zXcV3bNmQwErTyUiOpAsD",
    database_url="postgresql+psycopg://u:p@db:5432/fabrica",
    redis_url="redis://redis:6379/0",
    cookie_secure=True,
    enforce_https=True,
    cors_origins=("https://app.fabricadebeats.com.br",),
    frontend_base_url="https://app.fabricadebeats.com.br",
    mail_backend="smtp",
    smtp_host="smtp.example.net",
    debug=False,
)


def prod(**over):
    return replace(Settings.from_env("production", {}), **{**GOOD_PROD, **over})


class ConfigTests(unittest.TestCase):
    def test_good_production_config_has_no_problems(self):
        self.assertEqual(validate_production(prod()), [])

    def test_empty_production_environment_is_rejected(self):
        problems = validate_production(Settings.from_env("production", {}))
        self.assertTrue(any("SECRET_KEY não definido" in p for p in problems))
        self.assertTrue(any("REDIS_URL" in p for p in problems))

    def test_each_insecure_setting_is_flagged(self):
        cases = {
            "secret_key": ("curto", "muito curto"),
            "jwt_secret": ("change-me-" + "x" * 40, "valor de exemplo"),
            "csrf_secret": ("a" * 64, "pouca variação"),
            "database_url": ("sqlite:///x.db", "SQLite"),
            "redis_url": (None, "REDIS_URL"),
            "cookie_secure": (False, "COOKIE_SECURE"),
            "enforce_https": (False, "ENFORCE_HTTPS"),
            "debug": (True, "DEBUG"),
            "cors_origins": (("*",), "origem insegura"),
            "mail_backend": ("console", "MAIL_BACKEND"),
            "frontend_base_url": ("http://x.com", "FRONTEND_BASE_URL"),
            "argon2_memory_cost": (1024, "Argon2id"),
        }
        for field, (value, expected) in cases.items():
            problems = validate_production(prod(**{field: value}))
            self.assertTrue(any(expected in p for p in problems), msg=f"{field}: {problems}")

    def test_cors_must_be_https_in_production(self):
        self.assertTrue(validate_production(prod(cors_origins=("http://app.fabricadebeats.com.br",))))

    def test_secrets_must_differ(self):
        self.assertTrue(any("diferentes" in p for p in validate_production(prod(csrf_secret=GOOD_PROD["jwt_secret"]))))

    def test_algorithm_allow_list_and_samesite(self):
        self.assertTrue(validate_settings(replace(Settings.from_env("testing", {}), jwt_algorithm="none")))
        self.assertTrue(validate_settings(replace(Settings.from_env("testing", {}), jwt_algorithm="HS512")))
        self.assertTrue(validate_settings(replace(Settings.from_env("testing", {}), cookie_samesite="None", cookie_secure=False)))
        self.assertEqual(validate_settings(Settings.from_env("testing", {})), [])

    def test_env_parsing_and_rate_rule_overrides(self):
        s = Settings.from_env("development", {"RATE_LIMIT_LOGIN": "7/60", "CORS_ORIGINS": "https://A.com/, https://b.com", "TRUSTED_PROXY_COUNT": "1"})
        self.assertEqual((s.rate_rules["login"].limit, s.rate_rules["login"].window_s), (7, 60))
        self.assertTrue(s.rate_rules["login"].progressive)
        self.assertEqual(s.cors_origins, ("https://a.com", "https://b.com"))
        self.assertEqual(s.trusted_proxy_count, 1)
        for bad in ({"RATE_LIMIT_LOGIN": "abc"}, {"RATE_LIMIT_LOGIN": "0/10"}, {"ARGON2_TIME_COST": "x"}, {"APP_ENV": "staging"}):
            with self.assertRaises(ConfigError):
                Settings.from_env(environ=bad)

    def test_default_limits(self):
        r = Settings.from_env("testing", {}).rate_rules
        self.assertEqual([(r[n].limit, r[n].window_s) for n in ("login", "register", "recovery", "generations", "exports", "api")],
                         [(5, 900), (3, 3600), (3, 3600), (20, 3600), (40, 3600), (300, 60)])
        self.assertTrue(r["login"].progressive)

    def test_development_generates_ephemeral_secrets_and_testing_is_deterministic(self):
        a, b = Settings.from_env("development", {}), Settings.from_env("development", {})
        self.assertNotEqual(a.jwt_secret, b.jwt_secret)
        self.assertGreaterEqual(len(a.jwt_secret), 32)
        self.assertEqual(Settings.from_env("testing", {}).jwt_secret, Settings.from_env("testing", {}).jwt_secret)

    def test_cookie_names_follow_secure_flag(self):
        self.assertTrue(prod().refresh_cookie_name.startswith("__Secure-"))
        self.assertEqual(Settings.from_env("testing", {}).refresh_cookie_name, "fb_rt")


if __name__ == "__main__":
    unittest.main()
