"""Regras de negócio de autenticação, sessões e contas.

Esta camada NÃO conhece Flask nem SQLAlchemy: recebe repositórios e componentes de segurança
por injeção. Por isso a lógica crítica (rotação de refresh token, detecção de reutilização,
respostas genéricas, limites de tentativa) é testável sem banco de dados.
"""
from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any, Callable, NoReturn

from app.config.settings import Settings
from app.errors import (
    AuthenticationError,
    BadRequest,
    ConflictError,
    NotFoundError,
    PermissionDenied,
    ValidationFailed,
)
from app.repositories.errors import DuplicateError
from app.security.audit import AuditEvent, AuditLogger
from app.security.passwords import PasswordHasherPort
from app.security.permissions import Principal
from app.security.rate_limit import RateLimiter
from app.security.tokens import TokenError, TokenService, generate_opaque_token, hash_opaque_token
from app.security.validators import check_password_policy, normalize_email_lenient
from app.services.context import RequestContext
from app.services.login_throttle import LoginThrottle
from app.services.mail_service import AccountMailer
from app.utils.ip import mask_ip
from app.utils.time import utcnow

logger = logging.getLogger(__name__)

GENERIC_LOGIN_ERROR = "E-mail ou senha incorretos."
SESSION_INVALID = "Sessão expirada. Entre novamente."
INVALID_LINK = "Link inválido ou expirado."


@dataclass(frozen=True)
class AuthResult:
    user: Any
    session_id: str
    access_token: str
    expires_in: int
    refresh_token: str
    refresh_max_age_s: int


