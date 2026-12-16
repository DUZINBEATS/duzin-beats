"""Assistente de produção musical: conversa (texto/voz) e PROPÕE ações; só executa depois que o usuário autoriza cada uma.

Garantias (todas testadas): nenhuma ação roda sem aprovação; o modelo só enxerga os dados do próprio usuário e do projeto da conversa;
ids inventados/alheios são descartados; cada mensagem gasta 1 comando do plano (estorno se o provedor falhar); voz só no plano com voz.
"""
from __future__ import annotations

import uuid
from typing import Any

from app.assistant.prompt import build_system, safe
from app.assistant.provider import LLMProvider, ProviderError
from app.assistant.tools import TOOL_LIST, ToolRuntime
from app.errors import AppError, BadGateway, ConflictError, NotFoundError, ServiceUnavailable, ValidationFailed
from app.music.document import DocumentError
from app.music.ops import OpError
from app.security.validators import clean_text
from app.services.studio import Base, Principal, RequestContext, _own, _uid

MAX_TEXT = 2000
MAX_ACTIONS = 6
NEW_TITLE = "Nova conversa"


def _issue(field: str, code: str) -> ValidationFailed:
    return ValidationFailed(details=[{"field": field, "code": code}])


class AssistantService(Base):
    def __init__(self, d: Any, repo: Any, provider: LLMProvider | None, boxes: Any, bench: Any) -> None:
        super().__init__(d)
        self.repo, self.provider, self.boxes = repo, provider, boxes
        self.tools = ToolRuntime(boxes, bench)

    # ------------------------------------------------------------------ estado e conversas
    def status(self, principal: Principal) -> dict:
        uid, b = _uid(principal), self.d.billing
        return {"configured": self.provider is not None, "provider": self.provider.name if self.provider else None,
                "text_allowed": b.has_feature(uid, "ai_text") if b else True, "voice_allowed": b.has_feature(uid, "ai_voice") if b else True,
                "usage": b.usage(uid)["ai_command"] if b else None, "max_chars": MAX_TEXT}

    @staticmethod
    def conversation_view(c: Any) -> dict:
        return {"id": str(c.id), "project_id": str(c.project_id), "title": c.title, "created_at": c.created_at, "updated_at": c.updated_at}

    @staticmethod
    def action_view(a: Any) -> dict:
        return {"id": str(a.id), "message_id": a.message_id, "tool": a.tool, "summary": a.summary, "destructive": a.destructive, "status": a.status, "result": a.result or {}, "created_at": a.created_at, "decided_at": a.decided_at}

    def _conv(self, principal: Principal, conv_id: uuid.UUID) -> Any:
        c = self.repo.get_conversation(conv_id)
        if c is None or str(c.owner_id) != principal.user_id:
            raise NotFoundError("Conversa não encontrada.")
        return c

    def create_conversation(self, principal: Principal, project_id: uuid.UUID, title: Any) -> dict:
        project = _own(self.d.projects.get(project_id), principal)
        name = clean_text(title, max_len=120) if isinstance(title, str) else None
        conv = self.repo.create_conversation(_uid(principal), project.id, name or NEW_TITLE, self.d.clock())
        self.d.uow.commit()
        return self.conversation_view(conv)

    def list_conversations(self, principal: Principal, project_id: uuid.UUID | None) -> list[dict]:
        if project_id is not None:
            _own(self.d.projects.get(project_id), principal)
        return [self.conversation_view(c) for c in self.repo.list_conversations(_uid(principal), project_id, 50)]

    def get(self, principal: Principal, conv_id: uuid.UUID) -> dict:
        conv = self._conv(principal, conv_id)
        by_message: dict[int, list] = {}
        for a in self.repo.list_actions(conv.id):
            by_message.setdefault(a.message_id, []).append(self.action_view(a))
        messages = [{"id": m.id, "role": m.role, "text": m.text, "voice": m.voice, "created_at": m.created_at, "actions": by_message.get(m.id, [])} for m in self.repo.list_messages(conv.id)]
        return {"conversation": self.conversation_view(conv), "messages": messages}

    def delete(self, principal: Principal, conv_id: uuid.UUID, ctx: RequestContext) -> None:
        conv = self._conv(principal, conv_id)
        self.repo.delete_conversation(conv)
        self.d.log("assistant.conversation.delete", principal, ctx, target_type="conversation", target_id=conv_id)
        self.d.uow.commit()

    # ------------------------------------------------------------------ contexto enviado ao modelo (só dados do usuário)
    def _context_boxes(self, project_id: uuid.UUID) -> list[dict]:
        out = []
        for b in self.d.boxes.list_boxes(project_id)[:12]:
            doc = self.boxes.version(b).document
            key = doc.get("key")
            out.append({"id": str(b.id), "label": f"Caixa {b.slot} — {safe(b.name)}" if b.slot else f"{safe(b.name)} ({'combinação' if b.origin == 'combined' else 'cópia'})",
                        "style": doc["meta"]["style"], "bpm": doc["tempo"]["bpm"], "key": f"{key['tonic']} {'menor' if key['mode'] == 'minor' else 'maior'}" if key else "sem tom",
                        "bars": doc["length_bars"], "version": b.head_number,
                        "tracks": [{"id": t["id"], "role": t["role"], "group": t["group"], "instrument": t["instrument"]["ref"], "volume_db": t["mixer"]["volume_db"], "pan": t["mixer"]["pan"],
                                    "mute": t["mixer"]["mute"], "solo": t["mixer"]["solo"], "notes": len(t["notes"])} for t in doc["tracks"]]})
        return out

    # ------------------------------------------------------------------ mensagem
    def send(self, principal: Principal, conv_id: uuid.UUID, text: Any, voice: Any, box_id: Any, ctx: RequestContext) -> dict:
        if self.provider is None:
            raise ServiceUnavailable("O assistente ainda não foi configurado neste servidor (falta o provedor de IA).", code="assistant_not_configured")
        uid = _uid(principal)
        conv = self._conv(principal, conv_id)
        if not isinstance(text, str) or not text.strip():
            raise _issue("text", "required")
        text = text.strip()
        if len(text) > MAX_TEXT:
            raise _issue("text", "too_long")
        if voice is not None and not isinstance(voice, bool):
            raise _issue("voice", "bool_type")
        if self.d.billing:
            self.d.billing.require_feature(uid, "ai_text", "O assistente de IA está disponível nos planos Pro (texto) e Studio (texto e voz).")
            if voice:
                self.d.billing.require_feature(uid, "ai_voice", "A conversa por voz com o assistente está disponível no plano Studio.")
        charge = self._charge(uid, "ai_command", f"conv:{conv.id}")
        try:
            return self._send(principal, conv, text, bool(voice), box_id, ctx)
        except BaseException:
            self._refund(uid, charge, f"ai:{conv.id}:{id(charge)}")  # falhou antes de entregar a resposta: devolve o comando
            raise

    def _send(self, principal: Principal, conv: Any, text: str, voice: bool, box_id: Any, ctx: RequestContext) -> dict:
        project = self.d.projects.get(conv.project_id)
        if project is None:
            raise NotFoundError("Projeto não encontrado.")
        history_all = self.repo.list_messages(conv.id)
        carry = self._close_previous_proposals(conv, history_all)
        user_blocks = carry + [{"type": "text", "text": text}]
        messages = self._window(history_all) + [{"role": "user", "content": user_blocks}]
        selected = None
        try:
            selected = str(uuid.UUID(str(box_id))) if box_id else None
        except ValueError:
            selected = None
        samples = [(f"sample:{s.id}", s.name) for s in self.d.library.list_samples(_uid(principal))]
        system = build_system(project.name, self._context_boxes(project.id), selected, samples)
        try:
            reply = self.provider.complete(system=system, messages=messages, tools=TOOL_LIST, max_tokens=self.d.settings.ai_max_output_tokens)
        except ProviderError as exc:
            self.d.log("assistant.provider_error", principal, ctx, outcome="failure", target_type="conversation", target_id=conv.id, details={"code": exc.code})
            self.d.uow.commit()
            if exc.code == "rate_limited":
                raise ServiceUnavailable("O serviço de IA está muito ocupado. Tente de novo em instantes.", code="assistant_busy") from exc
            if exc.code == "auth":
                raise ServiceUnavailable("O assistente está indisponível por um problema de configuração do provedor de IA.", code="assistant_misconfigured") from exc
            raise BadGateway("O assistente não conseguiu responder agora. Tente novamente.") from exc
        prepared: list[tuple[Any, dict]] = []
        for call in reply.tool_calls[:MAX_ACTIONS * 3]:  # lê além do teto: propostas inválidas não gastam as vagas das válidas
            if len(prepared) >= MAX_ACTIONS:
                break
            spec = self.tools.prepare(principal, conv.project_id, call)
            if spec is not None:
                prepared.append((call, spec))
        shown = reply.text or ("Preparei uma proposta para você revisar abaixo." if prepared else "Não consegui montar uma proposta válida para isso. Pode reformular o pedido?")
        blocks: list[dict] = [{"type": "text", "text": shown}]
        used_ids: set[str] = set()
        for call, spec in prepared:
            call_id = call.id if call.id and call.id not in used_ids else f"toolu_{uuid.uuid4().hex[:20]}"
            used_ids.add(call_id)
            call.id = call_id
            blocks.append({"type": "tool_use", "id": call_id, "name": spec["tool"], "input": spec["args"]})
        now = self.d.clock()
        self.repo.add_message(conv.id, "user", user_blocks, text, voice, now)
        message = self.repo.add_message(conv.id, "assistant", blocks, shown, False, now)
        actions = [self.repo.add_action(conversation_id=conv.id, message_id=message.id, owner_id=_uid(principal), tool_use_id=call.id, tool=spec["tool"], args=spec["args"], summary=spec["summary"],
                                        destructive=spec["destructive"], status="pending", result={}, created_at=now) for call, spec in prepared]
        self.repo.touch(conv, now, clean_text(text, max_len=60) if conv.title == NEW_TITLE else None)
        self.d.log("assistant.message", principal, ctx, target_type="conversation", target_id=conv.id, details={"chars": len(text), "voice": voice, "proposed": [a.tool for a in actions]})
        self.d.uow.commit()
        return {"message": {"id": message.id, "role": "assistant", "text": shown, "created_at": now, "actions": [self.action_view(a) for a in actions]},
                "usage": self.d.billing.usage(_uid(principal))["ai_command"] if self.d.billing else None}

    def _close_previous_proposals(self, conv: Any, messages: list[Any]) -> list[dict]:
        """A API do provedor exige um resultado para cada ação proposta: aprovada, recusada, falha ou (se o usuário seguiu em frente) ignorada."""
        if not messages or messages[-1].role != "assistant":
            return []
        last = messages[-1]
        by_id = {a.tool_use_id: a for a in self.repo.list_actions(conv.id) if a.message_id == last.id}
        results = []
        for block in last.content:
            if block.get("type") != "tool_use":
                continue
            a = by_id.get(block["id"])
            if a is None or a.status in ("pending", "ignored"):
                if a is not None and a.status == "pending":
                    self.repo.update_action(a, {"status": "ignored", "decided_at": self.d.clock()})
                results.append({"type": "tool_result", "tool_use_id": block["id"], "content": "O usuário seguiu a conversa sem decidir esta proposta; ela NÃO foi aplicada.", "is_error": True})
            elif a.status == "approved":
                results.append({"type": "tool_result", "tool_use_id": block["id"], "content": f"Aplicado pelo usuário: {a.summary}", "is_error": False})
            elif a.status == "rejected":
                results.append({"type": "tool_result", "tool_use_id": block["id"], "content": "O usuário recusou esta proposta; nada foi alterado.", "is_error": True})
            else:
                results.append({"type": "tool_result", "tool_use_id": block["id"], "content": f"Não foi possível aplicar: {(a.result or {}).get('message', 'erro')}", "is_error": True})
        return results

    def _window(self, messages: list[Any]) -> list[dict]:
        window = messages[-self.d.settings.ai_history_messages:]
        while window and (window[0].role != "user" or any(b.get("type") == "tool_result" for b in window[0].content)):
            window = window[1:]  # nunca começar no meio de um par proposta/resultado
        return [{"role": m.role, "content": m.content} for m in window]

    # ------------------------------------------------------------------ autorização do usuário
    def _action(self, principal: Principal, action_id: uuid.UUID) -> Any:
        a = self.repo.get_action(action_id)
        if a is None or str(a.owner_id) != principal.user_id:
            raise NotFoundError("Proposta não encontrada.")
        if a.status != "pending":
            raise ConflictError("Esta proposta já foi decidida.", code="action_decided")
        return a

    def approve(self, principal: Principal, action_id: uuid.UUID, ctx: RequestContext) -> dict:
        action = self._action(principal, action_id)
        conv = self.repo.get_conversation(action.conversation_id)
        now = self.d.clock()
        try:
            view = self.tools.execute(principal, conv.project_id, action.tool, action.args, ctx)
        except (AppError, DocumentError, OpError, KeyError, ValueError) as exc:
            code = getattr(exc, "code", "cannot_apply")
            self.repo.update_action(action, {"status": "failed", "result": {"error": code, "message": str(getattr(exc, "message", None) or "A alteração não pôde ser aplicada.")[:200]}, "decided_at": now})
            self.d.log("assistant.action.failed", principal, ctx, outcome="failure", target_type="conversation", target_id=conv.id, details={"tool": action.tool, "code": code})
            self.d.uow.commit()
            if isinstance(exc, AppError):
                raise
            raise _issue("action", "cannot_apply") from exc
        self.repo.update_action(action, {"status": "approved", "result": {"box_id": str(view["box"].id), "version": view["box"].head_number}, "decided_at": now})
        self.d.log("assistant.action.approve", principal, ctx, target_type="conversation", target_id=conv.id, details={"tool": action.tool})
        self.d.uow.commit()
        return {"action": self.action_view(action), "beat_box": view}

    def reject(self, principal: Principal, action_id: uuid.UUID, ctx: RequestContext) -> dict:
        action = self._action(principal, action_id)
        self.repo.update_action(action, {"status": "rejected", "decided_at": self.d.clock()})
        self.d.log("assistant.action.reject", principal, ctx, target_type="conversation", target_id=action.conversation_id, details={"tool": action.tool})
        self.d.uow.commit()
        return {"action": self.action_view(action)}
