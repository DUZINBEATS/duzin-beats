from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.extensions.database import db
from app.models.user import User
from app.repositories.errors import DuplicateError


def func_lower(column):  # noqa: ANN001, ANN201
    from sqlalchemy import func

    return func.lower(column)


class UserRepository:
    def get(self, user_id: uuid.UUID) -> User | None:
        return db.session.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        return db.session.execute(select(User).where(User.email == email)).scalar_one_or_none()

    def get_by_username(self, username: str) -> User | None:
        return db.session.execute(select(User).where(User.username == username)).scalar_one_or_none()

    def create(
        self,
        *,
        username: str,
        email: str,
        password_hash: str,
        display_name: str,
        terms_version: str,
        now: datetime,
    ) -> User:
        user = User(
            username=username,
            email=email,
            password_hash=password_hash,
            display_name=display_name,
            terms_version=terms_version,
            terms_accepted_at=now,
        )
        db.session.add(user)
        try:
            db.session.flush()
        except IntegrityError as exc:
            db.session.rollback()
            message = str(exc.orig).lower()
            field = "username" if "username" in message else ("email" if "email" in message else "unknown")
            raise DuplicateError(field) from exc
        return user

    def set_password_hash(self, user: User, password_hash: str) -> None:
        user.password_hash = password_hash

    def mark_email_verified(self, user: User, at: datetime) -> None:
        user.email_verified_at = at

    def touch_login(self, user: User, at: datetime) -> None:
        user.last_login_at = at

    def search(self, query: str | None, limit: int, offset: int = 0) -> list[User]:
        from sqlalchemy import or_, select

        stmt = select(User).order_by(User.created_at.desc()).limit(limit).offset(offset)
        if query:
            like = f"%{query.lower()}%"
            stmt = stmt.where(or_(func_lower(User.email).like(like), func_lower(User.username).like(like)))
        return list(db.session.execute(stmt).scalars())

    def count(self) -> int:
        from sqlalchemy import func, select

        return int(db.session.execute(select(func.count()).select_from(User)).scalar_one())

    def set_status(self, user: User, status: str) -> None:
        user.status = status

    def delete(self, user: User) -> None:
        db.session.delete(user)
