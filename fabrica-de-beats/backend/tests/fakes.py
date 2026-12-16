"""Dublês em memória dos repositórios (só para testes unitários da camada de serviços).

Eles reproduzem o contrato dos repositórios reais; a camada SQLAlchemy real é coberta pelos
testes de integração (tests/integration), que exigem as dependências instaladas.
"""
from __future__ import annotations

import re
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app.config.settings import Settings
from app.repositories.errors import DuplicateError
from app.security.audit import AuditLogger
from app.security.rate_limit import MemoryStore, RateLimiter
from app.security.tokens import TokenService
from app.services.auth_service import AuthService
from app.services.context import RequestContext
from app.services.login_throttle import LoginThrottle
from app.services.mail_service import AccountMailer, MemoryMailer


class FakeClock:
    """Relógio controlável: serve ao serviço (datetime) e ao armazenamento de limites (segundos)."""

    def __init__(self) -> None:
        self.now = datetime(2026, 1, 15, 12, 0, 0, tzinfo=timezone.utc)
        self.mono = 1000.0

    def __call__(self) -> datetime:
        return self.now

    def monotonic(self) -> float:
        return self.mono

    def advance(self, seconds: float) -> None:
        self.now += timedelta(seconds=seconds)
        self.mono += seconds


class FakeUow:
    def __init__(self) -> None:
        self.commits = 0
        self.rollbacks = 0

    def commit(self) -> None:
        self.commits += 1

    def rollback(self) -> None:
        self.rollbacks += 1


class FakeAuditSink:
    def __init__(self) -> None:
        self.entries = []

    def add(self, entry) -> None:  # noqa: ANN001
        self.entries.append(entry)

    def events(self) -> list[str]:
        return [e.event for e in self.entries]

    def list_recent(self, limit, prefix=None):  # noqa: ANN001, ANN201
        rows = [e for e in reversed(self.entries) if not prefix or e.event.startswith(prefix)]
        return rows[:limit]


class FakeHasher:
    """NÃO é criptografia: só permite testar a lógica do serviço sem a biblioteca Argon2."""

    def __init__(self) -> None:
        self.dummy_calls = 0
        self.rehash_needed = False
        self.hash_calls = 0

    def hash(self, password: str) -> str:
        self.hash_calls += 1
        return "fake$" + password[::-1]

    def verify(self, hashed: str, password: str) -> bool:
        return hashed == "fake$" + password[::-1]

    def needs_rehash(self, hashed: str) -> bool:
        return self.rehash_needed

    def verify_dummy(self, password: str) -> None:
        self.dummy_calls += 1


class FakeUsers:
    def __init__(self) -> None:
        self.by_id: dict[str, SimpleNamespace] = {}

    def get(self, user_id):  # noqa: ANN001, ANN201
        return self.by_id.get(str(user_id))

    def get_by_email(self, email: str):  # noqa: ANN201
        return next((u for u in self.by_id.values() if u.email == email), None)

    def get_by_username(self, username: str):  # noqa: ANN201
        return next((u for u in self.by_id.values() if u.username == username), None)

    def create(self, *, username, email, password_hash, display_name, terms_version, now):  # noqa: ANN001, ANN201
        if self.get_by_username(username):
            raise DuplicateError("username")
        if self.get_by_email(email):
            raise DuplicateError("email")
        user = SimpleNamespace(
            id=uuid.uuid4(), username=username, email=email, password_hash=password_hash,
            display_name=display_name, role="user", status="active", email_verified_at=None,
            terms_version=terms_version, terms_accepted_at=now, last_login_at=None,
        )
        self.by_id[str(user.id)] = user
        return user

    def set_password_hash(self, user, password_hash) -> None:  # noqa: ANN001
        user.password_hash = password_hash

    def mark_email_verified(self, user, at) -> None:  # noqa: ANN001
        user.email_verified_at = at

    def touch_login(self, user, at) -> None:  # noqa: ANN001
        user.last_login_at = at

    def search(self, query, limit, offset=0):  # noqa: ANN001, ANN201
        rows = [u for u in self.by_id.values() if not query or query.lower() in u.email.lower() or query.lower() in u.username.lower()]
        return rows[offset:offset + limit]

    def count(self) -> int:
        return len(self.by_id)

    def set_status(self, user, status) -> None:  # noqa: ANN001
        user.status = status

    def delete(self, user) -> None:  # noqa: ANN001
        self.by_id.pop(str(user.id), None)


