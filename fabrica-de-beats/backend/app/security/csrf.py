"""Proteção CSRF para operações autenticadas por COOKIE (refresh/logout).

Defesa em camadas:
1. Cookie SameSite (configurado em settings).
2. Verificação de Origin/Referer contra a lista de origens permitidas.
3. "Double submit" ASSINADO: o valor do cookie precisa ser igual ao do cabeçalho X-CSRF-Token
   e ter assinatura HMAC válida (impede "cookie tossing" por subdomínios).

Rotas autenticadas por Authorization: Bearer não precisam de token CSRF (o navegador não anexa
esse cabeçalho sozinho), mas o guard de Origin vale para qualquer método inseguro.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from functools import wraps
from typing import Callable, Iterable, TypeVar
from urllib.parse import urlsplit

F = TypeVar("F", bound=Callable)

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


class CsrfError(Exception):
    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def origin_of(url: str | None) -> str | None:
    """Extrai 'esquema://host[:porta]' de uma URL (usado para o cabeçalho Referer)."""
    if not url:
        return None
    parts = urlsplit(url)
    if not parts.scheme or not parts.netloc:
        return None
    return f"{parts.scheme}://{parts.netloc}".lower()


class CsrfProtector:
    def __init__(self, secret: str, allowed_origins: Iterable[str], header_name: str = "X-CSRF-Token") -> None:
        if len(secret) < 32:
            raise ValueError("segredo CSRF deve ter ao menos 32 caracteres")
        self._secret = secret.encode("utf-8")
        self._allowed = frozenset(o.rstrip("/").lower() for o in allowed_origins)
        self.header_name = header_name

    def _sign(self, nonce: str) -> str:
        return _b64(hmac.new(self._secret, nonce.encode("ascii"), hashlib.sha256).digest())

    def new_token(self) -> str:
        nonce = secrets.token_urlsafe(24)
        return f"{nonce}.{self._sign(nonce)}"

    def is_valid_token(self, token: str | None) -> bool:
        if not token or token.count(".") != 1 or len(token) > 256:
            return False
        nonce, signature = token.split(".")
        try:
            expected = self._sign(nonce)
        except UnicodeEncodeError:
            return False
        return hmac.compare_digest(expected.encode("ascii"), signature.encode("utf-8", "ignore"))

    def check_origin(
        self,
        *,
        origin: str | None,
        referer: str | None,
        own_origin: str | None = None,
        require: bool = True,
    ) -> None:
        candidate = (origin or "").strip().lower() or origin_of(referer)
        if not candidate:
            if require:
                raise CsrfError("missing_origin")
            return
        allowed = set(self._allowed)
        if own_origin:
            allowed.add(own_origin.rstrip("/").lower())
        if candidate == "null" or candidate not in allowed:
            raise CsrfError("origin_not_allowed")

    def check(
        self,
        *,
        origin: str | None,
        referer: str | None,
        own_origin: str | None,
        cookie_token: str | None,
        header_token: str | None,
    ) -> None:
        self.check_origin(origin=origin, referer=referer, own_origin=own_origin, require=True)
        if not cookie_token or not header_token:
            raise CsrfError("missing_token")
        if not hmac.compare_digest(cookie_token.encode("utf-8"), header_token.encode("utf-8")):
            raise CsrfError("mismatch")
        if not self.is_valid_token(cookie_token):
            raise CsrfError("bad_signature")


def csrf_protect(fn: F) -> F:
    """Decorador para rotas autenticadas por cookie."""

    @wraps(fn)
    def wrapper(*args, **kwargs):  # noqa: ANN002, ANN003, ANN202
        from flask import request

        from app.errors import PermissionDenied
        from app.services.container import get_services

        services = get_services()
        try:
            services.csrf.check(
                origin=request.headers.get("Origin"),
                referer=request.headers.get("Referer"),
                own_origin=request.host_url,
                cookie_token=request.cookies.get(services.settings.csrf_cookie_name),
                header_token=request.headers.get(services.csrf.header_name),
            )
        except CsrfError as exc:
            services.audit.record(
                "security.csrf_failed",
                outcome="failure",
                ip=request.remote_addr,
                details={"reason": exc.reason, "path": request.path},
            )
            services.uow.commit()
            raise PermissionDenied("Falha na verificação de segurança (CSRF).", code="csrf_failed") from exc
        return fn(*args, **kwargs)

    return wrapper  # type: ignore[return-value]
