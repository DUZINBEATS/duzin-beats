from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Float, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.extensions.database import db
from app.models.types import UtcDateTime
from app.utils.time import utcnow


class ReferenceAsset(db.Model):
    """Áudio de referência enviado pelo usuário + perfil musical calculado em segundo plano.

    `storage_key`: cópia mono 22,05 kHz para o player do estúdio. `source_key`: arquivo original (preservado para
    reprocessar com outro motor). Stems de separação NUNCA são guardados.
    """

    __tablename__ = "reference_assets"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    duration_s: Mapped[float] = mapped_column(Float)
    size_bytes: Mapped[int] = mapped_column(Integer)
    storage_key: Mapped[str] = mapped_column(String(80))
    analysis: Mapped[dict[str, Any]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    # motor de referência (0006)
    status: Mapped[str] = mapped_column(String(16), default="done")  # queued | running | done | failed
    progress: Mapped[int] = mapped_column(Integer, default=100)
    stage: Mapped[str] = mapped_column(String(120), default="")
    error_code: Mapped[str | None] = mapped_column(String(40), nullable=True)
    source_key: Mapped[str | None] = mapped_column(String(80), nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    authorized_at: Mapped[datetime | None] = mapped_column(UtcDateTime, nullable=True)
    rights_confirmed_at: Mapped[datetime | None] = mapped_column(UtcDateTime, nullable=True)
    updated_at: Mapped[datetime | None] = mapped_column(UtcDateTime, nullable=True)
