"""Configuração centralizada do Fábrica de Beats.

Tudo que varia por ambiente vem de variáveis de ambiente (arquivo .env em desenvolvimento).
Nada sensível fica no código. Em produção, segredos ausentes/fracos impedem a inicialização.
"""
from __future__ import annotations

import os
import re
import secrets
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Mapping

from app.security.rate_limit import RateRule

ENV_DEVELOPMENT = "development"
ENV_TESTING = "testing"
ENV_PRODUCTION = "production"
VALID_ENVS = frozenset({ENV_DEVELOPMENT, ENV_TESTING, ENV_PRODUCTION})
ALLOWED_JWT_ALGORITHMS = frozenset({"HS256"})
ALLOWED_SAMESITE = frozenset({"strict", "lax", "none"})

MIN_SECRET_LENGTH = 32
_WEAK_MARKERS = ("change-me", "changeme", "troque", "example", "exemplo", "your-secret", "password", "senha")
# backend/app/config/settings.py -> parents[3] é a raiz do repositório
DEFAULT_UPLOAD_DIR = Path(__file__).resolve().parents[3] / "storage" / "private"
DEFAULT_MODELS_DIR = Path(__file__).resolve().parents[3] / "storage" / "models"  # pesos de modelos (fora do Git)

# Valores iniciais de referência (configuráveis por RATE_LIMIT_<NOME>=LIMITE/SEGUNDOS).
DEFAULT_RATE_RULES: dict[str, RateRule] = {
    "login": RateRule(limit=5, window_s=900, progressive=True),  # por IP + conta (só falhas)
    "login_ip": RateRule(limit=30, window_s=900, progressive=True),  # por IP (só falhas)
    "login_account": RateRule(limit=20, window_s=900),  # por conta, qualquer IP (só falhas)
    "register": RateRule(limit=3, window_s=3600),
    "recovery": RateRule(limit=3, window_s=3600),  # por IP
    "recovery_account": RateRule(limit=3, window_s=3600),  # por e-mail
    "verify_resend": RateRule(limit=3, window_s=3600),
    "password_reset": RateRule(limit=10, window_s=3600),  # por IP (permite corrigir senha fraca)
    "password_change": RateRule(limit=5, window_s=900),  # por usuário
    "generations": RateRule(limit=20, window_s=3600),  # por usuário
    "box_ops": RateRule(limit=900, window_s=3600),
    "renders": RateRule(limit=240, window_s=3600),
    "exports": RateRule(limit=40, window_s=3600),
    "sample_imports": RateRule(limit=40, window_s=3600),
    "assistant": RateRule(limit=20, window_s=60),  # mensagens por minuto, por usuário
    "checkout": RateRule(limit=20, window_s=3600),  # por usuário
    "billing_webhook": RateRule(limit=600, window_s=60),  # por IP (o provedor reenvia notificações)
    "api": RateRule(limit=300, window_s=60),  # por IP
    "api_user": RateRule(limit=600, window_s=60),  # por conta autenticada
}


class ConfigError(RuntimeError):
    """Configuração inválida ou insegura (a aplicação não deve iniciar)."""


def _as_bool(value: str, default: bool) -> bool:
    if value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on", "sim"}


def _as_int(name: str, value: str, default: int) -> int:
    if value == "":
        return default
    try:
        return int(value)
    except ValueError as exc:
        raise ConfigError(f"{name} deve ser um número inteiro (recebido: {value!r}).") from exc


def _as_origins(value: str) -> tuple[str, ...]:
    return tuple(o.strip().rstrip("/").lower() for o in value.split(",") if o.strip())


_RULE_RE = re.compile(r"^(\d{1,6})/(\d{1,7})$")


def _rate_rules(environ: Mapping[str, str]) -> dict[str, RateRule]:
    rules = dict(DEFAULT_RATE_RULES)
    for name, base in DEFAULT_RATE_RULES.items():
        key = f"RATE_LIMIT_{name.upper()}"
        raw = (environ.get(key) or "").strip()
        if not raw:
            continue
        match = _RULE_RE.match(raw)
        if not match or int(match[1]) < 1 or int(match[2]) < 1:
            raise ConfigError(f"{key} inválido: use LIMITE/SEGUNDOS, por exemplo 5/900.")
        rules[name] = replace(base, limit=int(match[1]), window_s=int(match[2]))
    return rules


