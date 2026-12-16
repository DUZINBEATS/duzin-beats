"""Assistente de produção: conversas, mensagens e ações propostas (com autorização).

Revision ID: 0005_assistant
Revises: 0004_references
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa

revision = "0005_assistant"
down_revision = "0004_references"
branch_labels = None
depends_on = None


def _ts(name, nullable=False):
    return sa.Column(name, sa.DateTime(timezone=True), nullable=nullable)


def upgrade():
    op.create_table("assistant_conversations", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("owner_id", sa.Uuid(), nullable=False), sa.Column("project_id", sa.Uuid(), nullable=False),
                    sa.Column("title", sa.String(120), nullable=False), _ts("created_at"), _ts("updated_at"),
                    sa.ForeignKeyConstraint(["owner_id"], ["users.id"], name=op.f("fk_assistant_conversations_owner_id_users"), ondelete="CASCADE"),
                    sa.ForeignKeyConstraint(["project_id"], ["projects.id"], name=op.f("fk_assistant_conversations_project_id_projects"), ondelete="CASCADE"),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_assistant_conversations")))
    op.create_index(op.f("ix_assistant_conversations_owner_id"), "assistant_conversations", ["owner_id"])
    op.create_index(op.f("ix_assistant_conversations_project_id"), "assistant_conversations", ["project_id"])
    op.create_table("assistant_messages", sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True), sa.Column("conversation_id", sa.Uuid(), nullable=False),
                    sa.Column("role", sa.String(10), nullable=False), sa.Column("content", sa.JSON(), nullable=False), sa.Column("text", sa.Text(), nullable=False), sa.Column("voice", sa.Boolean(), nullable=False), _ts("created_at"),
                    sa.ForeignKeyConstraint(["conversation_id"], ["assistant_conversations.id"], name=op.f("fk_assistant_messages_conversation_id_assistant_conversations"), ondelete="CASCADE"))
    op.create_index(op.f("ix_assistant_messages_conversation_id"), "assistant_messages", ["conversation_id"])
    op.create_table("assistant_actions", sa.Column("id", sa.Uuid(), nullable=False), sa.Column("conversation_id", sa.Uuid(), nullable=False), sa.Column("message_id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), nullable=False),
                    sa.Column("owner_id", sa.Uuid(), nullable=False), sa.Column("tool_use_id", sa.String(80), nullable=False), sa.Column("tool", sa.String(40), nullable=False), sa.Column("args", sa.JSON(), nullable=False),
                    sa.Column("summary", sa.String(300), nullable=False), sa.Column("destructive", sa.Boolean(), nullable=False), sa.Column("status", sa.String(10), nullable=False), sa.Column("result", sa.JSON(), nullable=False),
                    _ts("created_at"), _ts("decided_at", True),
                    sa.ForeignKeyConstraint(["conversation_id"], ["assistant_conversations.id"], name=op.f("fk_assistant_actions_conversation_id_assistant_conversations"), ondelete="CASCADE"),
                    sa.ForeignKeyConstraint(["message_id"], ["assistant_messages.id"], name=op.f("fk_assistant_actions_message_id_assistant_messages"), ondelete="CASCADE"),
                    sa.ForeignKeyConstraint(["owner_id"], ["users.id"], name=op.f("fk_assistant_actions_owner_id_users"), ondelete="CASCADE"),
                    sa.CheckConstraint("status IN ('pending','approved','rejected','failed','ignored')", name=op.f("ck_assistant_actions_status_valid")),
                    sa.PrimaryKeyConstraint("id", name=op.f("pk_assistant_actions")))
    op.create_index(op.f("ix_assistant_actions_conversation_id"), "assistant_actions", ["conversation_id"])
    op.create_index(op.f("ix_assistant_actions_owner_id"), "assistant_actions", ["owner_id"])


def downgrade():
    for table in ("assistant_actions", "assistant_messages", "assistant_conversations"):
        op.drop_table(table)
