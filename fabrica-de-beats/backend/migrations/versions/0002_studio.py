"""Estúdio: projetos, gerações, Beat Boxes com versões, renders, samples, kits e favoritos.

Revision ID: 0002_studio
Revises: 0001_initial
Create Date: 2026-11-19
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_studio"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def _ts(name, nullable=False):
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def _fk(col, target, table, ondelete="CASCADE"):
    return sa.ForeignKeyConstraint([col], [target], name=op.f(f"fk_{table}_{col}_{target.split('.')[0]}"), ondelete=ondelete)


def upgrade():
    op.create_table("projects", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False),
                    sa.Column("name", sa.String(80), nullable=False), sa.Column("description", sa.String(500), nullable=False),
                    sa.Column("reference_url", sa.String(300), nullable=True), sa.Column("reference_video_id", sa.String(20), nullable=True),
                    _ts("created_at"), _ts("updated_at"), _fk("owner_id", "users.id", "projects"), sa.PrimaryKeyConstraint("id", name=op.f("pk_projects")))
    op.create_index(op.f("ix_projects_owner_id"), "projects", ["owner_id"])

    op.create_table("generation_jobs", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("project_id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False),
                    sa.Column("status", sa.String(12), nullable=False), sa.Column("progress", sa.Integer(), nullable=False), sa.Column("stage", sa.String(60), nullable=False),
                    sa.Column("request", sa.JSON(), nullable=False), sa.Column("master_seed", sa.BigInteger(), nullable=False), sa.Column("error_code", sa.String(60), nullable=True),
                    sa.Column("error_message", sa.String(300), nullable=True), sa.Column("attempts", sa.Integer(), nullable=False), _ts("created_at"), _ts("started_at", True),
                    _ts("finished_at", True), _ts("heartbeat_at", True),
                    sa.CheckConstraint("status IN ('queued','running','succeeded','failed','cancelled')", name=op.f("ck_generation_jobs_status_valid")),
                    _fk("project_id", "projects.id", "generation_jobs"), _fk("owner_id", "users.id", "generation_jobs"), sa.PrimaryKeyConstraint("id", name=op.f("pk_generation_jobs")))
    op.create_index(op.f("ix_generation_jobs_project_id"), "generation_jobs", ["project_id"])
    op.create_index(op.f("ix_generation_jobs_owner_id"), "generation_jobs", ["owner_id"])

    op.create_table("beat_boxes", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("project_id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False),
                    sa.Column("generation_id", sa.Uuid(), nullable=True), sa.Column("slot", sa.Integer(), nullable=True), sa.Column("name", sa.String(80), nullable=False),
                    sa.Column("style", sa.String(20), nullable=False), sa.Column("profile", sa.String(20), nullable=False), sa.Column("origin", sa.String(12), nullable=False),
                    sa.Column("head_number", sa.Integer(), nullable=False), _ts("created_at"), _ts("updated_at"), _ts("deleted_at", True),
                    sa.CheckConstraint("origin IN ('generated','combined','duplicate','manual')", name=op.f("ck_beat_boxes_origin_valid")),
                    _fk("project_id", "projects.id", "beat_boxes"), _fk("owner_id", "users.id", "beat_boxes"), _fk("generation_id", "generation_jobs.id", "beat_boxes", "SET NULL"),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_beat_boxes")))
    for col in ("project_id", "owner_id", "generation_id"):
        op.create_index(op.f(f"ix_beat_boxes_{col}"), "beat_boxes", [col])

    op.create_table("beat_box_versions", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("beat_box_id", sa.Uuid(), nullable=False), sa.Column("number", sa.Integer(), nullable=False),
                    sa.Column("parent_number", sa.Integer(), nullable=True), sa.Column("label", sa.String(120), nullable=False), sa.Column("operation", sa.JSON(), nullable=False),
                    sa.Column("document", sa.JSON(), nullable=False), sa.Column("document_hash", sa.String(64), nullable=False), sa.Column("created_by", sa.Uuid(), nullable=False), _ts("created_at"),
                    _fk("beat_box_id", "beat_boxes.id", "beat_box_versions"), sa.PrimaryKeyConstraint("id", name=op.f("pk_beat_box_versions")),
                    sa.UniqueConstraint("beat_box_id", "number", name=op.f("uq_beat_box_versions_beat_box_id")))
    op.create_index(op.f("ix_beat_box_versions_beat_box_id"), "beat_box_versions", ["beat_box_id"])

    op.create_table("render_artifacts", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False), sa.Column("version_id", sa.Uuid(), nullable=False),
                    sa.Column("kind", sa.String(16), nullable=False), sa.Column("storage_key", sa.String(64), nullable=False), sa.Column("sha256", sa.String(64), nullable=False),
                    sa.Column("size_bytes", sa.Integer(), nullable=False), sa.Column("sample_rate", sa.Integer(), nullable=False), sa.Column("duration_s", sa.Float(), nullable=False),
                    sa.Column("peaks", sa.JSON(), nullable=False), _ts("created_at"), _fk("owner_id", "users.id", "render_artifacts"), _fk("version_id", "beat_box_versions.id", "render_artifacts"),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_render_artifacts")), sa.UniqueConstraint("storage_key", name=op.f("uq_render_artifacts_storage_key")),
                    sa.UniqueConstraint("version_id", "kind", name=op.f("uq_render_artifacts_version_id")))
    op.create_index(op.f("ix_render_artifacts_owner_id"), "render_artifacts", ["owner_id"])
    op.create_index(op.f("ix_render_artifacts_version_id"), "render_artifacts", ["version_id"])

    op.create_table("sample_assets", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False), sa.Column("name", sa.String(80), nullable=False),
                    sa.Column("category", sa.String(20), nullable=False), sa.Column("kind", sa.String(10), nullable=False), sa.Column("root_note", sa.Integer(), nullable=True),
                    sa.Column("storage_key", sa.String(64), nullable=False), sa.Column("sha256", sa.String(64), nullable=False), sa.Column("sample_rate", sa.Integer(), nullable=False),
                    sa.Column("duration_s", sa.Float(), nullable=False), sa.Column("size_bytes", sa.Integer(), nullable=False), sa.Column("favorite", sa.Boolean(), nullable=False), _ts("created_at"),
                    sa.CheckConstraint("kind IN ('oneshot','melodic')", name=op.f("ck_sample_assets_kind_valid")), _fk("owner_id", "users.id", "sample_assets"),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_sample_assets")), sa.UniqueConstraint("storage_key", name=op.f("uq_sample_assets_storage_key")))
    op.create_index(op.f("ix_sample_assets_owner_id"), "sample_assets", ["owner_id"])

    op.create_table("drum_kits", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False), sa.Column("name", sa.String(80), nullable=False),
                    sa.Column("pieces", sa.JSON(), nullable=False), sa.Column("favorite", sa.Boolean(), nullable=False), _ts("created_at"), _ts("updated_at"),
                    _fk("owner_id", "users.id", "drum_kits"), sa.PrimaryKeyConstraint("id", name=op.f("pk_drum_kits")))
    op.create_index(op.f("ix_drum_kits_owner_id"), "drum_kits", ["owner_id"])

    op.create_table("favorites", sa.Column("user_id", sa.Uuid(), nullable=False), sa.Column("ref", sa.String(100), nullable=False), _ts("created_at"),
                    _fk("user_id", "users.id", "favorites"), sa.PrimaryKeyConstraint("user_id", "ref", name=op.f("pk_favorites")))


def downgrade():
    for table in ("favorites", "drum_kits", "sample_assets", "render_artifacts", "beat_box_versions", "beat_boxes", "generation_jobs", "projects"):
        op.drop_table(table)
