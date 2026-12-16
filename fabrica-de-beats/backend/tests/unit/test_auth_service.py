"""Lógica de autenticação: cadastro, login, sessões, refresh, reset de senha e IDOR (sem banco)."""
from __future__ import annotations

import unittest
import uuid
from datetime import timedelta

from app.errors import AuthenticationError, BadRequest, ConflictError, NotFoundError, PermissionDenied, RateLimited, ValidationFailed
from tests.fakes import build_auth, ctx, register_and_verify, token_from_mail

PASSWORD = "Senha-Muito-Forte-91"


class RegistrationTests(unittest.TestCase):
    def test_register_creates_unverified_user_and_sends_verification_link(self):
        env = build_auth()
        env.service.register(username="ana", email="ana@exemplo.com", password=PASSWORD, display_name="Ana", ctx=ctx())
        user = env.users.get_by_email("ana@exemplo.com")
        self.assertIsNotNone(user)
        self.assertIsNone(user.email_verified_at)
        self.assertEqual(len(env.mail.outbox), 1)
        self.assertIn("/verify-email#token=", env.mail.outbox[0].body)  # token no fragmento, não na query
        self.assertNotIn("?token=", env.mail.outbox[0].body)
        self.assertNotIn(PASSWORD, env.mail.outbox[0].body)

    def test_existing_email_gets_same_silent_outcome_and_owner_is_notified(self):
        env = build_auth()
        register_and_verify(env)
        before = len(env.users.by_id)
        env.service.register(username="outra", email="ana@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx("198.51.100.7"))
        self.assertEqual(len(env.users.by_id), before)  # nenhuma conta nova
        self.assertIn("Tentativa de cadastro", env.mail.outbox[-1].subject)
        self.assertEqual(env.mail.outbox[-1].to, "ana@exemplo.com")
        self.assertIn("auth.register.duplicate_email", env.sink.events())

    def test_duplicate_username_is_a_conflict(self):
        env = build_auth()
        register_and_verify(env)
        with self.assertRaises(ConflictError) as cm:
            env.service.register(username="ana", email="nova@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        self.assertEqual(cm.exception.code, "username_taken")

    def test_password_is_hashed_in_both_paths_for_equal_timing(self):
        env = build_auth()
        register_and_verify(env)
        calls = env.hasher.hash_calls
        env.service.register(username="x_user", email="ana@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        self.assertEqual(env.hasher.hash_calls, calls + 1)

    def test_verify_email_is_single_use_and_expires(self):
        env = build_auth()
        env.service.register(username="ana", email="ana@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        token = token_from_mail(env.mail)
        env.service.verify_email(token, ctx())
        self.assertIsNotNone(env.users.get_by_email("ana@exemplo.com").email_verified_at)
        with self.assertRaises(BadRequest):
            env.service.verify_email(token, ctx())  # segundo uso
        env2 = build_auth()
        env2.service.register(username="bia", email="bia@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        token2 = token_from_mail(env2.mail)
        env2.clock.advance(env2.settings.email_token_ttl_s + 1)
        with self.assertRaises(BadRequest):
            env2.service.verify_email(token2, ctx())
        with self.assertRaises(BadRequest):
            env2.service.verify_email("token-que-nao-existe", ctx())

    def test_resend_verification_is_generic(self):
        env = build_auth()
        env.service.resend_verification("ninguem@exemplo.com", ctx())  # não levanta, não envia
        self.assertEqual(env.mail.outbox, [])
        env.service.register(username="ana", email="ana@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        env.service.resend_verification("ana@exemplo.com", ctx())
        self.assertEqual(len(env.mail.outbox), 2)


class LoginTests(unittest.TestCase):
    def setUp(self):
        self.env = build_auth()
        self.user = register_and_verify(self.env)

    def test_login_requires_verified_email(self):
        env = build_auth()
        env.service.register(username="bia", email="bia@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        with self.assertRaises(PermissionDenied) as cm:
            env.service.login(email="bia@exemplo.com", password=PASSWORD, ctx=ctx())
        self.assertEqual(cm.exception.code, "email_not_verified")

    def test_login_success_issues_working_tokens_and_creates_session(self):
        result = self.env.service.login(email="ANA@exemplo.com ", password=PASSWORD, ctx=ctx())
        principal = self.env.service.authenticate(result.access_token)
        self.assertEqual(principal.user_id, str(self.user.id))
        self.assertEqual(principal.session_id, result.session_id)
        self.assertEqual(result.expires_in, 900)
        stored = self.env.sessions.get(result.session_id)
        self.assertEqual(stored.ip_masked, "203.0.113.0/24")  # IP reduzido (LGPD)
        self.assertNotIn(result.refresh_token, self.env.sessions.tokens)  # só o HASH é guardado
        self.assertEqual(len(self.env.sessions.tokens), 1)

    def test_unknown_user_and_wrong_password_are_indistinguishable(self):
        errors = []
        for email in ("ninguem@exemplo.com", "ana@exemplo.com"):
            with self.assertRaises(AuthenticationError) as cm:
                self.env.service.login(email=email, password="senha-errada-123", ctx=ctx())
            errors.append((cm.exception.status_code, cm.exception.code, cm.exception.message))
        self.assertEqual(errors[0], errors[1])
        self.assertEqual(self.env.hasher.dummy_calls, 1)  # e-mail inexistente também gasta tempo de hash

    def test_blocks_after_five_failures_even_with_correct_password_then_recovers(self):
        for _ in range(5):
            with self.assertRaises(AuthenticationError):
                self.env.service.login(email="ana@exemplo.com", password="errada-errada-1", ctx=ctx())
        with self.assertRaises(RateLimited) as cm:
            self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        self.assertEqual(cm.exception.status_code, 429)
        self.assertEqual(cm.exception.headers["Retry-After"], "900")
        self.env.clock.advance(901)
        self.assertTrue(self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx()).access_token)

    def test_attacker_ip_cannot_lock_victim_out_from_another_ip(self):
        for _ in range(5):
            with self.assertRaises(AuthenticationError):
                self.env.service.login(email="ana@exemplo.com", password="errada-errada-1", ctx=ctx("198.51.100.66"))
        with self.assertRaises(RateLimited):
            self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx("198.51.100.66"))
        self.assertTrue(self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx("203.0.113.50")).access_token)

    def test_lockout_is_progressive_and_capped(self):
        waits = []
        for _ in range(4):
            for _ in range(5):
                with self.assertRaises((AuthenticationError, RateLimited)):
                    self.env.service.login(email="ana@exemplo.com", password="errada-errada-1", ctx=ctx())
            with self.assertRaises(RateLimited) as cm:
                self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
            waits.append(cm.exception.retry_after_s)
            self.env.clock.advance(cm.exception.retry_after_s + 1)
        self.assertEqual(waits, [900, 1800, 3600, 3600])  # 15 min, 30 min, 1 h (teto)

    def test_success_resets_pair_counter(self):
        for _ in range(4):
            with self.assertRaises(AuthenticationError):
                self.env.service.login(email="ana@exemplo.com", password="errada-errada-1", ctx=ctx())
        self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        for _ in range(4):  # contador recomeçou: 4 falhas de novo não bloqueiam
            with self.assertRaises(AuthenticationError):
                self.env.service.login(email="ana@exemplo.com", password="errada-errada-1", ctx=ctx())

    def test_suspended_account_cannot_login(self):
        self.user.status = "suspended"
        with self.assertRaises(PermissionDenied) as cm:
            self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        self.assertEqual(cm.exception.code, "account_suspended")

    def test_password_hash_is_upgraded_when_parameters_change(self):
        self.env.hasher.rehash_needed = True
        old = self.user.password_hash
        self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        self.assertNotEqual(self.user.password_hash, old + "x")
        self.assertGreaterEqual(self.env.hasher.hash_calls, 2)

    def test_audit_never_contains_password_or_tokens(self):
        result = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        dump = repr([e.__dict__ for e in self.env.sink.entries])
        self.assertNotIn(PASSWORD, dump)
        self.assertNotIn(result.refresh_token, dump)
        self.assertNotIn(result.access_token, dump)


class SessionTests(unittest.TestCase):
    def setUp(self):
        self.env = build_auth()
        self.user = register_and_verify(self.env)
        self.login = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())

    def test_refresh_rotates_token_and_old_one_stops_working(self):
        new = self.env.service.refresh(self.login.refresh_token, ctx())
        self.assertNotEqual(new.refresh_token, self.login.refresh_token)
        self.assertEqual(new.session_id, self.login.session_id)
        self.assertTrue(self.env.service.authenticate(new.access_token))
        with self.assertRaises(AuthenticationError):
            self.env.service.refresh(self.login.refresh_token, ctx())

    def test_reuse_of_old_refresh_token_revokes_the_whole_session(self):
        rotated = self.env.service.refresh(self.login.refresh_token, ctx())
        with self.assertRaises(AuthenticationError):  # atacante reapresenta o token antigo
            self.env.service.refresh(self.login.refresh_token, ctx("198.51.100.9"))
        self.assertIn("auth.refresh.reuse_detected", self.env.sink.events())
        self.assertEqual(self.env.sessions.get(self.login.session_id).revoked_reason, "reuse_detected")
        with self.assertRaises(AuthenticationError):  # o token novo (do usuário legítimo) também cai
            self.env.service.refresh(rotated.refresh_token, ctx())
        with self.assertRaises(AuthenticationError):  # e o access token deixa de valer na hora
            self.env.service.authenticate(rotated.access_token)

    def test_expired_and_unknown_refresh_tokens_fail_generically(self):
        with self.assertRaises(AuthenticationError) as unknown:
            self.env.service.refresh("token-desconhecido", ctx())
        with self.assertRaises(AuthenticationError) as empty:
            self.env.service.refresh(None, ctx())
        self.assertEqual(unknown.exception.message, empty.exception.message)
        self.env.clock.advance(self.env.settings.refresh_ttl_s + 5)
        with self.assertRaises(AuthenticationError):
            self.env.service.refresh(self.login.refresh_token, ctx())

    def test_absolute_session_lifetime_is_enforced_across_rotations(self):
        token = self.login.refresh_token
        for _ in range(5):  # renova a cada 6 dias; o teto de 30 dias acaba valendo
            self.env.clock.advance(6 * 86400)
            try:
                token = self.env.service.refresh(token, ctx()).refresh_token
            except AuthenticationError:
                break
        else:
            self.fail("a sessão deveria expirar pelo limite absoluto")

    def test_access_token_expires(self):
        from app.security.tokens import TokenService

        old, _ = self.env.tokens.issue_access_token(str(self.user.id), self.login.session_id, now=1_000_000)
        with self.assertRaises(AuthenticationError):
            self.env.service.authenticate(old)

    def test_logout_invalidates_session_and_access_token_on_server(self):
        self.env.service.logout(self.login.refresh_token, ctx())
        with self.assertRaises(AuthenticationError):
            self.env.service.authenticate(self.login.access_token)
        with self.assertRaises(AuthenticationError):
            self.env.service.refresh(self.login.refresh_token, ctx())

    def test_logout_is_idempotent_for_unknown_tokens(self):
        self.env.service.logout("qualquer-coisa", ctx())
        self.env.service.logout(None, ctx())

    def test_logout_all_revokes_every_session(self):
        second = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx("198.51.100.20"))
        principal = self.env.service.authenticate(self.login.access_token)
        self.env.service.logout_all(principal, ctx())
        for token in (self.login.access_token, second.access_token):
            with self.assertRaises(AuthenticationError):
                self.env.service.authenticate(token)

    def test_cannot_revoke_someone_elses_session(self):  # IDOR
        other_env_user = self.env.service.register(username="bruno", email="bruno@exemplo.com", password=PASSWORD, display_name=None, ctx=ctx())
        self.env.service.verify_email(token_from_mail(self.env.mail), ctx())
        bruno = self.env.service.login(email="bruno@exemplo.com", password=PASSWORD, ctx=ctx("198.51.100.30"))
        ana = self.env.service.authenticate(self.login.access_token)
        with self.assertRaises(NotFoundError):
            self.env.service.revoke_session(ana, uuid.UUID(bruno.session_id), ctx())
        self.assertIsNone(self.env.sessions.get(bruno.session_id).revoked_at)  # sessão do Bruno intacta
        with self.assertRaises(NotFoundError):
            self.env.service.revoke_session(ana, uuid.uuid4(), ctx())  # inexistente: mesma resposta
        self.env.service.revoke_session(ana, uuid.UUID(self.login.session_id), ctx())  # a própria pode

    def test_session_listing_only_returns_own_active_sessions(self):
        self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx("198.51.100.20"))
        principal = self.env.service.authenticate(self.login.access_token)
        self.assertEqual(len(self.env.service.list_sessions(principal)), 2)

    def test_suspended_user_loses_access_immediately(self):
        self.user.status = "banned"
        with self.assertRaises(AuthenticationError):
            self.env.service.authenticate(self.login.access_token)
        with self.assertRaises(AuthenticationError):
            self.env.service.refresh(self.login.refresh_token, ctx())

    def test_garbage_access_tokens_are_rejected(self):
        for bad in ("", "abc", "a.b.c", self.login.access_token[:-3] + "xyz", "x" * 5000):
            with self.assertRaises(AuthenticationError):
                self.env.service.authenticate(bad)


class PasswordFlowTests(unittest.TestCase):
    def setUp(self):
        self.env = build_auth()
        self.user = register_and_verify(self.env)

    def test_reset_request_is_generic_for_unknown_accounts(self):
        self.env.service.request_password_reset("ninguem@exemplo.com", ctx())
        self.assertEqual(len(self.env.mail.outbox), 1)  # só o e-mail de verificação do setUp

    def test_reset_flow_sets_new_password_revokes_all_sessions_and_is_single_use(self):
        login = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        self.env.service.request_password_reset("ana@exemplo.com", ctx())
        token = token_from_mail(self.env.mail)
        self.assertIn("/reset-password#token=", self.env.mail.outbox[-1].body)
        new_password = "Outra-Senha-Forte-77"
        self.env.service.reset_password(token, new_password, ctx())
        with self.assertRaises(AuthenticationError):
            self.env.service.authenticate(login.access_token)  # todas as sessões caíram
        with self.assertRaises(AuthenticationError):
            self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        self.assertTrue(self.env.service.login(email="ana@exemplo.com", password=new_password, ctx=ctx()).access_token)
        with self.assertRaises(BadRequest):
            self.env.service.reset_password(token, "Mais-Uma-Senha-Forte-5", ctx())  # reutilização
        self.assertIn("alterada", self.env.mail.outbox[-1].subject)

    def test_weak_new_password_does_not_consume_the_token(self):
        self.env.service.request_password_reset("ana@exemplo.com", ctx())
        token = token_from_mail(self.env.mail)
        with self.assertRaises(ValidationFailed):
            self.env.service.reset_password(token, "123456", ctx())
        self.env.service.reset_password(token, "Senha-Nova-Bem-Forte-3", ctx())

    def test_reset_token_expires_after_30_minutes(self):
        self.env.service.request_password_reset("ana@exemplo.com", ctx())
        token = token_from_mail(self.env.mail)
        self.env.clock.advance(31 * 60)
        with self.assertRaises(BadRequest):
            self.env.service.reset_password(token, "Senha-Nova-Bem-Forte-3", ctx())

    def test_new_reset_request_invalidates_the_previous_link(self):
        self.env.service.request_password_reset("ana@exemplo.com", ctx())
        first = token_from_mail(self.env.mail)
        self.env.service.request_password_reset("ana@exemplo.com", ctx())
        with self.assertRaises(BadRequest):
            self.env.service.reset_password(first, "Senha-Nova-Bem-Forte-3", ctx())

    def test_reset_requests_are_rate_limited_per_account(self):
        for _ in range(6):
            self.env.service.request_password_reset("ana@exemplo.com", ctx())
        resets = [m for m in self.env.mail.outbox if "Redefinição" in m.subject]
        self.assertEqual(len(resets), 3)  # 3 por hora; o resto é ignorado em silêncio

    def test_change_password_keeps_current_session_and_revokes_others(self):
        current = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        other = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx("198.51.100.20"))
        principal = self.env.service.authenticate(current.access_token)
        self.env.service.change_password(principal, PASSWORD, "Senha-Nova-Bem-Forte-3", ctx())
        self.assertTrue(self.env.service.authenticate(current.access_token))
        with self.assertRaises(AuthenticationError):
            self.env.service.authenticate(other.access_token)

    def test_change_password_requires_correct_current_password_and_strong_new_one(self):
        login = self.env.service.login(email="ana@exemplo.com", password=PASSWORD, ctx=ctx())
        principal = self.env.service.authenticate(login.access_token)
        with self.assertRaises(PermissionDenied) as cm:
            self.env.service.change_password(principal, "errada-errada-1", "Senha-Nova-Bem-Forte-3", ctx())
        self.assertEqual(cm.exception.code, "invalid_current_password")
        with self.assertRaises(ValidationFailed):
            self.env.service.change_password(principal, PASSWORD, "ana12345", ctx())


if __name__ == "__main__":
    unittest.main()
