from __future__ import annotations

from typing import Any


def _iso(value: Any) -> str | None:
    return value.isoformat() if value is not None else None


def serialize_public_user(user: Any) -> dict[str, Any]:
    """Dados que qualquer pessoa autenticada pode ver (nunca e-mail, papel ou status)."""
    return {
        "id": str(user.id),
        "username": user.username,
        "display_name": user.display_name,
        "bio": user.bio or "",
        "is_private": bool(user.is_private),
        "created_at": _iso(user.created_at) if hasattr(user, "created_at") else None,
    }


def serialize_me(user: Any) -> dict[str, Any]:
    """Dados da própria conta. Jamais inclui password_hash. O papel é o EFETIVO (admin só para o proprietário)."""
    from flask import current_app

    from app.security.owner import effective_role, is_owner

    settings = current_app.extensions["fabrica"].settings
    return {
        "is_owner": is_owner(user, settings),
        "id": str(user.id),
        "username": user.username,
        "display_name": user.display_name,
        "email": user.email,
        "email_verified": user.email_verified_at is not None,
        "role": effective_role(user, settings),
        "is_private": bool(getattr(user, "is_private", False)),
        "bio": getattr(user, "bio", "") or "",
    }


def serialize_session(session: Any, current_session_id: str) -> dict[str, Any]:
    return {
        "id": str(session.id),
        "current": str(session.id) == current_session_id,
        "user_agent": session.user_agent,
        "ip_masked": session.ip_masked,
        "created_at": _iso(session.created_at),
        "last_used_at": _iso(session.last_used_at),
    }
