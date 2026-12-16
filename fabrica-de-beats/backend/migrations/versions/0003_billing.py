"""Planos, assinaturas, consumo (contadores e extrato), pagamentos e webhooks.

Revision ID: 0003_billing
Revises: 0002_studio
Create Date: 2026-12-07
"""
from alembic import op
import sqlalchemy as sa

revision = "0003_billing"
down_revision = "0002_studio"
branch_labels = None
depends_on = None


def _ts(name, nullable=False):
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade():
    op.create_table("plans", sa.Column("slug", sa.String(30), primary_key=True), sa.Column("name", sa.String(60), nullable=False), sa.Column("price_cents", sa.Integer(), nullable=False),
                    sa.Column("generations", sa.Integer(), nullable=False), sa.Column("regenerations", sa.Integer(), nullable=False), sa.Column("exports", sa.Integer(), nullable=False), sa.Column("stems", sa.Integer(), nullable=False),
                    sa.Column("ai_commands", sa.Integer(), nullable=False), sa.Column("storage_mb", sa.Integer(), nullable=False), sa.Column("max_projects", sa.Integer(), nullable=False),
                    sa.Column("features", sa.JSON(), nullable=False), sa.Column("sort", sa.Integer(), nullable=False), sa.Column("active", sa.Boolean(), nullable=False))
    op.create_table("subscriptions", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("user_id", sa.Uuid(), nullable=False), sa.Column("plan_slug", sa.String(30), nullable=False),
                    sa.Column("status", sa.String(12), nullable=False), _ts("anchor"), _ts("paid_until"), sa.Column("cancel_at_period_end", sa.Boolean(), nullable=False),
                    sa.Column("next_plan_slug", sa.String(30), nullable=True), sa.Column("provider", sa.String(20), nullable=False), _ts("created_at"), _ts("updated_at"),
                    sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_subscriptions_user_id_users"), ondelete="CASCADE"),
                    sa.ForeignKeyConstraint(["plan_slug"], ["plans.slug"], name=op.f("fk_subscriptions_plan_slug_plans")),
                    sa.CheckConstraint("status IN ('active','pending','canceled')", name=op.f("ck_subscriptions_status_valid")),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_subscriptions")), sa.UniqueConstraint("user_id", name=op.f("uq_subscriptions_user_id")))
    op.create_table("usage_counters", sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True), sa.Column("user_id", sa.Uuid(), nullable=False),
                    sa.Column("kind", sa.String(20), nullable=False), sa.Column("period_key", sa.String(60), nullable=False), sa.Column("used", sa.Integer(), nullable=False),
                    sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_usage_counters_user_id_users"), ondelete="CASCADE"), sa.UniqueConstraint("user_id", "kind", "period_key", name="uq_usage_counter"))
    op.create_index(op.f("ix_usage_counters_user_id"), "usage_counters", ["user_id"])
    op.create_table("usage_events", sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True), sa.Column("user_id", sa.Uuid(), nullable=False),
                    sa.Column("kind", sa.String(20), nullable=False), sa.Column("amount", sa.Integer(), nullable=False), sa.Column("period_key", sa.String(60), nullable=False),
                    sa.Column("ref", sa.String(80), nullable=True), sa.Column("reason", sa.String(40), nullable=False), _ts("created_at"),
                    sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_usage_events_user_id_users"), ondelete="CASCADE"))
    op.create_index(op.f("ix_usage_events_user_id"), "usage_events", ["user_id"])
    op.create_index(op.f("ix_usage_events_created_at"), "usage_events", ["created_at"])
    op.create_table("payments", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("user_id", sa.Uuid(), nullable=True), sa.Column("plan_slug", sa.String(30), nullable=False),
                    sa.Column("provider", sa.String(20), nullable=False), sa.Column("provider_payment_id", sa.String(60), nullable=True), sa.Column("external_reference", sa.String(60), nullable=False),
                    sa.Column("amount_cents", sa.Integer(), nullable=False), sa.Column("currency", sa.String(3), nullable=False), sa.Column("method", sa.String(10), nullable=False),
                    sa.Column("status", sa.String(12), nullable=False), sa.Column("checkout_url", sa.String(500), nullable=True), sa.Column("detail", sa.JSON(), nullable=False), _ts("created_at"), _ts("confirmed_at", True),
                    sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_payments_user_id_users"), ondelete="SET NULL"),
                    sa.CheckConstraint("status IN ('pending','approved','rejected','cancelled','refunded','expired','mismatch')", name=op.f("ck_payments_status_valid")),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_payments")), sa.UniqueConstraint("external_reference", name=op.f("uq_payments_external_reference")),
                    sa.UniqueConstraint("provider", "provider_payment_id", name="uq_payment_provider_id"))
    op.create_index(op.f("ix_payments_user_id"), "payments", ["user_id"])
    op.create_index(op.f("ix_payments_status"), "payments", ["status"])
    op.create_table("webhook_events", sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True), sa.Column("provider", sa.String(20), nullable=False),
                    sa.Column("event_key", sa.String(120), nullable=False), sa.Column("payload", sa.JSON(), nullable=False), _ts("received_at"), sa.UniqueConstraint("provider", "event_key", name="uq_webhook_event"))


def downgrade():
    for table in ("webhook_events", "payments", "usage_events", "usage_counters", "subscriptions", "plans"):
        op.drop_table(table)