class FakeSessions:
    def __init__(self) -> None:
        self.sessions: dict[str, SimpleNamespace] = {}
        self.tokens: dict[str, SimpleNamespace] = {}

    def create(self, *, user_id, user_agent, ip_masked, now, absolute_expires_at):  # noqa: ANN001, ANN201
        s = SimpleNamespace(
            id=uuid.uuid4(), user_id=user_id, user_agent=user_agent, ip_masked=ip_masked,
            created_at=now, last_used_at=now, absolute_expires_at=absolute_expires_at,
            revoked_at=None, revoked_reason=None,
        )
        self.sessions[str(s.id)] = s
        return s

    def add_refresh_token(self, *, session_id, token_hash, expires_at, now):  # noqa: ANN001, ANN201
        t = SimpleNamespace(id=uuid.uuid4(), session_id=session_id, token_hash=token_hash, expires_at=expires_at, used_at=None, created_at=now)
        self.tokens[token_hash] = t
        return t

    def find_refresh_token(self, token_hash, *, for_update=False):  # noqa: ANN001, ANN201
        return self.tokens.get(token_hash)

    def mark_used(self, token, now) -> None:  # noqa: ANN001
        token.used_at = now

    def get(self, session_id):  # noqa: ANN001, ANN201
        return self.sessions.get(str(session_id))

    def list_active(self, user_id, now):  # noqa: ANN001, ANN201
        return [s for s in self.sessions.values() if str(s.user_id) == str(user_id) and s.revoked_at is None and s.absolute_expires_at > now]

    def revoke(self, session, reason, now) -> None:  # noqa: ANN001
        if session.revoked_at is None:
            session.revoked_at, session.revoked_reason = now, reason

    def revoke_all(self, user_id, reason, now, except_session_id=None) -> int:  # noqa: ANN001
        count = 0
        for s in self.sessions.values():
            if str(s.user_id) == str(user_id) and s.revoked_at is None and (except_session_id is None or str(s.id) != str(except_session_id)):
                s.revoked_at, s.revoked_reason = now, reason
                count += 1
        return count

    def touch(self, session, now) -> None:  # noqa: ANN001
        session.last_used_at = now


class FakeEmailTokens:
    def __init__(self) -> None:
        self.tokens: list[SimpleNamespace] = []

    def create(self, *, user_id, purpose, token_hash, expires_at, now):  # noqa: ANN001, ANN201
        t = SimpleNamespace(id=uuid.uuid4(), user_id=user_id, purpose=purpose, token_hash=token_hash, expires_at=expires_at, used_at=None, created_at=now)
        self.tokens.append(t)
        return t

    def find(self, purpose, token_hash, *, for_update=False):  # noqa: ANN001, ANN201
        return next((t for t in self.tokens if t.purpose == purpose and t.token_hash == token_hash), None)

    def mark_used(self, token, now) -> None:  # noqa: ANN001
        token.used_at = now

    def invalidate_pending(self, user_id, purpose, now) -> None:  # noqa: ANN001
        for t in self.tokens:
            if str(t.user_id) == str(user_id) and t.purpose == purpose and t.used_at is None:
                t.used_at = now


def ctx(ip: str = "203.0.113.10") -> RequestContext:
    return RequestContext(ip=ip, user_agent="pytest-agent", request_id="req-test-0001")


def build_auth(**overrides):  # noqa: ANN003, ANN201
    """Monta um AuthService completo com dublês em memória. Retorna um SimpleNamespace de peças."""
    from dataclasses import replace

    settings = replace(Settings.from_env("testing", {}), **overrides)
    clock = FakeClock()
    store = MemoryStore(clock=clock.monotonic)
    limiter = RateLimiter(store, settings.rate_rules, salt=settings.secret_key)
    users, sessions, email_tokens = FakeUsers(), FakeSessions(), FakeEmailTokens()
    hasher, uow, sink, transport = FakeHasher(), FakeUow(), FakeAuditSink(), MemoryMailer()
    audit = AuditLogger(sink)
    tokens = TokenService(secret=settings.jwt_secret, issuer=settings.jwt_issuer, audience=settings.jwt_audience, access_ttl_s=settings.access_ttl_s)
    service = AuthService(
        users=users, sessions=sessions, email_tokens=email_tokens, hasher=hasher, tokens=tokens,
        throttle=LoginThrottle(limiter), limiter=limiter, audit=audit,
        mailer=AccountMailer(transport, settings.frontend_base_url), uow=uow, settings=settings, clock=clock,
    )
    return SimpleNamespace(
        service=service, settings=settings, clock=clock, users=users, sessions=sessions,
        email_tokens=email_tokens, hasher=hasher, uow=uow, sink=sink, mail=transport, tokens=tokens, limiter=limiter,
        audit=audit, store=store,
    )


