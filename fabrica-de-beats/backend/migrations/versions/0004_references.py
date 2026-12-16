"""Referências de áudio (arquivo + análise real).

Revision ID: 0004_references
Revises: 0003_billing
Create Date: 2026-12-07
"""
from alembic import op
import sqlalchemy as sa

revision = "0004_references"
down_revision = "0003_billing"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("reference_assets", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("project_id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False),
                    sa.Column("name", sa.String(80), nullable=False), sa.Column("duration_s", sa.Float(), nullable=False), sa.Column("size_bytes", sa.Integer(), nullable=False),
                    sa.Column("storage_key", sa.String(80), nullable=False), sa.Column("analysis", sa.JSON(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
                    sa.ForeignKeyConstraint(["project_id"], ["projects.id"], name=op.f("fk_reference_assets_project_id_projects"), ondelete="CASCADE"),
                    sa.ForeignKeyConstraint(["owner_id"], ["users.id"], name=op.f("fk_reference_assets_owner_id_users"), ondelete="CASCADE"),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_reference_assets")))
    op.create_index(op.f("ix_reference_assets_project_id"), "reference_assets", ["project_id"])
    op.create_index(op.f("ix_reference_assets_owner_id"), "reference_assets", ["owner_id"])


def downgrade():
    op.drop_table("reference_assets")
