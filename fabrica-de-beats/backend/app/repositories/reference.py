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
        return list(db.session.execute(select(ReferenceAsset.storage_key).where(ReferenceAsset.project_id == project_id)).scalars())

    def delete(self, ref: ReferenceAsset) -> None:
        db.session.delete(ref)

    def total_bytes(self, owner_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.coalesce(func.sum(ReferenceAsset.size_bytes), 0)).where(ReferenceAsset.owner_id == owner_id)).scalar_one())
