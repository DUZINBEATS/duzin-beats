"""Acesso a dados do estúdio (SQLAlchemy). Sem regra de negócio."""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Text, cast, delete, func, select
from sqlalchemy.exc import IntegrityError

from app.extensions.database import db
from app.models.studio import BeatBox, BeatBoxVersion, DrumKit, Favorite, GenerationJob, Project, RenderArtifact, SampleAsset


class ProjectRepository:
    def create(self, *, owner_id: uuid.UUID, name: str, description: str, reference_url: str | None, reference_video_id: str | None, now: datetime) -> Project:
        project = Project(owner_id=owner_id, name=name, description=description, reference_url=reference_url, reference_video_id=reference_video_id, created_at=now, updated_at=now)
        db.session.add(project)
        db.session.flush()
        return project

    def get(self, project_id: uuid.UUID) -> Project | None:
        return db.session.get(Project, project_id)

    def list_for_owner(self, owner_id: uuid.UUID) -> list[Project]:
        return list(db.session.execute(select(Project).where(Project.owner_id == owner_id).order_by(Project.updated_at.desc())).scalars())

    def count_for_owner(self, owner_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.count()).select_from(Project).where(Project.owner_id == owner_id)).scalar_one())

    def update(self, project: Project, fields: dict[str, Any], now: datetime) -> None:
        for key, value in fields.items():
            setattr(project, key, value)
        project.updated_at = now

    def delete(self, project: Project) -> None:
        db.session.delete(project)

    def storage_keys(self, project_id: uuid.UUID) -> list[str]:
        stmt = (select(RenderArtifact.storage_key).join(BeatBoxVersion, BeatBoxVersion.id == RenderArtifact.version_id)
                .join(BeatBox, BeatBox.id == BeatBoxVersion.beat_box_id).where(BeatBox.project_id == project_id))
        from app.models.reference import ReferenceAsset

        keys = list(db.session.execute(stmt).scalars())
        return keys + list(db.session.execute(select(ReferenceAsset.storage_key).where(ReferenceAsset.project_id == project_id)).scalars())


class GenerationRepository:
    def list_recent(self, status: str | None, limit: int) -> list[GenerationJob]:
        stmt = select(GenerationJob).order_by(GenerationJob.created_at.desc()).limit(limit)
        if status:
            stmt = stmt.where(GenerationJob.status == status)
        return list(db.session.execute(stmt).scalars())

    def counts_by_status(self, since: datetime) -> dict[str, int]:
        rows = db.session.execute(select(GenerationJob.status, func.count()).where(GenerationJob.created_at >= since).group_by(GenerationJob.status)).all()
        return {k: int(v) for k, v in rows}

    def create(self, *, project_id: uuid.UUID, owner_id: uuid.UUID, request: dict, master_seed: int, now: datetime) -> GenerationJob:
        job = GenerationJob(project_id=project_id, owner_id=owner_id, request=request, master_seed=master_seed, status="queued", created_at=now)
        db.session.add(job)
        db.session.flush()
        return job

    def get(self, job_id: uuid.UUID) -> GenerationJob | None:
        return db.session.get(GenerationJob, job_id)

    def list_for_project(self, project_id: uuid.UUID, limit: int = 20) -> list[GenerationJob]:
        return list(db.session.execute(select(GenerationJob).where(GenerationJob.project_id == project_id).order_by(GenerationJob.created_at.desc()).limit(limit)).scalars())

    def count_active(self, owner_id: uuid.UUID) -> int:
        stmt = select(func.count()).select_from(GenerationJob).where(GenerationJob.owner_id == owner_id, GenerationJob.status.in_(("queued", "running")))
        return int(db.session.execute(stmt).scalar_one())

    def mark_running(self, job: GenerationJob, now: datetime) -> None:
        job.status, job.started_at, job.heartbeat_at, job.attempts = "running", job.started_at or now, now, job.attempts + 1

    def set_progress(self, job: GenerationJob, progress: int, stage: str, now: datetime) -> None:
        job.progress, job.stage, job.heartbeat_at = progress, stage, now

    def mark_succeeded(self, job: GenerationJob, now: datetime) -> None:
        job.status, job.progress, job.stage, job.finished_at, job.error_code, job.error_message = "succeeded", 100, "Concluído", now, None, None

    def mark_failed(self, job: GenerationJob, code: str, message: str, now: datetime) -> None:
        job.status, job.finished_at, job.error_code, job.error_message, job.stage = "failed", now, code[:60], message[:300], "Falhou"

    def requeue(self, job: GenerationJob, now: datetime) -> None:
        job.status, job.progress, job.stage, job.heartbeat_at = "queued", 0, "Tentando novamente", now

    def stale_running(self, before: datetime) -> list[GenerationJob]:
        return list(db.session.execute(select(GenerationJob).where(GenerationJob.status == "running", GenerationJob.heartbeat_at < before)).scalars())


