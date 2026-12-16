"""Autenticação por Bearer token, papéis, permissões e checagem de propriedade (anti-IDOR)."""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from functools import wraps
from typing import Callable, TypeVar

from app.errors import AuthenticationError, NotFoundError, PermissionDenied

F = TypeVar("F", bound=Callable)


class Role(str, Enum):
    USER = "user"
    MODERATOR = "moderator"
    ADMIN = "admin"


class Permission(str, Enum):
    MODERATION_REVIEW = "moderation.review"
    USERS_MANAGE = "admin.users.manage"
    ROLES_MANAGE = "admin.roles.manage"
    AUDIT_VIEW = "admin.audit.view"


ROLE_PERMISSIONS: dict[str, frozenset[Permission]] = {
    Role.USER.value: frozenset(),
    Role.MODERATOR.value: frozenset({Permission.MODERATION_REVIEW}),
    Role.ADMIN.value: frozenset(Permission),
}


@dataclass(frozen=True)
class Principal:
    user_id: str
    session_id: str
    role: str
    username: str
    is_owner: bool = False  # modo proprietário (decidido no servidor a cada requisição)

    def has(self, permission: Permission) -> bool:
        return permission in ROLE_PERMISSIONS.get(self.role, frozenset())


def _bearer_token() -> str:
    from flask import request

    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthenticationError("Autenticação necessária.")
    return token.strip()


def current_principal() -> Principal:
    from flask import g

    principal = getattr(g, "principal", None)
    if principal is None:
        raise AuthenticationError("Autenticação necessária.")
    return principal


def require_auth(fn: F) -> F:
    """Exige access token válido E sessão ativa no servidor (logout/revogação valem na hora)."""

    @wraps(fn)
    def wrapper(*args, **kwargs):  # noqa: ANN002, ANN003, ANN202
        from flask import g

        from app.services.container import get_services

        services = get_services()
        g.principal = services.auth.authenticate(_bearer_token())
        decision = services.limiter.consume("api_user", services.limiter.ident("user", g.principal.user_id))
        if not decision.allowed:
            from app.errors import RateLimited

            raise RateLimited(decision.retry_after_s)
        return fn(*args, **kwargs)

    return wrapper  # type: ignore[return-value]


def require_permission(*permissions: Permission) -> Callable[[F], F]:
    """Use DEPOIS de @require_auth (mais externo). Todas as permissões listadas são exigidas."""

    def decorator(fn: F) -> F:
        @wraps(fn)
        def wrapper(*args, **kwargs):  # noqa: ANN002, ANN003, ANN202
            principal = current_principal()
            if not all(principal.has(p) for p in permissions):
                raise PermissionDenied()
            return fn(*args, **kwargs)

        return wrapper  # type: ignore[return-value]

    return decorator


def ensure_owner(owner_id: object, principal: Principal) -> None:
    """Recurso de outra pessoa => 404 (não revela que ele existe)."""
    if str(owner_id) != principal.user_id:
        raise NotFoundError()
