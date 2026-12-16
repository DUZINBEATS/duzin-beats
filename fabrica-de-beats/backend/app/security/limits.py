"""Decorador de limite de requisições por rota (IP ou conta autenticada)."""
from __future__ import annotations

from functools import wraps
from typing import Callable, TypeVar

F = TypeVar("F", bound=Callable)


OWNER_UNLIMITED_RULES = frozenset({"generations", "box_ops", "renders", "exports", "sample_imports", "assistant", "checkout"})


def rate_limited(rule: str, *, by: str = "ip") -> Callable[[F], F]:
    """by='ip' limita por IP; by='user' limita por conta (use DEPOIS de @require_auth)."""

    def decorator(fn: F) -> F:
        @wraps(fn)
        def wrapper(*args, **kwargs):  # noqa: ANN002, ANN003, ANN202
            from flask import request

            from app.errors import RateLimited
            from app.security.permissions import current_principal
            from app.services.container import get_services

            services = get_services()
            if by == "user" and rule in OWNER_UNLIMITED_RULES and current_principal().is_owner:
                return fn(*args, **kwargs)  # proprietário: uso de recursos sem teto de taxa (não vale para login/senha)
            subject = current_principal().user_id if by == "user" else (request.remote_addr or "")
            decision = services.limiter.consume(rule, services.limiter.ident(rule, by, subject))
            if not decision.allowed:
                raise RateLimited(decision.retry_after_s)
            return fn(*args, **kwargs)

        return wrapper  # type: ignore[return-value]

    return decorator
