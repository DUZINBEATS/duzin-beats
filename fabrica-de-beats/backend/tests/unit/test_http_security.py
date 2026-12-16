"""Cabeçalhos, CORS, guarda de Origin, limite global, erros padronizados, CSRF e autenticação Bearer.

Usa um app Flask mínimo com os mesmos módulos de segurança da aplicação real (sem banco).
"""
from __future__ import annotations

import json
import unittest
from dataclasses import replace
from types import SimpleNamespace

from flask import Flask, g, jsonify

from app.config.settings import Settings
from app.error_handlers import register_error_handlers
from app.errors import AuthenticationError
from app.security.audit import AuditLogger
from app.security.cors import init_cors
from app.security.csrf import CsrfProtector, csrf_protect
from app.security.guards import init_global_rate_limit, init_https_enforcement, init_origin_guard
from app.security.headers import init_security_headers
from app.security.permissions import Principal, require_auth
from app.security.rate_limit import MemoryStore, RateLimiter, RateRule
from app.utils.logging import init_request_logging
from tests.fakes import FakeAuditSink, FakeUow

APP_ORIGIN = "https://app.fabricadebeats.com.br"


class FakeAuth:
    def authenticate(self, token: str) -> Principal:
        if token != "token-valido":
            raise AuthenticationError("Autenticação necessária.")
        return Principal(user_id="11111111-1111-4111-8111-111111111111", session_id="22222222-2222-4222-8222-222222222222", role="user", username="ana")


def make_app(*, enforce_https=False, api_limit=None, user_limit=None):
    settings = replace(Settings.from_env("testing", {}), cors_origins=(APP_ORIGIN,), enforce_https=enforce_https)
    rules = dict(settings.rate_rules)
    if api_limit:
        rules["api"] = RateRule(api_limit, 60)
    if user_limit:
        rules["api_user"] = RateRule(user_limit, 60)
    limiter = RateLimiter(MemoryStore(), rules, salt=settings.secret_key)
    csrf = CsrfProtector(settings.csrf_secret, settings.cors_origins)
    sink = FakeAuditSink()
    app = Flask(__name__)
    app.extensions["fabrica"] = SimpleNamespace(settings=settings, csrf=csrf, limiter=limiter, audit=AuditLogger(sink), uow=FakeUow(), auth=FakeAuth())
    init_request_logging(app)
    init_https_enforcement(app, settings.enforce_https)
    init_cors(app, settings.cors_origins)
    init_origin_guard(app, csrf)
    init_global_rate_limit(app, limiter)
    init_security_headers(app)
    register_error_handlers(app)

    @app.get("/api/v1/ping")
    def ping():
        return jsonify(ok=True)

    @app.post("/api/v1/echo")
    def echo():
        return jsonify(ok=True)

    @app.post("/api/v1/cookie-action")
    @csrf_protect
    def cookie_action():
        return jsonify(ok=True)

    @app.get("/api/v1/private")
    @require_auth
    def private():
        return jsonify(user=g.principal.username)

    @app.get("/boom")
    def boom():
        raise RuntimeError("segredo-interno-123")

    @app.get("/health/live")
    def live():
        return jsonify(status="ok")

    app.sink, app.settings_, app.csrf_ = sink, settings, csrf  # type: ignore[attr-defined]
    return app


class SecurityHeaderTests(unittest.TestCase):
    def test_all_security_headers_are_present(self):
        r = make_app().test_client().get("/api/v1/ping")
        h = r.headers
        self.assertEqual(h["X-Content-Type-Options"], "nosniff")
        self.assertEqual(h["Referrer-Policy"], "no-referrer")
        self.assertIn("default-src 'none'", h["Content-Security-Policy"])
        self.assertIn("frame-ancestors 'none'", h["Content-Security-Policy"])
        self.assertNotIn("unsafe-eval", h["Content-Security-Policy"])
        self.assertNotIn("unsafe-inline", h["Content-Security-Policy"])
        self.assertEqual(h["X-Frame-Options"], "DENY")
        self.assertIn("camera=()", h["Permissions-Policy"])
        self.assertEqual(h["Cache-Control"], "no-store")
        self.assertEqual(h["Cross-Origin-Resource-Policy"], "same-site")

    def test_hsts_only_over_https(self):
        client = make_app().test_client()
        self.assertNotIn("Strict-Transport-Security", client.get("/api/v1/ping").headers)
        secure = client.get("/api/v1/ping", base_url="https://localhost")
        self.assertIn("max-age=31536000", secure.headers["Strict-Transport-Security"])

    def test_headers_also_on_error_responses(self):
        r = make_app().test_client().get("/nao-existe")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.headers["X-Content-Type-Options"], "nosniff")

    def test_https_enforcement(self):
        client = make_app(enforce_https=True).test_client()
        plain = client.get("/api/v1/ping")
        self.assertEqual((plain.status_code, plain.get_json()["error"]["code"]), (400, "https_required"))
        self.assertEqual(client.get("/api/v1/ping", base_url="https://localhost").status_code, 200)
        self.assertEqual(client.get("/health/live").status_code, 200)  # health checks do balanceador


