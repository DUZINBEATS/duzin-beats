from __future__ import annotations

from datetime import datetime

from sqlalchemy import delete

from app.extensions.database import db
from app.models.audit import AuditLog
from app.security.audit import AuditEntry
from app.utils.time import utcnow


class AuditRepository:
    """Implementa o AuditSink: apenas adiciona à sessão; quem comita é o serviço (UnitOfWork)."""

    def add(self, entry: AuditEntry) -> None:
        db.session.add(
            AuditLog(
                created_at=entry.created_at or utcnow(),
                event=entry.event,
                outcome=entry.outcome,
                actor_id=entry.actor_id,
                target_type=entry.target_type,
                target_id=entry.target_id,
                ip=entry.ip,
                user_agent=entry.user_agent,
                request_id=entry.request_id,
                details=entry.details or None,
            )
        )

    def purge(self, before: datetime) -> int:
        result = db.session.execute(delete(AuditLog).where(AuditLog.created_at < before))
        return int(result.rowcount or 0)

    def list_recent(self, limit: int, prefix: str | None = None) -> list[AuditEntry]:
        from sqlalchemy import select

        stmt = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
        if prefix:
            stmt = stmt.where(AuditLog.event.like(prefix + "%"))
        return [AuditEntry(event=r.event, outcome=r.outcome, actor_id=r.actor_id, target_type=r.target_type, target_id=r.target_id, ip=r.ip, request_id=r.request_id, details=r.details or {}, created_at=r.created_at)
                for r in db.session.execute(stmt).scalars()]