_TOKEN_RE = re.compile(r"#token=([A-Za-z0-9_\-]+)")


def token_from_mail(mail) -> str:  # noqa: ANN001
    """Extrai o token do link (fragmento) do último e-mail enviado."""
    match = _TOKEN_RE.search(mail.outbox[-1].body)
    assert match, "e-mail sem link com token"
    return match.group(1)


def register_and_verify(env, username="ana", email="ana@exemplo.com", password="Senha-Muito-Forte-91"):  # noqa: ANN001, ANN201
    env.service.register(username=username, email=email, password=password, display_name=None, ctx=ctx())
    env.service.verify_email(token_from_mail(env.mail), ctx())
    return env.users.get_by_email(email)


class LateRunner:
    """Permite criar o runner DEPOIS do app (o ThreadRunner precisa do app Flask)."""

    def __init__(self) -> None:
        self.inner = None

    def submit(self, task, *args):  # noqa: ANN001, ANN002, ANN201
        self.inner.submit(task, *args)


def build_fake_app(tmp_root, **overrides):  # noqa: ANN001, ANN003, ANN201
    """App Flask COMPLETO (hooks de segurança + rotas reais + serviços reais + motor musical real) com repositórios em memória."""
    from pathlib import Path

    from app.factory import build_app
    from app.security.csrf import CsrfProtector
    from app.services.container import Services, make_studio
    from app.services.jobs import InlineRunner, ThreadRunner
    from app.services.storage import LocalPrivateStorage
    from tests.fakes_assistant import FakeAssistantRepo, ScriptedProvider
    from tests.fakes_billing import FakeBilling, FakeGateway, FakeReferences
    from tests.fakes_studio import FakeBoxes, FakeGenerations, FakeLibrary, FakeProjects

    env = build_auth(**overrides)
    s = env.settings
    boxes, projects = FakeBoxes(), FakeProjects()
    projects.boxes = boxes  # type: ignore[attr-defined]
    billing_repo, gateway, ai = FakeBilling(), FakeGateway(), ScriptedProvider()
    repos = {"projects": projects, "generations": FakeGenerations(), "boxes": boxes, "library": FakeLibrary(boxes), "billing": billing_repo, "references": FakeReferences(), "assistant": FakeAssistantRepo()}
    projects.references = repos["references"]
    storage = LocalPrivateStorage(Path(tmp_root) / "private")
    studio = make_studio(settings=s, repos=repos, storage=storage, audit=env.audit, uow=env.uow, clock=env.clock, gateway=gateway if s.payments_provider != "none" else None, users=env.users, provider=ai if s.ai_provider == "fake" else None)
    from app.services.account import AccountService

    deps = studio.pop("deps")
    account = AccountService(users=env.users, sessions=env.sessions, hasher=env.hasher, projects=studio["projects"], boxes=studio["boxes"], library=studio["library"], billing=studio["billing"], deps=deps, assistant=studio["assistant"])
    tasks = {"generation": studio["generations"].run, "reference_analysis": studio["references"].run}
    runner = LateRunner()
    studio["generations"].bind_runner(runner)
    studio["references"].bind_runner(runner)
    services = Services(settings=s, store=env.store, limiter=env.limiter, tokens=env.tokens, csrf=CsrfProtector(s.csrf_secret, s.cors_origins), hasher=env.hasher, audit=env.audit, uow=env.uow,
                        users=env.users, auth=env.service, storage=storage, mail_transport=env.mail, runner=runner, tasks=tasks, readiness={"database": lambda: True, "redis": lambda: True}, account=account, **studio)
    app = build_app("testing", overrides, services=services, init_database=False)
    runner.inner = ThreadRunner(tasks, app) if s.jobs_mode == "thread" else InlineRunner(tasks)
    app.env_ = env  # type: ignore[attr-defined]
    app.billing_repo, app.gateway, app.ai = billing_repo, gateway, ai  # type: ignore[attr-defined]
    return app
