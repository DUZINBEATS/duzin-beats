"""Trilha de auditoria: eventos de segurança em tabela própria + log JSON.

Regras: nunca gravar senhas, tokens, cookies ou segredos (as chaves sensíveis são removidas
automaticamente de `details`), e nunca deixar uma falha de auditoria derrubar a requisição.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Protocol

logger = logging.getLogger("fabrica.audit")

_SENSITIVE_PARTS = ("password", "senha", "token", "secret", "authoriz", "cookie", "csrf", "otp", "credential")
_MAX_STRING = 300
_MAX_DEPTH = 3


class AuditEvent:
    REGISTER = "auth.register"
    REGISTER_DUPLICATE = "auth.register.duplicate_email"
    EMAIL_VERIFIED = "auth.email.verified"
    EMAIL_VERIFY_FAILED = "auth.email.verify_failed"
    VERIFICATION_RESENT = "auth.email.verification_resent"
    LOGIN_SUCCESS = "auth.login.success"
    LOGIN_FAILED = "auth.login.failed"
    LOGIN_BLOCKED = "auth.login.blocked"
    LOGIN_DENIED = "auth.login.denied"
    REFRESH_FAILED = "auth.refresh.failed"
    REFRESH_REUSE_DETECTED = "auth.refresh.reuse_detected"
    LOGOUT = "auth.logout"
    LOGOUT_ALL = "auth.logout_all"
    SESSION_REVOKED = "auth.session.revoked"
    PASSWORD_RESET_REQUESTED = "auth.password.reset_requested"
    PASSWORD_RESET_COMPLETED = "auth.password.reset_completed"
    PASSWORD_RESET_FAILED = "auth.password.reset_failed"
    PASSWORD_CHANGED = "auth.password.changed"
    PASSWORD_CHANGE_FAILED = "auth.password.change_failed"
    UPLOAD_ACCEPTED = "media.upload.accepted"
    UPLOAD_REJECTED = "media.upload.rejected"
    RATE_LIMITED = "security.rate_limited"
    CSRF_FAILED = "security.csrf_failed"
    ROLE_CHANGED = "admin.role_changed"
    ADMIN_ACTION = "admin.action"


def sanitize_details(value: Any, depth: int = 0) -> Any:
    """Remove chaves sensíveis, limita tamanho e profundidade."""
    if depth > _MAX_DEPTH:
        return "[truncado]"
    if isinstance(value, dict):
        clean: dict[str, Any] = {}
        for key, item in value.items():
            name = str(key)[:64]
            if any(part in name.lower() for part in _SENSITIVE_PARTS):
                continue
            clean[name] = sanitize_details(item, depth + 1)
        return clean
    if isinstance(value, (list, tuple)):
        return [sanitize_details(item, depth + 1) for item in list(value)[:20]]
    if isinstance(value, str):
        return value[:_MAX_STRING]
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    return str(value)[:_MAX_STRING]


@dataclass(frozen=True)
class AuditEntry:
    event: str
    outcome: str
    actor_id: Any = None
    target_type: str | None = None
    target_id: str | None = None
    ip: str | None = None
    user_agent: str | None = None
    request_id: str | None = None
    details: dict[str, Any] = field(default_factory=dict)
    created_at: datetime | None = None


class AuditSink(Protocol):
    def add(self, entry: AuditEntry) -> None: ...


class AuditLogger:
    def __init__(self, sink: AuditSink, clock=None) -> None:  # noqa: ANN001
        self._sink = sink
        self._clock = clock

    def recent(self, limit: int = 100, prefix: str | None = None) -> list[AuditEntry]:
        """Últimos eventos (painel administrativo)."""
        return self._sink.list_recent(limit, prefix)  # type: ignore[attr-defined]

    def record(
        self,
        event: str,
        *,
        outcome: str = "success",
        actor_id: Any = None,
        target_type: str | None = None,
        target_id: str | None = None,
        ip: str | None = None,
        user_agent: str | None = None,
        request_id: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        entry = AuditEntry(
            event=event,
            outcome=outcome,
            actor_id=actor_id,
            target_type=target_type,
            target_id=target_id,
            ip=ip,
            user_agent=(user_agent or "")[:255] or None,
            request_id=request_id,
            details=sanitize_details(details or {}),
            created_at=self._clock() if self._clock else None,
        )
        logger.info(
            "audit_event",
            extra={
                "event": event,
                "outcome": outcome,
                "actor_id": str(actor_id) if actor_id else None,
                "target": f"{target_type}:{target_id}" if target_type else None,
                "ip": ip,
                "details": entry.details,
            },
        )
        try:
            self._sink.add(entry)
        except Exception:  # noqa: BLE001 - auditoria nunca derruba a requisição
            logger.exception("audit_persist_failed")
