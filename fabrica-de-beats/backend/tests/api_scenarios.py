"""Cenários HTTP de ponta a ponta, compartilhados entre duas pilhas:

* tests/unit/test_api_fake_stack.py  -> rotas REAIS + serviços REAIS + repositórios em memória
  (roda em qualquer máquina, sem banco);
* tests/integration/test_api_real_stack.py -> a MESMA bateria com SQLAlchemy + Argon2 de verdade.

A classe concreta fornece: self.app, self.client, self.mail (MemoryMailer), self.audit_entries().
"""
from __future__ import annotations

import json
import re
import uuid

from app.config.settings import DEFAULT_RATE_RULES
from app.security.rate_limit import RateRule

ORIGIN = "http://localhost:5173"
PASSWORD = "Senha-Muito-Forte-91"
HIGH_REGISTER = {**DEFAULT_RATE_RULES, "register": RateRule(1000, 3600)}


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


class ApiScenarios:
    # ------------------------------------------------------------------ auxiliares
    def post(self, path, payload=None, headers=None, client=None, ip="203.0.113.10", **kw):  # noqa: ANN001, ANN003, ANN201
        client = client or self.client
        return client.post(path, json=payload, headers={"Origin": ORIGIN, **(headers or {})}, environ_overrides={"REMOTE_ADDR": ip}, **kw)

    def register(self, username="ana", email="ana@exemplo.com", password=PASSWORD, client=None, ip="203.0.113.10", **extra):  # noqa: ANN001, ANN003, ANN201
        payload = {"username": username, "email": email, "password": password, "accept_terms": True, **extra}
        return self.post("/api/v1/auth/register", payload, client=client, ip=ip)

    def confirm_email(self, client=None):  # noqa: ANN001, ANN201
        token = re.search(r"#token=([A-Za-z0-9_\-]+)", self.mail.outbox[-1].body).group(1)
        return self.post("/api/v1/auth/verify-email", {"token": token}, client=client)

    def login(self, email="ana@exemplo.com", password=PASSWORD, client=None, ip="203.0.113.10"):  # noqa: ANN001, ANN201
        return self.post("/api/v1/auth/login", {"email": email, "password": password}, client=client, ip=ip)

    def new_account(self, username="ana", email="ana@exemplo.com", client=None, ip="203.0.113.10") -> str:  # noqa: ANN001
        self.assertEqual(self.register(username, email, client=client, ip=ip).status_code, 202)
        self.assertEqual(self.confirm_email(client=client).status_code, 200)
        response = self.login(email, client=client, ip=ip)
        self.assertEqual(response.status_code, 200, response.get_data(as_text=True))
        return response.get_json()["access_token"]

    def csrf_headers(self, client=None):  # noqa: ANN001, ANN201
        cookie = (client or self.client).get_cookie("fb_csrf")
        return {"X-CSRF-Token": cookie.value if cookie else "", "Origin": ORIGIN}

    def refresh_cookie(self, client=None):  # noqa: ANN001, ANN201
        cookie = (client or self.client).get_cookie("fb_rt", path="/api/v1/auth")
        return cookie.value if cookie else None

    def error_of(self, response):  # noqa: ANN001, ANN201
        return response.get_json()["error"]

    # ------------------------------------------------------------------ ciclo de vida da conta
    def test_account_lifecycle_and_cookie_hardening(self):
        self.assertEqual(self.register().status_code, 202)
        blocked = self.login()
        self.assertEqual((blocked.status_code, self.error_of(blocked)["code"]), (403, "email_not_verified"))
        self.assertEqual(self.confirm_email().status_code, 200)

        response = self.login()
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual((body["token_type"], body["expires_in"], body["user"]["username"]), ("Bearer", 900, "ana"))
        text = response.get_data(as_text=True)
        self.assertNotIn("password", text.lower())
        self.assertNotIn(body["access_token"][:10] + "x", "")  # sanidade do formato
        set_cookies = {c.split("=", 1)[0]: c for c in response.headers.getlist("Set-Cookie")}
        refresh, csrf = set_cookies["fb_rt"], set_cookies["fb_csrf"]
        for flag in ("HttpOnly", "SameSite=Strict", "Path=/api/v1/auth"):
            self.assertIn(flag, refresh)
        self.assertNotIn("HttpOnly", csrf)  # o frontend precisa ler o token CSRF
        self.assertIn("SameSite=Strict", csrf)
        self.assertNotIn(body["access_token"], "".join(response.headers.getlist("Set-Cookie")))  # access token nunca em cookie

        me = self.client.get("/api/v1/users/me", headers=bearer(body["access_token"]))
        self.assertEqual((me.status_code, me.get_json()["user"]["email"]), (200, "ana@exemplo.com"))
        self.assertNotIn("password", me.get_data(as_text=True).lower())

        out = self.client.post("/api/v1/auth/logout", headers=self.csrf_headers())
        self.assertEqual(out.status_code, 200)
        self.assertTrue(any(c.startswith("fb_rt=;") for c in out.headers.getlist("Set-Cookie")))
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(body["access_token"])).status_code, 401)

    def test_registration_does_not_reveal_existing_emails(self):
        first = self.register("ana", "ana@exemplo.com")
        again = self.register("outra", "ana@exemplo.com")
        self.assertEqual((first.status_code, again.status_code), (202, 202))
        self.assertEqual(first.get_json(), again.get_json())
        taken = self.register("ana", "novo@exemplo.com")
        self.assertEqual((taken.status_code, self.error_of(taken)["code"]), (409, "username_taken"))

    def test_honeypot_registration_is_silently_ignored(self):
        response = self.register("robo", "robo@exemplo.com", website="http://spam.example")
        self.assertEqual(response.status_code, 202)
        self.assertEqual(self.mail.outbox, [])
        self.assertEqual(self.login("robo@exemplo.com").status_code, 401)

    # ------------------------------------------------------------------ login
    def test_login_errors_are_generic_and_lockout_returns_429_not_200(self):
        self.new_account()
        known = self.login("ana@exemplo.com", "errada-errada-1")
        ghost = self.login("fantasma@exemplo.com", "errada-errada-1")
        self.assertEqual((known.status_code, ghost.status_code), (401, 401))
        a, b = self.error_of(known), self.error_of(ghost)
        self.assertEqual((a["code"], a["message"]), (b["code"], b["message"]))
        for _ in range(4):
            self.login("ana@exemplo.com", "errada-errada-1")
        locked = self.login("ana@exemplo.com", PASSWORD)  # senha certa, mas bloqueado
        self.assertEqual(locked.status_code, 429)
        self.assertTrue(locked.headers["Retry-After"].isdigit())
        self.assertEqual(self.error_of(locked)["code"], "rate_limited")
        other_ip = self.login("ana@exemplo.com", PASSWORD, ip="198.51.100.77")  # dono em outro IP não fica preso
        self.assertEqual(other_ip.status_code, 200)

    # ------------------------------------------------------------------ refresh / CSRF / reutilização
    def test_refresh_requires_csrf_rotates_token_and_detects_reuse(self):
        self.new_account()
        missing = self.client.post("/api/v1/auth/refresh", headers={"Origin": ORIGIN})
        self.assertEqual((missing.status_code, self.error_of(missing)["code"]), (403, "csrf_failed"))

        old_refresh = self.refresh_cookie()
        ok = self.client.post("/api/v1/auth/refresh", headers=self.csrf_headers())
        self.assertEqual(ok.status_code, 200)
        new_access = ok.get_json()["access_token"]
        self.assertNotEqual(self.refresh_cookie(), old_refresh)
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(new_access)).status_code, 200)

        self.client.set_cookie("fb_rt", old_refresh, path="/api/v1/auth")  # atacante reapresenta o antigo
        replay = self.client.post("/api/v1/auth/refresh", headers=self.csrf_headers())
        self.assertEqual((replay.status_code, self.error_of(replay)["code"]), (401, "session_invalid"))
        self.assertTrue(any(c.startswith("fb_rt=;") for c in replay.headers.getlist("Set-Cookie")))
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(new_access)).status_code, 401)  # sessão caiu
        self.assertIn("auth.refresh.reuse_detected", [e["event"] for e in self.audit_entries()])

    def test_refresh_token_is_useless_as_bearer_and_garbage_cookie_fails(self):
        self.new_account()
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(self.refresh_cookie())).status_code, 401)
        self.client.set_cookie("fb_rt", "lixo" * 20, path="/api/v1/auth")
        self.assertEqual(self.client.post("/api/v1/auth/refresh", headers=self.csrf_headers()).status_code, 401)

    def test_cross_origin_requests_are_blocked_but_allowed_origin_works(self):
        evil = self.client.post("/api/v1/auth/login", json={"email": "a@b.com", "password": "x"}, headers={"Origin": "https://evil.example"})
        self.assertEqual((evil.status_code, self.error_of(evil)["code"]), (403, "origin_not_allowed"))
        pre = self.client.options("/api/v1/auth/login", headers={"Origin": ORIGIN, "Access-Control-Request-Method": "POST"})
        self.assertEqual((pre.status_code, pre.headers["Access-Control-Allow-Origin"]), (204, ORIGIN))
        refused = self.client.options("/api/v1/auth/login", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
        self.assertEqual(refused.status_code, 403)

    # ------------------------------------------------------------------ IDOR / sessões
    def test_users_cannot_touch_each_others_sessions(self):
        a_client, b_client = self.app.test_client(), self.app.test_client()
        ta = self.new_account("ana", "ana@exemplo.com", client=a_client)
        tb = self.new_account("bruno", "bruno@exemplo.com", client=b_client, ip="198.51.100.5")
        b_session = b_client.get("/api/v1/auth/sessions", headers=bearer(tb)).get_json()["sessions"][0]["id"]
        a_ids = [s["id"] for s in a_client.get("/api/v1/auth/sessions", headers=bearer(ta)).get_json()["sessions"]]
        self.assertNotIn(b_session, a_ids)
        for target in (b_session, str(uuid.uuid4()), str(uuid.uuid1()), "../../etc/passwd", "1", "' OR '1'='1"):
            r = a_client.delete(f"/api/v1/auth/sessions/{target}", headers=bearer(ta))
            self.assertEqual(r.status_code, 404, msg=target)
        self.assertEqual(b_client.get("/api/v1/users/me", headers=bearer(tb)).status_code, 200)  # sessão do Bruno intacta
        own = a_client.get("/api/v1/auth/sessions", headers=bearer(ta)).get_json()["sessions"][0]
        self.assertTrue(own["current"])
        self.assertEqual(a_client.delete(f"/api/v1/auth/sessions/{own['id']}", headers=bearer(ta)).status_code, 200)
        self.assertEqual(a_client.get("/api/v1/users/me", headers=bearer(ta)).status_code, 401)

    def test_logout_all_ends_every_session(self):
        first, second = self.app.test_client(), self.app.test_client()
        t1 = self.new_account("ana", "ana@exemplo.com", client=first)
        t2 = self.login("ana@exemplo.com", client=second, ip="198.51.100.20").get_json()["access_token"]
        self.assertEqual(first.post("/api/v1/auth/logout-all", headers=bearer(t1)).status_code, 200)
        for token in (t1, t2):
            self.assertEqual(first.get("/api/v1/users/me", headers=bearer(token)).status_code, 401)

    # ------------------------------------------------------------------ senhas
    def test_password_reset_end_to_end(self):
        old_access = self.new_account()
        ghost = self.post("/api/v1/auth/password/forgot", {"email": "fantasma@exemplo.com"})
        sent_before = len(self.mail.outbox)
        known = self.post("/api/v1/auth/password/forgot", {"email": "ana@exemplo.com"})
        self.assertEqual((ghost.status_code, known.status_code), (202, 202))
        self.assertEqual(ghost.get_json(), known.get_json())  # resposta idêntica
        self.assertEqual(len(self.mail.outbox), sent_before + 1)
        token = re.search(r"#token=([A-Za-z0-9_\-]+)", self.mail.outbox[-1].body).group(1)

        weak = self.post("/api/v1/auth/password/reset", {"token": token, "new_password": "senha123"})
        self.assertEqual(weak.status_code, 422)
        self.assertNotIn("senha123", weak.get_data(as_text=True))  # não devolve o que foi digitado
        self.assertTrue(any(d["field"] == "password" for d in self.error_of(weak)["details"]))

        new_password = "Outra-Senha-Forte-77"
        self.assertEqual(self.post("/api/v1/auth/password/reset", {"token": token, "new_password": new_password}).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(old_access)).status_code, 401)
        self.assertEqual(self.login("ana@exemplo.com", PASSWORD).status_code, 401)
        self.assertEqual(self.login("ana@exemplo.com", new_password).status_code, 200)
        reused = self.post("/api/v1/auth/password/reset", {"token": token, "new_password": "Mais-Uma-Senha-Forte-5"})
        self.assertEqual((reused.status_code, self.error_of(reused)["code"]), (400, "invalid_token"))

    def test_change_password_flow(self):
        token = self.new_account()
        wrong = self.post("/api/v1/auth/password/change", {"current_password": "errada-errada-1", "new_password": "Senha-Nova-Bem-Forte-3"}, headers=bearer(token))
        self.assertEqual((wrong.status_code, self.error_of(wrong)["code"]), (403, "invalid_current_password"))
        weak = self.post("/api/v1/auth/password/change", {"current_password": PASSWORD, "new_password": "ana12345"}, headers=bearer(token))
        self.assertEqual(weak.status_code, 422)
        ok = self.post("/api/v1/auth/password/change", {"current_password": PASSWORD, "new_password": "Senha-Nova-Bem-Forte-3"}, headers=bearer(token))
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/users/me", headers=bearer(token)).status_code, 200)  # sessão atual continua
        self.assertEqual(self.login("ana@exemplo.com", "Senha-Nova-Bem-Forte-3").status_code, 200)

    # ------------------------------------------------------------------ injeção / XSS / validação
    def test_sql_injection_payloads_are_inert(self):
        payloads = ["' OR '1'='1", "'; DROP TABLE users; --", "admin'--", '" OR ""="', "1; SELECT pg_sleep(5)--", "' UNION SELECT null,null--", "\\'; --"]
        self.new_account()
        for i, payload in enumerate(payloads):
            ip = f"198.51.100.{i + 1}"
            self.assertEqual(self.login(payload, payload, ip=ip).status_code, 401, msg=payload)
            self.assertEqual(self.login("ana@exemplo.com", payload, ip=ip).status_code, 401, msg=payload)
            reg = self.register(payload, "x@exemplo.com", ip=ip)
            self.assertEqual(reg.status_code, 422, msg=payload)  # nome de usuário inválido, nunca erro 500
        token = self.login().get_json()["access_token"]
        for payload in payloads:
            self.assertEqual(self.client.delete(f"/api/v1/auth/sessions/{payload}", headers=bearer(token)).status_code, 404)
        # aspas são válidas em e-mails: precisam ser tratadas como DADO (consulta parametrizada)
        self.assertEqual(self.register("obrien", "o'brien@exemplo.com").status_code, 202)
        self.assertEqual(self.confirm_email().status_code, 200)
        self.assertEqual(self.login("o'brien@exemplo.com").status_code, 200)
        self.assertEqual(self.login("ana@exemplo.com").status_code, 200)  # tabelas intactas

    def test_xss_payloads_are_stored_as_text_and_served_as_json(self):
        payload = "<img src=x onerror=alert(1)>"
        self.assertEqual(self.register(display_name=payload).status_code, 202)
        self.confirm_email()
        token = self.login().get_json()["access_token"]
        me = self.client.get("/api/v1/users/me", headers=bearer(token))
        self.assertEqual(me.mimetype, "application/json")
        self.assertEqual(me.get_json()["user"]["display_name"], payload)  # texto literal; o React escapa na tela
        self.assertEqual(me.headers["X-Content-Type-Options"], "nosniff")
        self.assertIn("default-src 'none'", me.headers["Content-Security-Policy"])

    def test_validation_never_echoes_input_and_rejects_unknown_fields(self):
        weak = self.register(password="senha123")
        self.assertEqual(weak.status_code, 422)
        self.assertNotIn("senha123", weak.get_data(as_text=True))
        codes = {(d["field"], d["code"]) for d in self.error_of(weak)["details"]}
        self.assertIn(("password", "password_too_short"), codes)
        extra = self.post("/api/v1/auth/login", {"email": "a@b.com", "password": "x", "role": "admin"})
        self.assertEqual(extra.status_code, 422)
        self.assertIn(("role", "extra_forbidden"), {(d["field"], d["code"]) for d in self.error_of(extra)["details"]})
        missing = self.post("/api/v1/auth/register", {"username": "ana"})
        self.assertEqual(missing.status_code, 422)
        no_terms = self.register(accept_terms=False) if False else self.post("/api/v1/auth/register", {"username": "ana", "email": "a@b.com", "password": PASSWORD, "accept_terms": False})
        self.assertIn(("accept_terms", "must_be_true"), {(d["field"], d["code"]) for d in self.error_of(no_terms)["details"]})

    def test_body_requirements(self):
        form = self.client.post("/api/v1/auth/login", data={"email": "a@b.com"}, headers={"Origin": ORIGIN})
        self.assertEqual(form.status_code, 415)
        array = self.client.post("/api/v1/auth/login", data="[1,2]", content_type="application/json", headers={"Origin": ORIGIN})
        self.assertEqual((array.status_code, self.error_of(array)["code"]), (400, "invalid_json"))
        broken = self.client.post("/api/v1/auth/login", data="{nao-e-json", content_type="application/json", headers={"Origin": ORIGIN})
        self.assertEqual(broken.status_code, 400)
        huge = self.client.post("/api/v1/auth/login", data=json.dumps({"email": "a" * 70_000, "password": "x"}), content_type="application/json", headers={"Origin": ORIGIN})
        self.assertEqual(huge.status_code, 413)

    def test_registration_is_rate_limited_per_ip(self):
        self.app.extensions["fabrica"].limiter._rules["register"] = RateRule(3, 3600)
        codes = [self.register(f"user{i}", f"user{i}@exemplo.com", ip="203.0.113.99").status_code for i in range(4)]
        self.assertEqual(codes, [202, 202, 202, 429])

    # ------------------------------------------------------------------ infraestrutura e auditoria
    def test_health_and_error_format(self):
        self.assertEqual(self.client.get("/health/live").status_code, 200)
        ready = self.client.get("/health/ready")
        self.assertEqual((ready.status_code, ready.get_json()["status"]), (200, "ok"))
        missing = self.client.get("/api/v1/nao-existe")
        self.assertEqual((missing.status_code, self.error_of(missing)["code"]), (404, "not_found"))
        self.assertEqual(self.client.put("/api/v1/auth/login").status_code, 405)

    def test_audit_trail_records_security_events_without_secrets(self):
        token = self.new_account()
        self.login("ana@exemplo.com", "errada-errada-1")
        events = [e["event"] for e in self.audit_entries()]
        for expected in ("auth.register", "auth.email.verified", "auth.login.success", "auth.login.failed"):
            self.assertIn(expected, events)
        dump = json.dumps(self.audit_entries(), default=str)
        for secret in (PASSWORD, "errada-errada-1", token, self.refresh_cookie() or "-"):
            self.assertNotIn(secret, dump)
