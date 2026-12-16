"""Dublês em memória dos repositórios do estúdio (mesmo contrato dos repositórios SQLAlchemy)."""
from __future__ import annotations

import json
import uuid
from types import SimpleNamespace


def _ns(**kw):  # noqa: ANN003, ANN202
    return SimpleNamespace(**kw)


class FakeProjects:
    def __init__(self) -> None:
        self.items: dict[str, SimpleNamespace] = {}

    def create(self, *, owner_id, name, description, reference_url, reference_video_id, now):  # noqa: ANN001, ANN201
        p = _ns(id=uuid.uuid4(), owner_id=owner_id, name=name, description=description, reference_url=reference_url, reference_video_id=reference_video_id, created_at=now, updated_at=now)
        self.items[str(p.id)] = p
        return p

    def get(self, project_id):  # noqa: ANN001, ANN201
        return self.items.get(str(project_id))

    def list_for_owner(self, owner_id):  # noqa: ANN001, ANN201
        return sorted((p for p in self.items.values() if str(p.owner_id) == str(owner_id)), key=lambda p: p.updated_at, reverse=True)

    def count_for_owner(self, owner_id):  # noqa: ANN001, ANN201
        return len(self.list_for_owner(owner_id))

    def update(self, project, fields, now):  # noqa: ANN001, ANN201
        for k, v in fields.items():
            setattr(project, k, v)
        project.updated_at = now

    def delete(self, project):  # noqa: ANN001, ANN201
        self.items.pop(str(project.id), None)

    def storage_keys(self, project_id):  # noqa: ANN001, ANN201
        extra = self.references.keys_for_project(project_id) if getattr(self, "references", None) else []
        return self.boxes.keys_for_project(project_id) + extra  # type: ignore[attr-defined]


class FakeGenerations:
    def __init__(self) -> None:
        self.items: dict[str, SimpleNamespace] = {}

    def create(self, *, project_id, owner_id, request, master_seed, now):  # noqa: ANN001, ANN201
        j = _ns(id=uuid.uuid4(), project_id=project_id, owner_id=owner_id, status="queued", progress=0, stage="", request=request, master_seed=master_seed, error_code=None, error_message=None,
                attempts=0, created_at=now, started_at=None, finished_at=None, heartbeat_at=None)
        self.items[str(j.id)] = j
        return j

    def get(self, job_id):  # noqa: ANN001, ANN201
        return self.items.get(str(job_id))

    def list_recent(self, status, limit):  # noqa: ANN001, ANN201
        rows = sorted((j for j in self.items.values() if not status or j.status == status), key=lambda j: j.created_at, reverse=True)
        return rows[:limit]

    def counts_by_status(self, since):  # noqa: ANN001, ANN201
        out: dict[str, int] = {}
        for j in self.items.values():
            if j.created_at >= since:
                out[j.status] = out.get(j.status, 0) + 1
        return out

    def list_for_project(self, project_id, limit=20):  # noqa: ANN001, ANN201
        return sorted((j for j in self.items.values() if str(j.project_id) == str(project_id)), key=lambda j: j.created_at, reverse=True)[:limit]

    def count_active(self, owner_id):  # noqa: ANN001, ANN201
        return sum(1 for j in self.items.values() if str(j.owner_id) == str(owner_id) and j.status in ("queued", "running"))

    def mark_running(self, job, now):  # noqa: ANN001, ANN201
        job.status, job.started_at, job.heartbeat_at, job.attempts = "running", job.started_at or now, now, job.attempts + 1

    def set_progress(self, job, progress, stage, now):  # noqa: ANN001, ANN201
        job.progress, job.stage, job.heartbeat_at = progress, stage, now

    def mark_succeeded(self, job, now):  # noqa: ANN001, ANN201
        job.status, job.progress, job.stage, job.finished_at, job.error_code, job.error_message = "succeeded", 100, "Concluído", now, None, None

    def mark_failed(self, job, code, message, now):  # noqa: ANN001, ANN201
        job.status, job.finished_at, job.error_code, job.error_message, job.stage = "failed", now, code[:60], message[:300], "Falhou"

    def requeue(self, job, now):  # noqa: ANN001, ANN201
        job.status, job.progress, job.stage, job.heartbeat_at = "queued", 0, "Tentando novamente", now

    def stale_running(self, before):  # noqa: ANN001, ANN201
        return [j for j in self.items.values() if j.status == "running" and j.heartbeat_at < before]


