"""CORS com lista explícita de origens. Nunca '*', nunca 'null'; sempre com Vary: Origin."""
from __future__ import annotations

from typing import TYPE_CHECKING, Iterable

if TYPE_CHECKING:
    from flask import Flask

ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
ALLOWED_HEADERS = "Authorization, Content-Type, X-CSRF-Token, X-Request-ID"
EXPOSED_HEADERS = "X-Request-ID, Retry-After"
PREFLIGHT_MAX_AGE = "600"


def init_cors(app: "Flask", allowed_origins: Iterable[str]) -> None:
    from flask import Response, request

    allowed = frozenset(o.strip().rstrip("/").lower() for o in allowed_origins if o.strip())
    if "*" in allowed:
        raise ValueError("CORS com '*' não é permitido.")

    def is_allowed(origin: str | None) -> bool:
        return bool(origin) and origin.rstrip("/").lower() in allowed  # type: ignore[union-attr]

    def apply(response, origin: str) -> None:  # noqa: ANN001
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Expose-Headers"] = EXPOSED_HEADERS

    @app.before_request
    def handle_preflight():  # noqa: ANN202
        if request.method != "OPTIONS" or "Access-Control-Request-Method" not in request.headers:
            return None
        origin = request.headers.get("Origin")
        if not is_allowed(origin):
            response = Response(status=403)
        else:
            response = Response(status=204)
            apply(response, origin)  # type: ignore[arg-type]
            response.headers["Access-Control-Allow-Methods"] = ALLOWED_METHODS
            response.headers["Access-Control-Allow-Headers"] = ALLOWED_HEADERS
            response.headers["Access-Control-Max-Age"] = PREFLIGHT_MAX_AGE
        response.headers.add("Vary", "Origin")
        return response

    @app.after_request
    def add_cors_headers(response):  # noqa: ANN001, ANN202
        origin = request.headers.get("Origin")
        response.headers.add("Vary", "Origin")
        if is_allowed(origin) and "Access-Control-Allow-Origin" not in response.headers:
            apply(response, origin)  # type: ignore[arg-type]
        return response
