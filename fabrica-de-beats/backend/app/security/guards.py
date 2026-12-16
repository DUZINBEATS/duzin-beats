"""Guardas globais de requisição: HTTPS obrigatório, Origin em métodos inseguros e limite geral da API."""
from __future__ import annotations

from typing import TYPE_CHECKING

from app.errors import BadRequest, PermissionDenied, RateLimited
from app.security.csrf import SAFE_METHODS, CsrfError

if TYPE_CHECKING:
    from flask import Flask

    from app.security.csrf import CsrfProtector
    from app.security.rate_limit import RateLimiter


def init_https_enforcement(app: "Flask", enabled: bool) -> None:
    from flask import request

    if not enabled:
        return

    @app.before_request
    def require_https():  # noqa: ANN202
        if not request.is_secure and not request.path.startswith("/health"):
            raise BadRequest("Esta API só aceita conexões HTTPS.", code="https_required")


def init_origin_guard(app: "Flask", csrf: "CsrfProtector") -> None:
    """Se um navegador enviar Origin em método inseguro, ele precisa estar na lista permitida.

    Clientes sem Origin (curl, apps) passam: eles não carregam cookies ambientes de outro site.
    """
    from flask import request

    @app.before_request
    def guard_origin():  # noqa: ANN202
        if request.method in SAFE_METHODS or not request.headers.get("Origin"):
            return None
        try:
            csrf.check_origin(
                origin=request.headers.get("Origin"),
                referer=request.headers.get("Referer"),
                own_origin=request.host_url,
                require=False,
            )
        except CsrfError as exc:
            raise PermissionDenied("Origem não permitida.", code="origin_not_allowed") from exc
        return None


def init_global_rate_limit(app: "Flask", limiter: "RateLimiter") -> None:
    from flask import request

    @app.before_request
    def limit_api():  # noqa: ANN202
        if request.method == "OPTIONS" or not request.path.startswith("/api/"):
            return None
        decision = limiter.consume("api", limiter.ident("ip", request.remote_addr or ""))
        if not decision.allowed:
            raise RateLimited(decision.retry_after_s)
        return None
