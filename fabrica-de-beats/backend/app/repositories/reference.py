from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, select

from app.extensions.database import db
from app.models.reference import ReferenceAsset


class ReferenceRepository:
    def add(self, **fields: Any) -> ReferenceAsset:
        ref = ReferenceAsset(**fields)
        db.session.add(ref)
        db.session.flush()
        return ref

    def get(self, ref_id: uuid.UUID) -> ReferenceAsset | None:
        return db.session.get(ReferenceAsset, ref_id)

    def list_for_project(self, project_id: uuid.UUID) -> list[ReferenceAsset]:
        return list(db.session.execute(select(ReferenceAsset).where(ReferenceAsset.project_id == project_id).order_by(ReferenceAsset.created_at.desc())).scalars())

    def count_for_project(self, project_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.count()).select_from(ReferenceAsset).where(ReferenceAsset.project_id == project_id)).scalar_one())

    def keys_for_project(self, project_id: uuid.UUID) -> list[str]:
        rows = db.session.execute(select(ReferenceAsset.storage_key, ReferenceAsset.source_key).where(ReferenceAsset.project_id == project_id)).all()
        return [k for row in rows for k in row if k]

    def find_done_by_hash(self, owner_id: uuid.UUID, sha256: str) -> ReferenceAsset | None:
        """Cache de análise: o mesmo arquivo do mesmo dono já analisado não é processado de novo."""
        q = select(ReferenceAsset).where(ReferenceAsset.owner_id == owner_id, ReferenceAsset.sha256 == sha256, ReferenceAsset.status == "done").order_by(ReferenceAsset.created_at.desc())
        return db.session.execute(q).scalars().first()

    def stale_running(self, before) -> list[ReferenceAsset]:  # noqa: ANN001
        q = select(ReferenceAsset).where(ReferenceAsset.status.in_(("queued", "running")), ReferenceAsset.updated_at < before)
        return list(db.session.execute(q).scalars())

    def delete(self, ref: ReferenceAsset) -> None:
        db.session.delete(ref)

    def total_bytes(self, owner_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.coalesce(func.sum(ReferenceAsset.size_bytes), 0)).where(ReferenceAsset.owner_id == owner_id)).scalar_one())
