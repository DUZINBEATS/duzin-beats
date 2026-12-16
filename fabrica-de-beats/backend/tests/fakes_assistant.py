"""Dublês do assistente: repositório em memória e um provedor de IA ROTEIRIZADO (só para testes; nunca selecionável fora de testing)."""
from __future__ import annotations

import copy
import itertools
import uuid
from types import SimpleNamespace
from typing import Any

from app.assistant.provider import Reply, ToolCall


class FakeAssistantRepo:
    def __init__(self) -> None:
        self.convs: dict[Any, Any] = {}
        self.msgs: list[Any] = []
        self.actions: dict[Any, Any] = {}
        self._ids = itertools.count(1)

    def create_conversation(self, owner_id, project_id, title, now):  # noqa: ANN001, ANN201
        c = SimpleNamespace(id=uuid.uuid4(), owner_id=owner_id, project_id=project_id, title=title, created_at=now, updated_at=now)
        self.convs[c.id] = c
        return c

    def get_conversation(self, conv_id): return self.convs.get(conv_id)  # noqa: ANN001, ANN201, E704
    def list_conversations(self, owner_id, project_id, limit): return sorted((c for c in self.convs.values() if c.owner_id == owner_id and (project_id is None or c.project_id == project_id)), key=lambda c: c.updated_at, reverse=True)[:limit]  # noqa: ANN001, ANN201, E704

    def delete_conversation(self, conv):  # noqa: ANN001, ANN201
        self.convs.pop(conv.id, None)
        self.msgs = [m for m in self.msgs if m.conversation_id != conv.id]
        self.actions = {k: a for k, a in self.actions.items() if a.conversation_id != conv.id}

    def touch(self, conv, now, title=None):  # noqa: ANN001, ANN201
        conv.updated_at = now
        if title:
            conv.title = title

    def add_message(self, conv_id, role, content, text, voice, now):  # noqa: ANN001, ANN201
        m = SimpleNamespace(id=next(self._ids), conversation_id=conv_id, role=role, content=copy.deepcopy(content), text=text, voice=voice, created_at=now)
        self.msgs.append(m)
        return m

    def list_messages(self, conv_id, last=None):  # noqa: ANN001, ANN201
        rows = [m for m in self.msgs if m.conversation_id == conv_id]
        return rows[-last:] if last else rows

    def add_action(self, **fields):  # noqa: ANN003, ANN201
        a = SimpleNamespace(id=uuid.uuid4(), decided_at=None, **fields)
        self.actions[a.id] = a
        return a

    def get_action(self, action_id): return self.actions.get(action_id)  # noqa: ANN001, ANN201, E704
    def list_actions(self, conv_id): return [a for a in self.actions.values() if a.conversation_id == conv_id]  # noqa: ANN001, ANN201, E704
    def update_action(self, action, fields):  # noqa: ANN001, ANN201
        for k, v in fields.items():
            setattr(action, k, v)

    def delete_for_owner(self, owner_id):  # noqa: ANN001, ANN201
        for c in list(self.convs.values()):
            if c.owner_id == owner_id:
                self.delete_conversation(c)


class ScriptedProvider:
    """Responde o que o teste mandar; guarda tudo o que recebeu (para conferir contexto, ferramentas e histórico)."""

    name = "fake"

    def __init__(self) -> None:
        self.script: list[Any] = []
        self.calls: list[dict] = []
        self.default = Reply("Boa! Me conta mais sobre a vibe que você quer.")

    def say(self, text: str, *calls: tuple[str, dict]) -> None:
        self.script.append(Reply(text, [ToolCall(f"toolu_{uuid.uuid4().hex[:12]}", name, args) for name, args in calls]))

    def complete(self, *, system, messages, tools, max_tokens):  # noqa: ANN001, ANN201
        self.calls.append({"system": system, "messages": copy.deepcopy(messages), "tools": [t.name for t in tools], "max_tokens": max_tokens})
        item = self.script.pop(0) if self.script else self.default
        if isinstance(item, Exception):
            raise item
        return item
