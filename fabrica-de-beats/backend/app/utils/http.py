"""Auxiliares HTTP: contexto da requisição, leitura de JSON validado e cookies de autenticação."""
from __future__ import annotations

from typing import TYPE_CHECKING, Any, Mapping

from flask import Response, g, request

from app.errors import BadRequest, PayloadTooLarge, UnsupportedMediaType
from app.schemas.base import Field, parse_payload
from app.services.context import RequestContext

if TYPE_CHECKING:
    from app.config.settings import Settings

MAX_JSON_BYTES = 64 * 1024


def client_ip() -> str:
    return request.remote_addr or ""


def request_context() -> RequestContext:
    return RequestContext(
        ip=client_ip(),
        user_agent=(request.headers.get("User-Agent") or "")[:255],
        request_id=getattr(g, "request_id", None),
    )


def json_body(fields: "Mapping[str, Field]") -> dict[str, Any]:
    """Lê e valida o corpo JSON. Aceita só application/json, objeto, tamanho limitado e campos conhecidos."""
    if request.mimetype != "application/json":
        raise UnsupportedMediaType("Envie o corpo como application/json.")
    if (request.content_length or 0) > MAX_JSON_BYTES:
        raise PayloadTooLarge()
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise BadRequest("Corpo JSON inválido.", code="invalid_json")
    return parse_payload(data, fields)


def json_object() -> dict[str, Any]:
    """Corpo JSON (objeto) para rotas cujo conteúdo é validado pelo serviço (ex.: parâmetros do motor)."""
    if request.mimetype != "application/json":
        raise UnsupportedMediaType("Envie o corpo como application/json.")
    if (request.content_length or 0) > 512 * 1024:
        raise PayloadTooLarge()
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise BadRequest("Corpo JSON inválido.", code="invalid_json")
    return data


def set_refresh_cookie(response: Response, settings: "Settings", token: str, max_age: int) -> None:
    response.set_cookie(
        settings.refresh_cookie_name,
        token,
        max_age=max_age,
        httponly=True,  # JavaScript nunca lê o refresh token
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path=settings.refresh_cookie_path,  # só é enviado às rotas /api/v1/auth
        domain=settings.cookie_domain,
    )


def set_csrf_cookie(response: Response, settings: "Settings", token: str) -> None:
    response.set_cookie(
        settings.csrf_cookie_name,
        token,
        max_age=settings.session_max_age_s,
        httponly=False,  # o frontend precisa ler para devolver no cabeçalho X-CSRF-Token
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
        domain=settings.cookie_domain,
    )


def clear_auth_cookies(response: Response, settings: "Settings") -> None:
    response.delete_cookie(
        settings.refresh_cookie_name,
        path=settings.refresh_cookie_path,
        domain=settings.cookie_domain,
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        settings.csrf_cookie_name,
        path="/",
        domain=settings.cookie_domain,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )
