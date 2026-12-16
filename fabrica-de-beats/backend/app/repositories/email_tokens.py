from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import delete, select, update

from app.extensions.database import db
from app.models.auth import EmailToken


class EmailTokenRepository:
    def create(
        self, *, user_id: uuid.UUID, purpose: str, token_hash: str, expires_at: datetime, now: datetime
    ) -> EmailToken:
        token = EmailToken(user_id=user_id, purpose=purpose, token_hash=token_hash, expires_at=expires_at, created_at=now)
        db.session.add(token)
        db.session.flush()
        return token

    def find(self, purpose: str, token_hash: str, *, for_update: bool = False) -> EmailToken | None:
        stmt = select(EmailToken).where(EmailToken.purpose == purpose, EmailToken.token_hash == token_hash)
        if for_update:
            stmt = stmt.with_for_update()
        return db.session.execute(stmt).scalar_one_or_none()

    def mark_used(self, token: EmailToken, now: datetime) -> None:
        token.used_at = now

    def invalidate_pending(self, user_id: uuid.UUID, purpose: str, now: datetime) -> None:
        db.session.execute(
            update(EmailToken)
            .where(EmailToken.user_id == user_id, EmailToken.purpose == purpose, EmailToken.used_at.is_(None))
            .values(used_at=now)
        )

    def purge(self, before: datetime) -> int:
        result = db.session.execute(
            delete(EmailToken).where((EmailToken.expires_at < before) | (EmailToken.used_at < before))
        )
        return int(result.rowcount or 0)