@dataclass(frozen=True)
class Settings:
    env: str = ENV_DEVELOPMENT
    debug: bool = False
    # segredos
    secret_key: str = ""
    jwt_secret: str = ""
    csrf_secret: str = ""
    # JWT / sessões
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "fabrica-de-beats"
    jwt_audience: str = "fabrica-de-beats-web"
    access_ttl_s: int = 900
    refresh_ttl_s: int = 7 * 24 * 3600
    session_max_age_s: int = 30 * 24 * 3600
    # infraestrutura
    database_url: str = ""
    redis_url: str | None = None
    # cookies / rede
    cookie_secure: bool = False
    cookie_samesite: str = "Strict"
    cookie_domain: str | None = None
    cors_origins: tuple[str, ...] = ()
    trusted_proxy_count: int = 0
    enforce_https: bool = False
    # senhas (Argon2id)
    argon2_time_cost: int = 3
    argon2_memory_cost: int = 65536
    argon2_parallelism: int = 2
    # limites
    rate_rules: Mapping[str, RateRule] = field(default_factory=lambda: dict(DEFAULT_RATE_RULES))
    # uploads
    max_upload_bytes: int = 5 * 1024 * 1024
    upload_dir: Path = DEFAULT_UPLOAD_DIR
    # estúdio
    max_projects: int = 50
    max_active_generations: int = 1
    max_boxes_per_project: int = 60
    max_samples: int = 200
    max_sample_total_bytes: int = 200 * 1024 * 1024
    generation_max_attempts: int = 2
    stale_job_seconds: int = 600
    jobs_mode: str = "thread"  # thread | inline | rq
    ffmpeg_path: str = "ffmpeg"
    # motor de referência (análise da música inteira + Type Beat por referência)
    # auto (padrão) | spleeter | demucs | dsp. auto = Spleeter 4 stems (MIT) se os pesos estiverem em MODELS_DIR
    # (flask --app run prepare-models), senão o método leve sem voz (com aviso no resultado). O Demucs só entra por
    # decisão explícita: a licença dos PESOS dele não é clara para uso comercial (docs/REFERENCE_ENGINE.md).
    separation_backend: str = "auto"
    models_dir: Path = DEFAULT_MODELS_DIR
    demucs_model: str = "htdemucs"
    demucs_device: str = "auto"  # auto | cpu | cuda
    transcription_backend: str = "auto"  # auto | basic_pitch | pyin
    analysis_threads: int = 2
    reference_job_timeout_s: int = 1800
    stale_reference_seconds: int = 2400
    plans_enforced: bool = True  # limites de plano (em produção SEMPRE verdadeiro)
    payments_provider: str = "none"  # none | mercadopago
    mp_access_token: str = ""
    mp_webhook_secret: str = ""
    billing_grace_days: int = 3
    owner_email: str = ""  # ÚNICO e-mail com acesso de administrador e Premium ilimitado (modo proprietário)
    ai_provider: str = "none"  # none | anthropic | openai (compatível com a API de chat da OpenAI)
    ai_api_key: str = ""
    ai_model: str = ""
    ai_base_url: str = ""
    ai_timeout_s: int = 40
    ai_max_output_tokens: int = 1200
    ai_history_messages: int = 16
    api_public_url: str = ""  # URL pública da API (o provedor chama /api/v1/billing/webhooks/mercadopago)
    render_sample_rate: int = 44100
    # e-mail
    mail_backend: str = "console"
    mail_from: str = "Fábrica de Beats <nao-responda@fabricadebeats.local>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_starttls: bool = True
    frontend_base_url: str = "http://localhost:5173"
    # cadastro
    require_email_verification: bool = True
    email_token_ttl_s: int = 24 * 3600
    reset_token_ttl_s: int = 30 * 60
    terms_version: str = "2026-01"
    # observabilidade
    log_level: str = "INFO"
    audit_retention_days: int = 180

    # -- derivados ---------------------------------------------------------------------
    @property
    def is_production(self) -> bool:
        return self.env == ENV_PRODUCTION

    @property
    def is_testing(self) -> bool:
        return self.env == ENV_TESTING

    @property
    def refresh_cookie_name(self) -> str:
        return "__Secure-fb_rt" if self.cookie_secure else "fb_rt"

    @property
    def csrf_cookie_name(self) -> str:
        return "__Secure-fb_csrf" if self.cookie_secure else "fb_csrf"

    @property
    def refresh_cookie_path(self) -> str:
        return "/api/v1/auth"

    @property
    def max_request_bytes(self) -> int:
        return self.max_upload_bytes + 512 * 1024  # sobra para o envelope multipart

    # -- construção --------------------------------------------------------------------
    @classmethod
    def from_env(cls, env_name: str | None = None, environ: Mapping[str, str] | None = None) -> "Settings":
        e: Mapping[str, str] = os.environ if environ is None else environ
        name = (env_name or e.get("APP_ENV") or ENV_DEVELOPMENT).strip().lower()
        if name not in VALID_ENVS:
            raise ConfigError(f"APP_ENV inválido: {name!r}. Use development, testing ou production.")
        prod, testing = name == ENV_PRODUCTION, name == ENV_TESTING

        def get(key: str, default: str = "") -> str:
            value = (e.get(key) or "").strip()
            return value if value else default

        def secret(key: str) -> str:
            value = get(key)
            if value:
                return value
            if prod:
                return ""  # validate_production acusa a ausência
            if testing:
                return f"testing-{key.lower()}-" + "0123456789abcdef" * 3
            return secrets.token_urlsafe(48)  # desenvolvimento: efêmero (sessões caem ao reiniciar)

        db_default = (
            "sqlite+pysqlite:///:memory:"
            if testing
            else ("" if prod else "postgresql+psycopg://fabrica:fabrica_dev@localhost:5432/fabrica")
        )
        origins_default = "" if prod else "http://localhost:5173,http://127.0.0.1:5173"

        return cls(
            env=name,
            debug=_as_bool(get("DEBUG"), name == ENV_DEVELOPMENT),
            secret_key=secret("SECRET_KEY"),
            jwt_secret=secret("JWT_SECRET_KEY"),
            csrf_secret=secret("CSRF_SECRET"),
            jwt_algorithm=get("JWT_ALGORITHM", "HS256"),
            jwt_issuer=get("JWT_ISSUER", "fabrica-de-beats"),
            jwt_audience=get("JWT_AUDIENCE", "fabrica-de-beats-web"),
            access_ttl_s=_as_int("ACCESS_TOKEN_TTL_SECONDS", get("ACCESS_TOKEN_TTL_SECONDS"), 900),
            refresh_ttl_s=_as_int("REFRESH_TOKEN_TTL_SECONDS", get("REFRESH_TOKEN_TTL_SECONDS"), 7 * 24 * 3600),
            session_max_age_s=_as_int("SESSION_MAX_AGE_SECONDS", get("SESSION_MAX_AGE_SECONDS"), 30 * 24 * 3600),
            database_url=get("DATABASE_URL", db_default),
            redis_url=get("REDIS_URL") or None,
            cookie_secure=_as_bool(get("COOKIE_SECURE"), prod),
            cookie_samesite=get("COOKIE_SAMESITE", "Strict").capitalize(),
            cookie_domain=get("COOKIE_DOMAIN") or None,
            cors_origins=_as_origins(get("CORS_ORIGINS", origins_default)),
            trusted_proxy_count=_as_int("TRUSTED_PROXY_COUNT", get("TRUSTED_PROXY_COUNT"), 0),
            enforce_https=_as_bool(get("ENFORCE_HTTPS"), prod),
            argon2_time_cost=_as_int("ARGON2_TIME_COST", get("ARGON2_TIME_COST"), 3),
            argon2_memory_cost=_as_int("ARGON2_MEMORY_COST", get("ARGON2_MEMORY_COST"), 65536),
            argon2_parallelism=_as_int("ARGON2_PARALLELISM", get("ARGON2_PARALLELISM"), 2),
            rate_rules=_rate_rules(e),
            max_upload_bytes=_as_int("MAX_UPLOAD_BYTES", get("MAX_UPLOAD_BYTES"), 5 * 1024 * 1024),
            upload_dir=Path(get("UPLOAD_DIR")) if get("UPLOAD_DIR") else DEFAULT_UPLOAD_DIR,
            max_projects=_as_int("MAX_PROJECTS", get("MAX_PROJECTS"), 50),
            max_active_generations=_as_int("MAX_ACTIVE_GENERATIONS", get("MAX_ACTIVE_GENERATIONS"), 1),
            max_boxes_per_project=_as_int("MAX_BOXES_PER_PROJECT", get("MAX_BOXES_PER_PROJECT"), 60),
            max_samples=_as_int("MAX_SAMPLES", get("MAX_SAMPLES"), 200),
            max_sample_total_bytes=_as_int("MAX_SAMPLE_TOTAL_BYTES", get("MAX_SAMPLE_TOTAL_BYTES"), 200 * 1024 * 1024),
            generation_max_attempts=_as_int("GENERATION_MAX_ATTEMPTS", get("GENERATION_MAX_ATTEMPTS"), 2),
            stale_job_seconds=_as_int("STALE_JOB_SECONDS", get("STALE_JOB_SECONDS"), 600),
            jobs_mode=get("JOBS_MODE", "inline" if testing else "thread").lower(),
            ffmpeg_path=get("FFMPEG_PATH", "ffmpeg"),
            separation_backend=get("SEPARATION_BACKEND", "dsp" if testing else "auto").lower(),  # testes não dependem dos 157 MB de pesos
            models_dir=Path(get("MODELS_DIR")) if get("MODELS_DIR") else DEFAULT_MODELS_DIR,
            demucs_model=get("DEMUCS_MODEL", "htdemucs"),
            demucs_device=get("DEMUCS_DEVICE", "auto").lower(),
            transcription_backend=get("TRANSCRIPTION_BACKEND", "auto").lower(),
            analysis_threads=_as_int("ANALYSIS_THREADS", get("ANALYSIS_THREADS"), 2),
            reference_job_timeout_s=_as_int("REFERENCE_JOB_TIMEOUT", get("REFERENCE_JOB_TIMEOUT"), 1800),
            stale_reference_seconds=_as_int("STALE_REFERENCE_SECONDS", get("STALE_REFERENCE_SECONDS"), 2400),
            plans_enforced=_as_bool(get("PLANS_ENFORCED"), not testing),
            payments_provider=get("PAYMENTS_PROVIDER", "none").lower(),
            mp_access_token=get("MP_ACCESS_TOKEN"),
            mp_webhook_secret=get("MP_WEBHOOK_SECRET"),
            billing_grace_days=_as_int("BILLING_GRACE_DAYS", get("BILLING_GRACE_DAYS"), 3),
            api_public_url=get("API_PUBLIC_URL").rstrip("/"),
            owner_email=get("OWNER_EMAIL").strip().lower(),
            ai_provider=get("AI_PROVIDER", "none").lower(),
            ai_api_key=get("AI_API_KEY"),
            ai_model=get("AI_MODEL"),
            ai_base_url=get("AI_BASE_URL").rstrip("/"),
            ai_timeout_s=_as_int("AI_TIMEOUT_S", get("AI_TIMEOUT_S"), 40),
            ai_max_output_tokens=_as_int("AI_MAX_OUTPUT_TOKENS", get("AI_MAX_OUTPUT_TOKENS"), 1200),
            ai_history_messages=_as_int("AI_HISTORY_MESSAGES", get("AI_HISTORY_MESSAGES"), 16),
            render_sample_rate=_as_int("RENDER_SAMPLE_RATE", get("RENDER_SAMPLE_RATE"), 44100),
            mail_backend=get("MAIL_BACKEND", "memory" if testing else ("smtp" if prod else "console")),
            mail_from=get("MAIL_FROM", "Fábrica de Beats <nao-responda@fabricadebeats.local>"),
            smtp_host=get("SMTP_HOST"),
            smtp_port=_as_int("SMTP_PORT", get("SMTP_PORT"), 587),
            smtp_user=get("SMTP_USER"),
            smtp_password=get("SMTP_PASSWORD"),
            smtp_starttls=_as_bool(get("SMTP_STARTTLS"), True),
            frontend_base_url=get("FRONTEND_BASE_URL", "http://localhost:5173").rstrip("/"),
            require_email_verification=_as_bool(get("REQUIRE_EMAIL_VERIFICATION"), True),
            terms_version=get("TERMS_VERSION", "2026-01"),
            log_level=get("LOG_LEVEL", "WARNING" if testing else "INFO").upper(),
            audit_retention_days=_as_int("AUDIT_RETENTION_DAYS", get("AUDIT_RETENTION_DAYS"), 180),
        )