class FakeBoxes:
    def __init__(self) -> None:
        self.boxes: dict[str, SimpleNamespace] = {}
        self.versions: list[SimpleNamespace] = []
        self.artifacts: list[SimpleNamespace] = []

    def create_box(self, *, project_id, owner_id, generation_id, slot, name, style, profile, origin, now):  # noqa: ANN001, ANN201
        b = _ns(id=uuid.uuid4(), project_id=project_id, owner_id=owner_id, generation_id=generation_id, slot=slot, name=name, style=style, profile=profile, origin=origin, head_number=1, created_at=now, updated_at=now, deleted_at=None)
        self.boxes[str(b.id)] = b
        return b

    def add_version(self, *, box, number, parent_number, label, operation, document, document_hash, created_by, now):  # noqa: ANN001, ANN201
        assert not any(v.beat_box_id == box.id and v.number == number for v in self.versions), "versão duplicada"
        v = _ns(id=uuid.uuid4(), beat_box_id=box.id, number=number, parent_number=parent_number, label=label[:120], operation=json.loads(json.dumps(operation)), document=json.loads(json.dumps(document)),
                document_hash=document_hash, created_by=created_by, created_at=now)
        self.versions.append(v)
        return v

    def get_box(self, box_id):  # noqa: ANN001, ANN201
        return self.boxes.get(str(box_id))

    def list_boxes(self, project_id):  # noqa: ANN001, ANN201
        return sorted((b for b in self.boxes.values() if str(b.project_id) == str(project_id) and b.deleted_at is None), key=lambda b: (b.created_at, b.slot or 0))

    def list_for_generation(self, generation_id):  # noqa: ANN001, ANN201
        return sorted((b for b in self.boxes.values() if b.generation_id is not None and str(b.generation_id) == str(generation_id)), key=lambda b: b.slot or 0)

    def count_in_project(self, project_id):  # noqa: ANN001, ANN201
        return len(self.list_boxes(project_id))

    def get_version(self, box_id, number):  # noqa: ANN001, ANN201
        return next((v for v in self.versions if str(v.beat_box_id) == str(box_id) and v.number == number), None)

    def list_versions(self, box_id):  # noqa: ANN001, ANN201
        return sorted((v for v in self.versions if str(v.beat_box_id) == str(box_id)), key=lambda v: v.number)

    def max_number(self, box_id):  # noqa: ANN001, ANN201
        return max((v.number for v in self.versions if str(v.beat_box_id) == str(box_id)), default=0)

    def children(self, box_id, parent_number):  # noqa: ANN001, ANN201
        return [v for v in self.list_versions(box_id) if v.parent_number == parent_number]

    def set_head(self, box, number, now):  # noqa: ANN001, ANN201
        box.head_number, box.updated_at = number, now

    def rename(self, box, name, now):  # noqa: ANN001, ANN201
        box.name, box.updated_at = name, now

    def soft_delete(self, box, now):  # noqa: ANN001, ANN201
        box.deleted_at = now

    def get_artifact(self, version_id, kind="preview"):  # noqa: ANN001, ANN201
        return next((a for a in self.artifacts if str(a.version_id) == str(version_id) and a.kind == kind), None)

    def add_artifact(self, *, owner_id, version_id, kind, storage_key, sha256, size_bytes, sample_rate, duration_s, peaks, now):  # noqa: ANN001, ANN201
        existing = self.get_artifact(version_id, kind)
        if existing:
            return existing
        a = _ns(id=uuid.uuid4(), owner_id=owner_id, version_id=version_id, kind=kind, storage_key=storage_key, sha256=sha256, size_bytes=size_bytes, sample_rate=sample_rate, duration_s=duration_s, peaks=peaks, created_at=now)
        self.artifacts.append(a)
        return a

    def keys_for_project(self, project_id):  # noqa: ANN001, ANN201
        box_ids = {str(b.id) for b in self.boxes.values() if str(b.project_id) == str(project_id)}
        vids = {str(v.id) for v in self.versions if str(v.beat_box_id) in box_ids}
        return [a.storage_key for a in self.artifacts if str(a.version_id) in vids]

    def purge_project(self, project_id):  # noqa: ANN001, ANN201
        ids = {str(b.id) for b in self.boxes.values() if str(b.project_id) == str(project_id)}
        self.versions = [v for v in self.versions if str(v.beat_box_id) not in ids]
        self.boxes = {k: b for k, b in self.boxes.items() if k not in ids}


class FakeLibrary:
    def __init__(self, boxes: FakeBoxes) -> None:
        self.samples: dict[str, SimpleNamespace] = {}
        self.kits: dict[str, SimpleNamespace] = {}
        self.favs: set[tuple[str, str]] = set()
        self._boxes = boxes

    def add_sample(self, **f):  # noqa: ANN003, ANN201
        s = _ns(id=uuid.uuid4(), **f)
        self.samples[str(s.id)] = s
        return s

    def get_sample(self, sample_id):  # noqa: ANN001, ANN201
        return self.samples.get(str(sample_id))

    def list_samples(self, owner_id):  # noqa: ANN001, ANN201
        return [s for s in self.samples.values() if str(s.owner_id) == str(owner_id)]

    def delete_sample(self, sample):  # noqa: ANN001, ANN201
        self.samples.pop(str(sample.id), None)

    def sample_stats(self, owner_id):  # noqa: ANN001, ANN201
        items = self.list_samples(owner_id)
        return len(items), sum(s.size_bytes for s in items)

    def ref_in_use(self, owner_id, ref):  # noqa: ANN001, ANN201
        owned = {str(b.id) for b in self._boxes.boxes.values() if str(b.owner_id) == str(owner_id)}
        return any(f'"{ref}"' in json.dumps(v.document) for v in self._boxes.versions if str(v.beat_box_id) in owned)

    def add_kit(self, *, owner_id, name, pieces, now):  # noqa: ANN001, ANN201
        k = _ns(id=uuid.uuid4(), owner_id=owner_id, name=name, pieces=dict(pieces), favorite=False, created_at=now, updated_at=now)
        self.kits[str(k.id)] = k
        return k

    def get_kit(self, kit_id):  # noqa: ANN001, ANN201
        return self.kits.get(str(kit_id))

    def list_kits(self, owner_id):  # noqa: ANN001, ANN201
        return [k for k in self.kits.values() if str(k.owner_id) == str(owner_id)]

    def update_kit(self, kit, fields, now):  # noqa: ANN001, ANN201
        for key, value in fields.items():
            setattr(kit, key, value)
        kit.updated_at = now

    def delete_kit(self, kit):  # noqa: ANN001, ANN201
        self.kits.pop(str(kit.id), None)

    def list_favorites(self, user_id):  # noqa: ANN001, ANN201
        return {ref for uid, ref in self.favs if uid == str(user_id)}

    def set_favorite(self, user_id, ref, on, now):  # noqa: ANN001, ANN201
        (self.favs.add if on else self.favs.discard)((str(user_id), ref))
