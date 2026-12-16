"""Fábrica da aplicação: configuração, segurança, banco, rotas e erros, nessa ordem."""
from __future__ import annotations

from dataclasses import replace
from typing import TYPE_CHECKING, Any, Mapping

if TYPE_CHECKING:
    from flask import Flask


def build_app(
    config_name: str | None = None,
    overrides: Mapping[str, Any] | None = None,
    *,
    services: Any = None,
    init_database: bool = True,
) -> "Flask":
    """`services`/`init_database=False` permitem testar as rotas com dublês, sem banco."""
    from flask import Flask
    from werkzeug.middleware.proxy_fix import ProxyFix

    from app.cli import register_cli
    from app.config.settings import ConfigError, Settings, validate_production, validate_settings
    from app.error_handlers import register_error_handlers
    from app.routes import register_blueprints
    from app.security.cors import init_cors
    from app.security.guards import init_global_rate_limit, init_https_enforcement, init_origin_guard
    from app.security.headers import init_security_headers
    from app.services.container import build_services
    from app.utils.logging import configure_logging, init_request_logging

    settings = Settings.from_env(config_name)
    if overrides:
        settings = replace(settings, **overrides)
    problems = validate_production(settings) if settings.is_production else validate_settings(settings)
    if problems:
        raise ConfigError("Configuração inválida:\n - " + "\n - ".join(problems))

    configure_logging(settings.log_level)
    application = Flask(__name__)
    application.config.update(
        SECRET_KEY=settings.secret_key,
        DEBUG=settings.debug,
        TESTING=settings.is_testing,
        SQLALCHEMY_DATABASE_URI=settings.database_url,
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True},
        MAX_CONTENT_LENGTH=settings.max_request_bytes,
        SESSION_COOKIE_SECURE=settings.cookie_secure,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE=settings.cookie_samesite,
    )
    application.json.sort_keys = False  # type: ignore[attr-defined]

    if settings.trusted_proxy_count > 0:  # só confie em X-Forwarded-* se houver proxy NOSSO na frente
        n = settings.trusted_proxy_count
        application.wsgi_app = ProxyFix(application.wsgi_app, x_for=n, x_proto=n, x_host=n, x_prefix=0)  # type: ignore[method-assign]

    if init_database:
        from app import models as _models  # noqa: F401  (registra as tabelas para o Alembic)
        from app.extensions.database import db, migrate

        db.init_app(application)
        migrate.init_app(application, db)

    application.extensions["fabrica"] = services or build_services(settings, app=application)
    container = application.extensions["fabrica"]

    # A ordem importa: id da requisição -> HTTPS -> CORS/preflight -> Origin -> limite geral.
    init_request_logging(application)
    init_https_enforcement(application, settings.enforce_https)
    init_cors(application, settings.cors_origins)
    init_origin_guard(application, container.csrf)
    init_global_rate_limit(application, container.limiter)
    init_security_headers(application)
    register_error_handlers(application)
    register_blueprints(application)
    register_cli(application)
    return application