class AuthService:
    def __init__(
        self,
        *,
        users: Any,
        sessions: Any,
        email_tokens: Any,
        hasher: PasswordHasherPort,
        tokens: TokenService,
        throttle: LoginThrottle,
        limiter: RateLimiter,
        audit: AuditLogger,
        mailer: AccountMailer,
        uow: Any,
        settings: Settings,
        clock: Callable[[], Any] = utcnow,
    ) -> None:
        self._users = users
        self._sessions = sessions
        self._email_tokens = email_tokens
        self._hasher = hasher
        self._tokens = tokens
        self._throttle = throttle
        self._limiter = limiter
        self._audit = audit
        self._mailer = mailer
        self._uow = uow
        self._s = settings
        self._clock = clock

    # ------------------------------------------------------------------ utilidades internas
    def _log(
        self,
        event: str,
        ctx: RequestContext,
        *,
        outcome: str = "success",
        actor_id: Any = None,
        target_type: str | None = None,
        target_id: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        self._audit.record(
            event,
            outcome=outcome,
            actor_id=actor_id,
            target_type=target_type,
            target_id=target_id,
            ip=ctx.ip,
            user_agent=ctx.user_agent,
            request_id=ctx.request_id,
            details=details,
        )

    def _safe_mail(self, send: Callable[..., None], *args: Any) -> None:
        try:
            send(*args)
        except Exception:  # noqa: BLE001 - falha de e-mail nunca revela nem derruba o fluxo
            logger.exception("account_mail_failed")

    def _new_email_token(self, user_id: Any, purpose: str, ttl_s: int, now: Any) -> str:
        raw = generate_opaque_token()
        self._email_tokens.create(
            user_id=user_id,
            purpose=purpose,
            token_hash=hash_opaque_token(raw),
            expires_at=now + timedelta(seconds=ttl_s),
            now=now,
        )
        return raw

    def _issue_tokens(self, user: Any, session: Any, now: Any) -> AuthResult:
        raw_refresh = generate_opaque_token()
        expires_at = min(now + timedelta(seconds=self._s.refresh_ttl_s), session.absolute_expires_at)
        self._sessions.add_refresh_token(
            session_id=session.id, token_hash=hash_opaque_token(raw_refresh), expires_at=expires_at, now=now
        )
        access, ttl = self._tokens.issue_access_token(str(user.id), str(session.id))
        return AuthResult(
            user=user,
            session_id=str(session.id),
            access_token=access,
            expires_in=ttl,
            refresh_token=raw_refresh,
            refresh_max_age_s=max(int((expires_at - now).total_seconds()), 1),
        )

    @staticmethod
    def _password_errors(codes: list[str]) -> ValidationFailed:
        return ValidationFailed(details=[{"field": "password", "code": code} for code in codes])

    # ------------------------------------------------------------------ cadastro
    def register(self, *, username: str, email: str, password: str, display_name: str | None, ctx: RequestContext) -> None:
        """Resposta idêntica exista o e-mail ou não (não revela cadastros). O nome de usuário é público."""
        problems = check_password_policy(password, email=email, username=username)
        if problems:
            raise self._password_errors(problems)
        now = self._clock()
        password_hash = self._hasher.hash(password)  # mesmo custo nos dois caminhos
        if self._users.get_by_username(username) is not None:
            raise ConflictError("Nome de usuário indisponível.", code="username_taken")
        existing = self._users.get_by_email(email)
        if existing is not None:
            self._notify_existing_account(existing, email, ctx)
            return
        try:
            user = self._users.create(
                username=username,
                email=email,
                password_hash=password_hash,
                display_name=display_name or username,
                terms_version=self._s.terms_version,
                now=now,
            )
        except DuplicateError as dup:
            if dup.field == "username":
                raise ConflictError("Nome de usuário indisponível.", code="username_taken") from dup
            existing = self._users.get_by_email(email)
            if existing is not None:
                self._notify_existing_account(existing, email, ctx)
            return
        raw = self._new_email_token(user.id, "verify_email", self._s.email_token_ttl_s, now)
        self._log(AuditEvent.REGISTER, ctx, actor_id=user.id)
        self._uow.commit()
        self._safe_mail(self._mailer.send_verification, user.email, raw)

    def _notify_existing_account(self, existing: Any, email: str, ctx: RequestContext) -> None:
        self._log(AuditEvent.REGISTER_DUPLICATE, ctx, actor_id=existing.id)
        self._uow.commit()
        decision = self._limiter.consume("recovery_account", self._limiter.ident("exists", email))
        if decision.allowed:
            self._safe_mail(self._mailer.send_account_exists, existing.email)

    def verify_email(self, raw_token: str, ctx: RequestContext) -> None:
        now = self._clock()
        record = self._email_tokens.find("verify_email", hash_opaque_token(raw_token), for_update=True)
        user = self._users.get(record.user_id) if record is not None else None
        if record is None or user is None or record.used_at is not None or record.expires_at <= now:
            self._log(AuditEvent.EMAIL_VERIFY_FAILED, ctx, outcome="failure")
            self._uow.commit()
            raise BadRequest(INVALID_LINK, code="invalid_token")
        self._email_tokens.mark_used(record, now)
        if user.email_verified_at is None:
            self._users.mark_email_verified(user, now)
        self._log(AuditEvent.EMAIL_VERIFIED, ctx, actor_id=user.id)
        self._uow.commit()

    def resend_verification(self, email: str, ctx: RequestContext) -> None:
        """Sempre responde igual; só envia se a conta existe, está pendente e dentro do limite."""
        now = self._clock()
        email_n = normalize_email_lenient(email)
        decision = self._limiter.consume("verify_resend", self._limiter.ident("verify", email_n))
        user = self._users.get_by_email(email_n)
        if user is None or user.email_verified_at is not None or user.status != "active" or not decision.allowed:
            return
        self._email_tokens.invalidate_pending(user.id, "verify_email", now)
        raw = self._new_email_token(user.id, "verify_email", self._s.email_token_ttl_s, now)
        self._log(AuditEvent.VERIFICATION_RESENT, ctx, actor_id=user.id)
        self._uow.commit()
        self._safe_mail(self._mailer.send_verification, user.email, raw)

    # ------------------------------------------------------------------ login / refresh / logout
    def login(self, *, email: str, password: str, ctx: RequestContext) -> AuthResult:
        account = normalize_email_lenient(email)
        self._throttle.check(ctx.ip, account)
        user = self._users.get_by_email(account)
        if user is None:
            self._hasher.verify_dummy(password)  # gasta o mesmo tempo de uma senha errada
            self._login_failed(ctx, account, None, "unknown_user")
        if not self._hasher.verify(user.password_hash, password):
            self._login_failed(ctx, account, user, "bad_password")
        if user.status != "active":
            self._log(AuditEvent.LOGIN_DENIED, ctx, outcome="failure", actor_id=user.id, details={"status": user.status})
            self._uow.commit()
            raise PermissionDenied("Esta conta está suspensa. Entre em contato com o suporte.", code="account_suspended")
        if self._s.require_email_verification and user.email_verified_at is None:
            self._log(AuditEvent.LOGIN_DENIED, ctx, outcome="failure", actor_id=user.id, details={"reason": "email_not_verified"})
            self._uow.commit()
            raise PermissionDenied("Confirme seu e-mail para entrar.", code="email_not_verified")

        now = self._clock()
        if self._hasher.needs_rehash(user.password_hash):
            self._users.set_password_hash(user, self._hasher.hash(password))
        session = self._sessions.create(
            user_id=user.id,
            user_agent=ctx.user_agent[:255],
            ip_masked=mask_ip(ctx.ip),
            now=now,
            absolute_expires_at=now + timedelta(seconds=self._s.session_max_age_s),
        )
        result = self._issue_tokens(user, session, now)
        self._users.touch_login(user, now)
        self._throttle.success(ctx.ip, account)
        self._log(AuditEvent.LOGIN_SUCCESS, ctx, actor_id=user.id, target_type="session", target_id=str(session.id))
        self._uow.commit()
        return result

    def _login_failed(self, ctx: RequestContext, account: str, user: Any, reason: str) -> NoReturn:
        blocked = self._throttle.failure(ctx.ip, account)
        self._log(
            AuditEvent.LOGIN_FAILED,
            ctx,
            outcome="failure",
            actor_id=user.id if user is not None else None,
            details={"reason": reason, "account": self._limiter.ident("acct", account)},
        )
        if blocked:
            self._log(AuditEvent.LOGIN_BLOCKED, ctx, outcome="failure", actor_id=user.id if user is not None else None)
        self._uow.commit()
        raise AuthenticationError(GENERIC_LOGIN_ERROR, code="invalid_credentials")

    def _refresh_denied(self, ctx: RequestContext, reason: str, session: Any = None) -> NoReturn:
        self._log(
            AuditEvent.REFRESH_FAILED,
            ctx,
            outcome="failure",
            actor_id=session.user_id if session is not None else None,
            details={"reason": reason},
        )
        self._uow.commit()
        raise AuthenticationError(SESSION_INVALID, code="session_invalid")

    def refresh(self, raw_refresh: str | None, ctx: RequestContext) -> AuthResult:
        if not raw_refresh or len(raw_refresh) > 256:
            raise AuthenticationError(SESSION_INVALID, code="session_invalid")
        now = self._clock()
        token = self._sessions.find_refresh_token(hash_opaque_token(raw_refresh), for_update=True)
        if token is None:
            self._refresh_denied(ctx, "unknown_token")
        session = self._sessions.get(token.session_id)
        if session is None or session.revoked_at is not None:
            self._refresh_denied(ctx, "session_revoked", session)
        if token.used_at is not None:
            # Token antigo reapresentado: provável roubo. Derruba a sessão inteira.
            self._sessions.revoke(session, "reuse_detected", now)
            self._log(
                AuditEvent.REFRESH_REUSE_DETECTED,
                ctx,
                outcome="failure",
                actor_id=session.user_id,
                target_type="session",
                target_id=str(session.id),
            )
            self._uow.commit()
            raise AuthenticationError(SESSION_INVALID, code="session_invalid")
        if token.expires_at <= now or session.absolute_expires_at <= now:
            self._sessions.revoke(session, "expired", now)
            self._refresh_denied(ctx, "expired", session)
        user = self._users.get(session.user_id)
        if user is None or user.status != "active":
            self._sessions.revoke(session, "user_inactive", now)
            self._refresh_denied(ctx, "user_inactive", session)

        self._sessions.mark_used(token, now)
        result = self._issue_tokens(user, session, now)  # novo refresh token (rotação)
        self._sessions.touch(session, now)
        self._uow.commit()
        return result

    def logout(self, raw_refresh: str | None, ctx: RequestContext) -> None:
        """Idempotente: nunca falha para o usuário; invalida a sessão no servidor se existir."""
        if not raw_refresh or len(raw_refresh) > 256:
            return
        token = self._sessions.find_refresh_token(hash_opaque_token(raw_refresh))
        session = self._sessions.get(token.session_id) if token is not None else None
        if session is None:
            return
        self._sessions.revoke(session, "logout", self._clock())
        self._log(AuditEvent.LOGOUT, ctx, actor_id=session.user_id, target_type="session", target_id=str(session.id))
        self._uow.commit()

    # ------------------------------------------------------------------ autenticação de requisições
    def authenticate(self, access_token: str) -> Principal:
        try:
            claims = self._tokens.decode_access_token(access_token)
        except TokenError as exc:
            raise AuthenticationError("Autenticação necessária.", code="unauthorized") from exc
        now = self._clock()
        session = self._sessions.get(uuid.UUID(claims.session_id))
        if (
            session is None
            or session.revoked_at is not None
            or session.absolute_expires_at <= now
            or str(session.user_id) != claims.user_id
        ):
            raise AuthenticationError("Autenticação necessária.", code="unauthorized")
        user = self._users.get(uuid.UUID(claims.user_id))
        if user is None or user.status != "active":
            raise AuthenticationError("Autenticação necessária.", code="unauthorized")
        from app.security.owner import effective_role, is_owner

        return Principal(user_id=str(user.id), session_id=str(session.id), role=effective_role(user, self._s), username=user.username, is_owner=is_owner(user, self._s))

    # ------------------------------------------------------------------ sessões do usuário
    def list_sessions(self, principal: Principal) -> list[Any]:
        return self._sessions.list_active(uuid.UUID(principal.user_id), self._clock())

    def revoke_session(self, principal: Principal, session_id: uuid.UUID, ctx: RequestContext) -> None:
        session = self._sessions.get(session_id)
        if session is None or str(session.user_id) != principal.user_id:  # IDOR: 404, não 403
            raise NotFoundError()
        self._sessions.revoke(session, "revoked_by_user", self._clock())
        self._log(AuditEvent.SESSION_REVOKED, ctx, actor_id=uuid.UUID(principal.user_id), target_type="session", target_id=str(session.id))
        self._uow.commit()

    def logout_all(self, principal: Principal, ctx: RequestContext) -> None:
        count = self._sessions.revoke_all(uuid.UUID(principal.user_id), "logout_all", self._clock())
        self._log(AuditEvent.LOGOUT_ALL, ctx, actor_id=uuid.UUID(principal.user_id), details={"sessions": count})
        self._uow.commit()

    # ------------------------------------------------------------------ senhas
    def request_password_reset(self, email: str, ctx: RequestContext) -> None:
        """Resposta genérica sempre. Só envia e-mail se a conta existir, estiver ativa e dentro do limite."""
        now = self._clock()
        email_n = normalize_email_lenient(email)
        decision = self._limiter.consume("recovery_account", self._limiter.ident("reset", email_n))
        user = self._users.get_by_email(email_n)
        if user is None or user.status != "active" or not decision.allowed:
            self._log(AuditEvent.PASSWORD_RESET_REQUESTED, ctx, outcome="ignored")
            self._uow.commit()
            return
        self._email_tokens.invalidate_pending(user.id, "password_reset", now)
        raw = self._new_email_token(user.id, "password_reset", self._s.reset_token_ttl_s, now)
        self._log(AuditEvent.PASSWORD_RESET_REQUESTED, ctx, actor_id=user.id)
        self._uow.commit()
        self._safe_mail(self._mailer.send_password_reset, user.email, raw)

    def reset_password(self, raw_token: str, new_password: str, ctx: RequestContext) -> None:
        now = self._clock()
        record = self._email_tokens.find("password_reset", hash_opaque_token(raw_token), for_update=True)
        user = self._users.get(record.user_id) if record is not None else None
        if record is None or user is None or record.used_at is not None or record.expires_at <= now:
            self._log(AuditEvent.PASSWORD_RESET_FAILED, ctx, outcome="failure")
            self._uow.commit()
            raise BadRequest(INVALID_LINK, code="invalid_token")
        problems = check_password_policy(new_password, email=user.email, username=user.username)
        if problems:  # antes de consumir o token: o usuário pode tentar de novo com outra senha
            raise self._password_errors(problems)
        self._users.set_password_hash(user, self._hasher.hash(new_password))
        self._email_tokens.mark_used(record, now)
        self._email_tokens.invalidate_pending(user.id, "password_reset", now)
        self._sessions.revoke_all(user.id, "password_reset", now)
        self._log(AuditEvent.PASSWORD_RESET_COMPLETED, ctx, actor_id=user.id)
        self._uow.commit()
        self._safe_mail(self._mailer.send_password_changed, user.email)

    def change_password(self, principal: Principal, current_password: str, new_password: str, ctx: RequestContext) -> None:
        now = self._clock()
        user = self._users.get(uuid.UUID(principal.user_id))
        if user is None:
            raise AuthenticationError("Autenticação necessária.", code="unauthorized")
        if not self._hasher.verify(user.password_hash, current_password):
            self._log(AuditEvent.PASSWORD_CHANGE_FAILED, ctx, outcome="failure", actor_id=user.id)
            self._uow.commit()
            # 403 (e não 401) para o frontend não confundir com sessão expirada.
            raise PermissionDenied("A senha atual está incorreta.", code="invalid_current_password")
        problems = check_password_policy(new_password, email=user.email, username=user.username)
        if problems:
            raise self._password_errors(problems)
        self._users.set_password_hash(user, self._hasher.hash(new_password))
        self._sessions.revoke_all(user.id, "password_changed", now, except_session_id=uuid.UUID(principal.session_id))
        self._log(AuditEvent.PASSWORD_CHANGED, ctx, actor_id=user.id)
        self._uow.commit()
        self._safe_mail(self._mailer.send_password_changed, user.email)