def _secret_problems(label: str, value: str) -> list[str]:
    if not value:
        return [f"{label} não definido."]
    problems: list[str] = []
    lowered = value.lower()
    if len(value) < MIN_SECRET_LENGTH:
        problems.append(f"{label} muito curto (mínimo {MIN_SECRET_LENGTH} caracteres).")
    if any(marker in lowered for marker in _WEAK_MARKERS):
        problems.append(f"{label} parece um valor de exemplo; gere um segredo aleatório.")
    if len(set(value)) < 12:
        problems.append(f"{label} tem pouca variação de caracteres; gere um segredo aleatório.")
    return problems


def validate_settings(s: Settings) -> list[str]:
    """Verificações válidas para qualquer ambiente."""
    problems: list[str] = []
    if s.jwt_algorithm not in ALLOWED_JWT_ALGORITHMS:
        problems.append(f"JWT_ALGORITHM deve ser um de {sorted(ALLOWED_JWT_ALGORITHMS)}.")
    if s.cookie_samesite.lower() not in ALLOWED_SAMESITE:
        problems.append("COOKIE_SAMESITE deve ser Strict, Lax ou None.")
    if s.cookie_samesite.lower() == "none" and not s.cookie_secure:
        problems.append("COOKIE_SAMESITE=None exige COOKIE_SECURE=true.")
    if s.access_ttl_s < 60 or s.access_ttl_s > 3600:
        problems.append("ACCESS_TOKEN_TTL_SECONDS deve ficar entre 60 e 3600.")
    if s.refresh_ttl_s < s.access_ttl_s or s.session_max_age_s < s.refresh_ttl_s:
        problems.append("Prazos incoerentes: access <= refresh <= sessão máxima.")
    if s.mail_backend not in {"console", "memory", "smtp"}:
        problems.append("MAIL_BACKEND deve ser console, memory ou smtp.")
    if s.mail_backend == "smtp" and not s.smtp_host:
        problems.append("MAIL_BACKEND=smtp exige SMTP_HOST.")
    if s.max_upload_bytes < 1024:
        problems.append("MAX_UPLOAD_BYTES muito pequeno.")
    if s.payments_provider not in ({"none", "mercadopago"} | ({"fake"} if s.env == "testing" else set())):
        problems.append("PAYMENTS_PROVIDER deve ser none ou mercadopago.")
    if s.payments_provider == "mercadopago" and not (s.mp_access_token and s.mp_webhook_secret and s.api_public_url):
        problems.append("Mercado Pago exige MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET e API_PUBLIC_URL.")
    from app.security.owner import valid_owner_email

    if not valid_owner_email(s.owner_email):
        problems.append("OWNER_EMAIL não é um e-mail válido.")
    if s.ai_provider not in ({"none", "anthropic", "openai"} | ({"fake"} if s.env == "testing" else set())):
        problems.append("AI_PROVIDER deve ser none, anthropic ou openai.")
    if s.ai_provider in ("anthropic", "openai") and not (s.ai_api_key and s.ai_model):
        problems.append("O assistente exige AI_API_KEY e AI_MODEL.")
    if s.ai_provider == "openai" and s.ai_base_url and not s.ai_base_url.startswith(("https://", "http://localhost", "http://127.0.0.1")):
        problems.append("AI_BASE_URL precisa usar https (http só para localhost).")
    if s.separation_backend not in {"auto", "spleeter", "demucs", "dsp"}:
        problems.append("SEPARATION_BACKEND deve ser auto, spleeter, demucs ou dsp.")
    if s.transcription_backend not in {"auto", "basic_pitch", "pyin"}:
        problems.append("TRANSCRIPTION_BACKEND deve ser auto, basic_pitch ou pyin.")
    if s.demucs_device not in {"auto", "cpu", "cuda"}:
        problems.append("DEMUCS_DEVICE deve ser auto, cpu ou cuda.")
    if s.jobs_mode not in {"thread", "inline", "rq"}:
        problems.append("JOBS_MODE deve ser thread, inline ou rq.")
    if s.render_sample_rate not in (44100, 48000):
        problems.append("RENDER_SAMPLE_RATE deve ser 44100 ou 48000.")
    return problems


