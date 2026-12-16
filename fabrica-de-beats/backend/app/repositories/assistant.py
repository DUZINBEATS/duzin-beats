from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import delete, select

from app.extensions.database import db
from app.models.assistant import AssistantAction, AssistantConversation, AssistantMessage


class AssistantRepository:
    def create_conversation(self, owner_id: uuid.UUID, project_id: uuid.UUID, title: str, now: datetime) -> AssistantConversation:
        conv = AssistantConversation(owner_id=owner_id, project_id=project_id, title=title, created_at=now, updated_at=now)
        db.session.add(conv)
        db.session.flush()
        return conv

    def get_conversation(self, conv_id: uuid.UUID) -> AssistantConversation | None:
        return db.session.get(AssistantConversation, conv_id)

    def list_conversations(self, owner_id: uuid.UUID, project_id: uuid.UUID | None, limit: int) -> list[AssistantConversation]:
        stmt = select(AssistantConversation).where(AssistantConversation.owner_id == owner_id).order_by(AssistantConversation.updated_at.desc()).limit(limit)
        if project_id is not None:
            stmt = stmt.where(AssistantConversation.project_id == project_id)
        return list(db.session.execute(stmt).scalars())

    def delete_conversation(self, conv: AssistantConversation) -> None:
        db.session.execute(delete(AssistantAction).where(AssistantAction.conversation_id == conv.id))
        db.session.execute(delete(AssistantMessage).where(AssistantMessage.conversation_id == conv.id))
        db.session.delete(conv)

    def touch(self, conv: AssistantConversation, now: datetime, title: str | None = None) -> None:
        conv.updated_at = now
        if title:
            conv.title = title

    def add_message(self, conv_id: uuid.UUID, role: str, content: list, text: str, voice: bool, now: datetime) -> AssistantMessage:
        msg = AssistantMessage(conversation_id=conv_id, role=role, content=content, text=text, voice=voice, created_at=now)
        db.session.add(msg)
        db.session.flush()
        return msg

    def list_messages(self, conv_id: uuid.UUID, last: int | None = None) -> list[AssistantMessage]:
        stmt = select(AssistantMessage).where(AssistantMessage.conversation_id == conv_id).order_by(AssistantMessage.id.desc() if last else AssistantMessage.id.asc())
        if last:
            return list(reversed(list(db.session.execute(stmt.limit(last)).scalars())))
        return list(db.session.execute(stmt).scalars())

    def add_action(self, **fields: Any) -> AssistantAction:
        action = AssistantAction(**fields)
        db.session.add(action)
        db.session.flush()
        return action

    def get_action(self, action_id: uuid.UUID) -> AssistantAction | None:
        return db.session.get(AssistantAction, action_id)

    def list_actions(self, conv_id: uuid.UUID) -> list[AssistantAction]:
        return list(db.session.execute(select(AssistantAction).where(AssistantAction.conversation_id == conv_id).order_by(AssistantAction.created_at.asc())).scalars())

    def update_action(self, action: AssistantAction, fields: dict[str, Any]) -> None:
        for k, v in fields.items():
            setattr(action, k, v)

    def delete_for_owner(self, owner_id: uuid.UUID) -> None:
        for conv in self.list_conversations(owner_id, None, 10_000):
            self.delete_conversation(conv)
