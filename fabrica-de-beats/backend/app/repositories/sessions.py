from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import delete, select, update

from app.extensions.database import db
from app.models.auth import AuthSession, RefreshToken


class SessionRepository:
    def create(
        self,
        *,
        user_id: uuid.UUID,
        user_agent: str,
        ip_masked: str,
        now: datetime,
        absolute_expires_at: datetime,
    ) -> AuthSession:
        session = AuthSession(
            user_id=user_id,
            user_agent=user_agent,
            ip_masked=ip_masked,
            created_at=now,
            last_used_at=now,
            absolute_expires_at=absolute_expires_at,
        )
        db.session.add(session)
        db.session.flush()
        return session

    def add_refresh_token(
        self, *, session_id: uuid.UUID, token_hash: str, expires_at: datetime, now: datetime
    ) -> RefreshToken:
        token = RefreshToken(session_id=session_id, token_hash=token_hash, expires_at=expires_at, created_at=now)
        db.session.add(token)
        db.session.flush()
        return token

    def find_refresh_token(self, token_hash: str, *, for_update: bool = False) -> RefreshToken | None:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        if for_update:  # serializa renovações concorrentes do mesmo token (PostgreSQL)
            stmt = stmt.with_for_update(of=RefreshToken)
        return db.session.execute(stmt).scalar_one_or_none()

    def mark_used(self, token: RefreshToken, now: datetime) -> None:
        token.used_at = now

    def get(self, session_id: uuid.UUID) -> AuthSession | None:
        return db.session.get(AuthSession, session_id)

    def list_active(self, user_id: uuid.UUID, now: datetime) -> list[AuthSession]:
        stmt = (
            select(AuthSession)
            .where(
                AuthSession.user_id == user_id,
                AuthSession.revoked_at.is_(None),
                AuthSession.absolute_expires_at > now,
            )
            .order_by(AuthSession.last_used_at.desc())
        )
        return list(db.session.execute(stmt).scalars())

    def revoke(self, session: AuthSession, reason: str, now: datetime) -> None:
        if session.revoked_at is None:
            session.revoked_at = now
            session.revoked_reason = reason

    def revoke_all(
        self, user_id: uuid.UUID, reason: str, now: datetime, except_session_id: uuid.UUID | None = None
    ) -> int:
        stmt = (
            update(AuthSession)
            .where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
            .values(revoked_at=now, revoked_reason=reason)
        )
        if except_session_id is not None:
            stmt = stmt.where(AuthSession.id != except_session_id)
        return int(db.session.execute(stmt).rowcount or 0)

    def touch(self, session: AuthSession, now: datetime) -> None:
        session.last_used_at = now

    def purge(self, before: datetime) -> int:
        """Apaga sessões revogadas/expiradas há muito tempo (e seus refresh tokens, por cascata)."""
        ids = select(AuthSession.id).where(
            (AuthSession.absolute_expires_at < before) | (AuthSession.revoked_at < before)
        )
        db.session.execute(delete(RefreshToken).where(RefreshToken.session_id.in_(ids)))
        result = db.session.execute(delete(AuthSession).where(AuthSession.id.in_(ids)))
        return int(result.rowcount or 0)
