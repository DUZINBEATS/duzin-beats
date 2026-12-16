from __future__ import annotations

from app.extensions.database import db


class UnitOfWork:
    """Fronteira de transação. Serviços chamam commit(); rotas e repositórios, não."""

    def commit(self) -> None:
        db.session.commit()

    def rollback(self) -> None:
        db.session.rollback()