class BoxRepository:
    def create_box(self, *, project_id, owner_id, generation_id, slot, name, style, profile, origin, now) -> BeatBox:  # noqa: ANN001
        box = BeatBox(project_id=project_id, owner_id=owner_id, generation_id=generation_id, slot=slot, name=name, style=style, profile=profile, origin=origin, head_number=1, created_at=now, updated_at=now)
        db.session.add(box)
        db.session.flush()
        return box

    def add_version(self, *, box, number, parent_number, label, operation, document, document_hash, created_by, now) -> BeatBoxVersion:  # noqa: ANN001
        version = BeatBoxVersion(beat_box_id=box.id, number=number, parent_number=parent_number, label=label[:120], operation=operation, document=document, document_hash=document_hash, created_by=created_by, created_at=now)
        db.session.add(version)
        db.session.flush()
        return version

    def get_box(self, box_id: uuid.UUID) -> BeatBox | None:
        return db.session.get(BeatBox, box_id)

    def list_boxes(self, project_id: uuid.UUID) -> list[BeatBox]:
        return list(db.session.execute(select(BeatBox).where(BeatBox.project_id == project_id, BeatBox.deleted_at.is_(None)).order_by(BeatBox.created_at, BeatBox.slot)).scalars())

    def list_for_generation(self, generation_id: uuid.UUID) -> list[BeatBox]:
        return list(db.session.execute(select(BeatBox).where(BeatBox.generation_id == generation_id).order_by(BeatBox.slot)).scalars())

    def count_in_project(self, project_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.count()).select_from(BeatBox).where(BeatBox.project_id == project_id, BeatBox.deleted_at.is_(None))).scalar_one())

    def get_version(self, box_id: uuid.UUID, number: int) -> BeatBoxVersion | None:
        return db.session.execute(select(BeatBoxVersion).where(BeatBoxVersion.beat_box_id == box_id, BeatBoxVersion.number == number)).scalar_one_or_none()

    def list_versions(self, box_id: uuid.UUID) -> list[BeatBoxVersion]:
        return list(db.session.execute(select(BeatBoxVersion).where(BeatBoxVersion.beat_box_id == box_id).order_by(BeatBoxVersion.number)).scalars())

    def max_number(self, box_id: uuid.UUID) -> int:
        return int(db.session.execute(select(func.coalesce(func.max(BeatBoxVersion.number), 0)).where(BeatBoxVersion.beat_box_id == box_id)).scalar_one())

    def children(self, box_id: uuid.UUID, parent_number: int) -> list[BeatBoxVersion]:
        return list(db.session.execute(select(BeatBoxVersion).where(BeatBoxVersion.beat_box_id == box_id, BeatBoxVersion.parent_number == parent_number).order_by(BeatBoxVersion.number)).scalars())

    def set_head(self, box: BeatBox, number: int, now: datetime) -> None:
        box.head_number, box.updated_at = number, now

    def rename(self, box: BeatBox, name: str, now: datetime) -> None:
        box.name, box.updated_at = name, now

    def soft_delete(self, box: BeatBox, now: datetime) -> None:
        box.deleted_at = now

    def get_artifact(self, version_id: uuid.UUID, kind: str = "preview") -> RenderArtifact | None:
        return db.session.execute(select(RenderArtifact).where(RenderArtifact.version_id == version_id, RenderArtifact.kind == kind)).scalar_one_or_none()

    def add_artifact(self, *, owner_id, version_id, kind, storage_key, sha256, size_bytes, sample_rate, duration_s, peaks, now) -> RenderArtifact:  # noqa: ANN001
        artifact = RenderArtifact(owner_id=owner_id, version_id=version_id, kind=kind, storage_key=storage_key, sha256=sha256, size_bytes=size_bytes, sample_rate=sample_rate, duration_s=duration_s, peaks=peaks, created_at=now)
        db.session.add(artifact)
        try:
            db.session.flush()
        except IntegrityError:  # outra requisição renderizou a mesma versão primeiro
            db.session.rollback()
            existing = self.get_artifact(version_id, kind)
            if existing is None:
                raise
            return existing
        return artifact