class CorsTests(unittest.TestCase):
    def setUp(self):
        self.client = make_app().test_client()

    def test_allowed_origin_is_echoed_with_credentials_and_vary(self):
        r = self.client.get("/api/v1/ping", headers={"Origin": APP_ORIGIN})
        self.assertEqual(r.headers["Access-Control-Allow-Origin"], APP_ORIGIN)
        self.assertEqual(r.headers["Access-Control-Allow-Credentials"], "true")
        self.assertIn("Origin", r.headers["Vary"])
        self.assertNotEqual(r.headers.get("Access-Control-Allow-Origin"), "*")

    def test_other_origins_get_no_cors_headers(self):
        for origin in ("https://evil.example", "null", "https://app.fabricadebeats.com.br.evil.example", "http://app.fabricadebeats.com.br"):
            r = self.client.get("/api/v1/ping", headers={"Origin": origin})
            self.assertNotIn("Access-Control-Allow-Origin", r.headers, msg=origin)
            self.assertIn("Origin", r.headers["Vary"])

    def test_preflight_allowed(self):
        r = self.client.options("/api/v1/echo", headers={"Origin": APP_ORIGIN, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type"})
        self.assertEqual(r.status_code, 204)
        self.assertEqual(r.headers["Access-Control-Allow-Origin"], APP_ORIGIN)
        self.assertIn("POST", r.headers["Access-Control-Allow-Methods"])
        self.assertIn("Authorization", r.headers["Access-Control-Allow-Headers"])
        self.assertIn("X-CSRF-Token", r.headers["Access-Control-Allow-Headers"])

    def test_preflight_from_other_origin_is_refused(self):
        for origin in ("https://evil.example", "null"):
            r = self.client.options("/api/v1/echo", headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
            self.assertEqual(r.status_code, 403)
            self.assertNotIn("Access-Control-Allow-Origin", r.headers)

    def test_wildcard_is_refused_at_startup(self):
        with self.assertRaises(ValueError):
            init_cors(Flask(__name__), ["*"])


class OriginGuardTests(unittest.TestCase):
    def test_cross_site_unsafe_requests_are_blocked(self):
        client = make_app().test_client()
        r = client.post("/api/v1/echo", headers={"Origin": "https://evil.example"})
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (403, "origin_not_allowed"))
        self.assertEqual(client.post("/api/v1/echo", headers={"Origin": "null"}).status_code, 403)

    def test_allowed_and_originless_requests_pass(self):
        client = make_app().test_client()
        self.assertEqual(client.post("/api/v1/echo", headers={"Origin": APP_ORIGIN}).status_code, 200)
        self.assertEqual(client.post("/api/v1/echo").status_code, 200)  # curl/app nativo
        self.assertEqual(client.get("/api/v1/ping", headers={"Origin": "https://evil.example"}).status_code, 200)  # GET é seguro


class GlobalRateLimitTests(unittest.TestCase):
    def test_returns_429_with_retry_after_not_200(self):
        client = make_app(api_limit=3).test_client()
        codes = [client.get("/api/v1/ping").status_code for _ in range(4)]
        self.assertEqual(codes, [200, 200, 200, 429])
        r = client.get("/api/v1/ping")
        self.assertEqual(r.status_code, 429)
        self.assertTrue(r.headers["Retry-After"].isdigit())
        self.assertEqual(r.get_json()["error"]["code"], "rate_limited")
        self.assertEqual(client.get("/health/live").status_code, 200)

    def test_limit_is_per_ip(self):
        client = make_app(api_limit=2).test_client()
        for _ in range(3):
            client.get("/api/v1/ping", environ_overrides={"REMOTE_ADDR": "203.0.113.1"})
        self.assertEqual(client.get("/api/v1/ping", environ_overrides={"REMOTE_ADDR": "203.0.113.2"}).status_code, 200)


class ErrorHandlingTests(unittest.TestCase):
    def test_standard_envelope_with_request_id(self):
        r = make_app().test_client().get("/nao-existe")
        body = r.get_json()["error"]
        self.assertEqual((r.status_code, body["code"]), (404, "not_found"))
        self.assertEqual(body["request_id"], r.headers["X-Request-ID"])

    def test_405_lists_allowed_methods(self):
        r = make_app().test_client().post("/api/v1/ping")
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (405, "method_not_allowed"))
        self.assertIn("GET", r.headers["Allow"])

    def test_unexpected_errors_do_not_leak_internals(self):
        r = make_app().test_client().get("/boom")
        self.assertEqual(r.status_code, 500)
        self.assertNotIn("segredo-interno-123", r.get_data(as_text=True))
        self.assertNotIn("Traceback", r.get_data(as_text=True))
        self.assertEqual(r.get_json()["error"]["code"], "internal_error")

    def test_request_id_is_generated_echoed_or_replaced(self):
        client = make_app().test_client()
        generated = client.get("/api/v1/ping").headers["X-Request-ID"]
        self.assertRegex(generated, r"^[0-9a-f]{32}$")
        self.assertEqual(client.get("/api/v1/ping", headers={"X-Request-ID": "abc-12345678"}).headers["X-Request-ID"], "abc-12345678")
        for hostile in ("x y; Set-Cookie: a=b", "<script>alert(1)</script>", "curto", "a" * 200):
            replaced = client.get("/api/v1/ping", headers={"X-Request-ID": hostile}).headers["X-Request-ID"]
            self.assertRegex(replaced, r"^[0-9a-f]{32}$", msg=hostile)  # valor hostil nunca é refletido


class CsrfDecoratorTests(unittest.TestCase):
    def setUp(self):
        self.app = make_app()
        self.client = self.app.test_client()
        self.token = self.app.csrf_.new_token()

    def post(self, *, cookie=True, header=True, origin=APP_ORIGIN, token=None):
        value = token or self.token
        if cookie:
            self.client.set_cookie("fb_csrf", value)
        headers = {}
        if header:
            headers["X-CSRF-Token"] = value
        if origin:
            headers["Origin"] = origin
        return self.client.post("/api/v1/cookie-action", headers=headers)

    def test_valid_request(self):
        self.assertEqual(self.post().status_code, 200)

    def test_missing_pieces_are_rejected_and_audited(self):
        for kwargs in ({"cookie": False}, {"header": False}, {"origin": None}, {"origin": "https://evil.example"}):
            self.client.delete_cookie("fb_csrf")
            r = self.post(**kwargs)
            self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (403, "csrf_failed") if kwargs != {"origin": "https://evil.example"} else (403, "origin_not_allowed"), msg=kwargs)
        self.assertIn("security.csrf_failed", self.app.sink.events())

    def test_forged_token_is_rejected(self):
        r = self.post(token="falso.falso")
        self.assertEqual(r.status_code, 403)


class RequireAuthTests(unittest.TestCase):
    def test_requires_valid_bearer_token(self):
        client = make_app().test_client()
        for headers in ({}, {"Authorization": "Basic abc"}, {"Authorization": "Bearer"}, {"Authorization": "Bearer errado"}, {"Authorization": "bearer"}):
            r = client.get("/api/v1/private", headers=headers)
            self.assertEqual(r.status_code, 401, msg=headers)
            self.assertEqual(r.headers["WWW-Authenticate"], "Bearer")
            self.assertEqual(r.get_json()["error"]["code"], "unauthorized")
        ok = client.get("/api/v1/private", headers={"Authorization": "Bearer token-valido"})
        self.assertEqual((ok.status_code, ok.get_json()["user"]), (200, "ana"))

    def test_per_account_limit_applies_after_authentication(self):
        client = make_app(user_limit=2).test_client()
        auth = {"Authorization": "Bearer token-valido"}
        self.assertEqual([client.get("/api/v1/private", headers=auth).status_code for _ in range(3)], [200, 200, 429])


if __name__ == "__main__":
    unittest.main()
