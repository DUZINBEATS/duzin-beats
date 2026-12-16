"""Composição das dependências (um conjunto por aplicação Flask). Importações pesadas ficam em `build_services`."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Callable

if TYPE_CHECKING:
    from app.config.settings import Settings


@dataclass
class Services:
    settings: "Settings"
    store: Any
    limiter: Any
    tokens: Any
    csrf: Any
    hasher: Any
    audit: Any
    uow: Any
    users: Any
    auth: Any
    storage: Any
    projects: Any
    generations: Any
    boxes: Any
    bench: Any
    library: Any
    exports: Any
    mail_transport: Any
    billing: Any = None
    account: Any = None
    references: Any = None
    assistant: Any = None
    runner: Any = None
    tasks: dict[str, Callable[..., None]] = field(default_factory=dict)
    redis: Any = None
    readiness: dict[str, Callable[[], bool]] = field(default_factory=dict)


def _database_ready() -> bool:
    from sqlalchemy import text

    from app.extensions.database import db

    try:
        db.session.execute(text("SELECT 1"))
        return True
    except Exception:  # noqa: BLE001
        return False


def get_services() -> Services:
    from flask import current_app

    return current_app.extensions["fabrica"]


def make_studio(*, settings: "Settings", repos: dict, storage: Any, audit: Any, uow: Any, clock: Callable[[], Any], gateway: Any = None, users: Any = None, provider: Any = None) -> dict:
    """Monta os serviços do estúdio (usado pela aplicação real e pelos testes com dublês)."""
    from app.services.studio import BenchService, BoxService, Deps, ExportService, GenerationService, LibraryService, ProjectService

    from app.billing.service import BillingService

    billing = BillingService(repos["billing"], settings, clock, audit, uow, gateway, users) if "billing" in repos else None
    d = Deps(projects=repos["projects"], generations=repos["generations"], boxes=repos["boxes"], library=repos["library"], storage=storage, audit=audit, uow=uow, clock=clock, settings=settings, billing=billing)
    boxes = BoxService(d)
    from app.services.reference import ReferenceService

    references = ReferenceService(d, repos["references"])
    d.references = references  # a geração por referência lê o perfil musical por aqui

    from app.services.assistant import AssistantService

    bench = BenchService(d, boxes)
    return {"billing": billing, "deps": d, "references": references, "assistant": AssistantService(d, repos["assistant"], provider, boxes, bench), "projects": ProjectService(d), "generations": GenerationService(d), "boxes": boxes, "bench": bench, "library": LibraryService(d), "exports": ExportService(d, boxes)}


def build_runner(settings: "Settings", tasks: dict, app: Any, redis_client: Any) -> Any:
    from app.services.jobs import InlineRunner, RqRunner, ThreadRunner

    if settings.jobs_mode == "inline":
        return InlineRunner(tasks)
    if settings.jobs_mode == "rq":
        return RqRunner(redis_client, timeout_s=max(900, settings.reference_job_timeout_s))
    return ThreadRunner(tasks, app)


def build_services(settings: "Settings", *, hasher: Any = None, app: Any = None) -> Services:
    from app.repositories.audit import AuditRepository
    from app.repositories.base import UnitOfWork
    from app.repositories.email_tokens import EmailTokenRepository
    from app.repositories.sessions import SessionRepository
    from app.repositories.studio import BoxRepository, GenerationRepository, LibraryRepository, ProjectRepository
    from app.repositories.users import UserRepository
    from app.security.audit import AuditLogger
    from app.security.csrf import CsrfProtector
    from app.security.passwords import Argon2PasswordHasher
    from app.security.rate_limit import FallbackStore, MemoryStore, RateLimiter, RedisStore
    from app.security.tokens import TokenService
    from app.services.auth_service import AuthService
    from app.services.login_throttle import LoginThrottle
    from app.services.mail_service import AccountMailer, AsyncMailer, ConsoleMailer, MemoryMailer, SmtpMailer
    from app.services.storage import LocalPrivateStorage
    from app.utils.time import utcnow

    redis_client = None
    if settings.redis_url:
        from app.extensions.redis_client import create_redis_client

        redis_client = create_redis_client(settings.redis_url)
        store: Any = FallbackStore(RedisStore(redis_client))
    else:
        store = MemoryStore()

    limiter = RateLimiter(store, settings.rate_rules, salt=settings.secret_key, prefix="fb:rl")
    tokens = TokenService(secret=settings.jwt_secret, issuer=settings.jwt_issuer, audience=settings.jwt_audience, algorithm=settings.jwt_algorithm, access_ttl_s=settings.access_ttl_s)
    csrf = CsrfProtector(settings.csrf_secret, settings.cors_origins)
    hasher = hasher or Argon2PasswordHasher(time_cost=settings.argon2_time_cost, memory_cost=settings.argon2_memory_cost, parallelism=settings.argon2_parallelism)
    uow = UnitOfWork()
    audit = AuditLogger(AuditRepository())
    users, sessions, email_tokens = UserRepository(), SessionRepository(), EmailTokenRepository()

    if settings.mail_backend == "smtp":
        transport: Any = AsyncMailer(SmtpMailer(host=settings.smtp_host, port=settings.smtp_port, user=settings.smtp_user, password=settings.smtp_password, sender=settings.mail_from, starttls=settings.smtp_starttls))
    elif settings.mail_backend == "memory":
        transport = MemoryMailer()
    else:
        transport = ConsoleMailer()
    mailer = AccountMailer(transport, settings.frontend_base_url, verify_ttl_h=settings.email_token_ttl_s // 3600, reset_ttl_min=settings.reset_token_ttl_s // 60)
    auth = AuthService(users=users, sessions=sessions, email_tokens=email_tokens, hasher=hasher, tokens=tokens, throttle=LoginThrottle(limiter), limiter=limiter, audit=audit, mailer=mailer, uow=uow, settings=settings)

    storage = LocalPrivateStorage(settings.upload_dir)
    from app.billing.gateway import MercadoPagoGateway
    from app.repositories.billing import BillingRepository
    from app.assistant.provider import build_provider
    from app.repositories.assistant import AssistantRepository
    from app.repositories.reference import ReferenceRepository

    gateway = MercadoPagoGateway(settings.mp_access_token, settings.mp_webhook_secret) if settings.payments_provider == "mercadopago" else None
    studio = make_studio(settings=settings, repos={"projects": ProjectRepository(), "generations": GenerationRepository(), "boxes": BoxRepository(), "library": LibraryRepository(), "billing": BillingRepository(), "references": ReferenceRepository(), "assistant": AssistantRepository()},
                         storage=storage, audit=audit, uow=uow, clock=utcnow, gateway=gateway, users=users, provider=build_provider(settings))
    from app.services.account import AccountService

    deps = studio.pop("deps")
    account = AccountService(users=users, sessions=sessions, hasher=hasher, projects=studio["projects"], boxes=studio["boxes"], library=studio["library"], billing=studio["billing"], deps=deps, assistant=studio["assistant"])
    tasks = {"generation": studio["generations"].run, "reference_analysis": studio["references"].run}
    runner = build_runner(settings, tasks, app, redis_client)
    studio["generations"].bind_runner(runner)
    studio["references"].bind_runner(runner)
    return Services(settings=settings, store=store, limiter=limiter, tokens=tokens, csrf=csrf, hasher=hasher, audit=audit, uow=uow, users=users, auth=auth, storage=storage, mail_transport=transport,
                    runner=runner, tasks=tasks, redis=redis_client, readiness={"database": _database_ready, "redis": store.ping}, account=account, **studio)