class LibraryRepository:
    def add_sample(self, **fields: Any) -> SampleAsset:
        sample = SampleAsset(**fields)
        db.session.add(sample)
        db.session.flush()
        return sample

    def get_sample(self, sample_id: uuid.UUID) -> SampleAsset | None:
        return db.session.get(SampleAsset, sample_id)

    def list_samples(self, owner_id: uuid.UUID) -> list[SampleAsset]:
        return list(db.session.execute(select(SampleAsset).where(SampleAsset.owner_id == owner_id).order_by(SampleAsset.created_at.desc())).scalars())

    def delete_sample(self, sample: SampleAsset) -> None:
        db.session.delete(sample)

    def sample_stats(self, owner_id: uuid.UUID) -> tuple[int, int]:
        count, total = db.session.execute(select(func.count(), func.coalesce(func.sum(SampleAsset.size_bytes), 0)).where(SampleAsset.owner_id == owner_id)).one()
        return int(count), int(total)

    def ref_in_use(self, owner_id: uuid.UUID, ref: str) -> bool:
        stmt = (select(func.count()).select_from(BeatBoxVersion).join(BeatBox, BeatBox.id == BeatBoxVersion.beat_box_id)
                .where(BeatBox.owner_id == owner_id, cast(BeatBoxVersion.document, Text).like(f'%"{ref}"%')))
        return int(db.session.execute(stmt).scalar_one()) > 0

    def add_kit(self, *, owner_id: uuid.UUID, name: str, pieces: dict, now: datetime) -> DrumKit:
        kit = DrumKit(owner_id=owner_id, name=name, pieces=pieces, favorite=False, created_at=now, updated_at=now)
        db.session.add(kit)
        db.session.flush()
        return kit

    def get_kit(self, kit_id: uuid.UUID) -> DrumKit | None:
        return db.session.get(DrumKit, kit_id)

    def list_kits(self, owner_id: uuid.UUID) -> list[DrumKit]:
        return list(db.session.execute(select(DrumKit).where(DrumKit.owner_id == owner_id).order_by(DrumKit.created_at.desc())).scalars())

    def update_kit(self, kit: DrumKit, fields: dict[str, Any], now: datetime) -> None:
        for key, value in fields.items():
            setattr(kit, key, value)
        kit.updated_at = now

    def delete_kit(self, kit: DrumKit) -> None:
        db.session.delete(kit)

    def list_favorites(self, user_id: uuid.UUID) -> set[str]:
        return set(db.session.execute(select(Favorite.ref).where(Favorite.user_id == user_id)).scalars())

    def set_favorite(self, user_id: uuid.UUID, ref: str, on: bool, now: datetime) -> None:
        existing = db.session.get(Favorite, (user_id, ref))
        if on and existing is None:
            db.session.add(Favorite(user_id=user_id, ref=ref, created_at=now))
        elif not on and existing is not None:
            db.session.execute(delete(Favorite).where(Favorite.user_id == user_id, Favorite.ref == ref))
