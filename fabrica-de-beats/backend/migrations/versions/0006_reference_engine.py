"""Motor de referência: análise em segundo plano, arquivo original, hash, autorização e direitos.

Revision ID: 0006_reference_engine
Revises: 0005_assistant
Create Date: 2026-12-16
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_reference_engine"
down_revision = "0005_assistant"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("reference_assets") as batch:
        batch.add_column(sa.Column("status", sa.String(16), nullable=False, server_default="done"))
        batch.add_column(sa.Column("progress", sa.Integer(), nullable=False, server_default="100"))
        batch.add_column(sa.Column("stage", sa.String(120), nullable=False, server_default=""))
        batch.add_column(sa.Column("error_code", sa.String(40), nullable=True))
        batch.add_column(sa.Column("source_key", sa.String(80), nullable=True))
        batch.add_column(sa.Column("sha256", sa.String(64), nullable=True))
        batch.add_column(sa.Column("authorized_at", sa.DateTime(timezone=True), nullable=True))
        batch.add_column(sa.Column("rights_confirmed_at", sa.DateTime(timezone=True), nullable=True))
        batch.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index(op.f("ix_reference_assets_sha256"), "reference_assets", ["sha256"])


def downgrade():
    op.drop_index(op.f("ix_reference_assets_sha256"), table_name="reference_assets")
    with op.batch_alter_table("reference_assets") as batch:
        for col in ("updated_at", "rights_confirmed_at", "authorized_at", "sha256", "source_key", "error_code", "stage", "progress", "status"):
            batch.drop_column(col)