def validate_production(s: Settings) -> list[str]:
    """Falhas que IMPEDEM a inicialização em produção."""
    problems = validate_settings(s)
    for label, value in (("SECRET_KEY", s.secret_key), ("JWT_SECRET_KEY", s.jwt_secret), ("CSRF_SECRET", s.csrf_secret)):
        problems.extend(_secret_problems(label, value))
    if len({s.secret_key, s.jwt_secret, s.csrf_secret}) < 3:
        problems.append("SECRET_KEY, JWT_SECRET_KEY e CSRF_SECRET devem ser diferentes entre si.")
    if not s.database_url or s.database_url.startswith("sqlite"):
        problems.append("DATABASE_URL deve apontar para o PostgreSQL (SQLite não é permitido em produção).")
    if not s.redis_url:
        problems.append("REDIS_URL é obrigatório em produção (limites de requisição compartilhados).")
    if s.debug:
        problems.append("DEBUG deve ser false em produção.")
    if not s.cookie_secure:
        problems.append("COOKIE_SECURE deve ser true em produção.")
    if not s.enforce_https:
        problems.append("ENFORCE_HTTPS deve ser true em produção.")
    if not s.plans_enforced:
        problems.append("PLANS_ENFORCED não pode ser desligado em produção.")
    if s.payments_provider == "mercadopago" and (s.mp_access_token.startswith("TEST-") or not s.api_public_url.startswith("https://")):
        problems.append("Em produção o Mercado Pago exige credencial real (não TEST-) e API_PUBLIC_URL com https.")
    if s.jobs_mode == "inline":
        problems.append("JOBS_MODE=inline bloqueia as requisições; use thread (1 servidor) ou rq (produção).")
    if s.jobs_mode == "rq" and not s.redis_url:
        problems.append("JOBS_MODE=rq exige REDIS_URL.")
    if not s.cors_origins:
        problems.append("CORS_ORIGINS vazio: informe as origens https do frontend.")
    for origin in s.cors_origins:
        if origin == "*" or not origin.startswith("https://"):
            problems.append(f"CORS_ORIGINS contém origem insegura: {origin!r} (use https e nunca '*').")
    if not s.frontend_base_url.startswith("https://"):
        problems.append("FRONTEND_BASE_URL deve usar https em produção.")
    if s.mail_backend != "smtp":
        problems.append("MAIL_BACKEND deve ser smtp em produção (console/memory vazam links de acesso).")
    if s.argon2_time_cost < 2 or s.argon2_memory_cost < 19456 or s.argon2_parallelism < 1:
        problems.append("Parâmetros do Argon2id abaixo do mínimo recomendado (t>=2, m>=19456 KiB, p>=1).")
    if s.trusted_proxy_count < 0:
        problems.append("TRUSTED_PROXY_COUNT não pode ser negativo.")
    return problems
