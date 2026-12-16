"""LGPD: exportação dos dados do titular e exclusão da conta.

Exclusão: apaga projetos, caixas, versões, renders, samples, kits, favoritos, assinatura, consumo, sessões e o usuário.
Permanece, SEM vínculo com a pessoa (user_id nulo): o registro financeiro dos pagamentos (obrigação fiscal) e a
trilha de auditoria (sem chave estrangeira; contém só o identificador técnico).
"""
from __future__ import annotations

import uuid
from typing import Any

from app.errors import AuthenticationError, PermissionDenied, ValidationFailed
from app.security.audit import AuditEvent


def _iso(value: Any) -> Any:
    return value.isoformat() if hasattr(value, "isoformat") else value


class AccountService:
    def __init__(self, *, users: Any, sessions: Any, hasher: Any, projects: Any, boxes: Any, library: Any, billing: Any, deps: Any, assistant: Any = None) -> None:
        self.users, self.sessions, self.hasher, self.projects, self.boxes, self.library, self.billing, self.d = users, sessions, hasher, projects, boxes, library, billing, deps
        self.assistant = assistant

    def export_data(self, principal: Any, ctx: Any) -> dict:
        uid = uuid.UUID(principal.user_id)
        user = self.users.get(uid)
        if user is None:
            raise AuthenticationError()
        projects = []
        for p in self.projects.list(principal):
            items = []
            for b in self.d.boxes.list_boxes(p.id):
                head = self.boxes.version(b)
                items.append({"id": str(b.id), "name": b.name, "style": b.style, "slot": b.slot, "origin": b.origin, "profile": b.profile, "head_version": b.head_number,
                              "current_document": head.document, "versions": [{"number": v.number, "label": v.label, "created_at": _iso(v.created_at)} for v in self.d.boxes.list_versions(b.id)]})
            projects.append({"id": str(p.id), "name": p.name, "description": p.description, "reference_url": p.reference_url, "created_at": _iso(p.created_at), "beat_boxes": items})
        samples = [{"id": str(s.id), "name": s.name, "category": s.category, "kind": s.kind, "root_note": s.root_note, "bytes": s.size_bytes, "created_at": _iso(s.created_at)} for s in self.d.library.list_samples(uid)]
        kits = [{"id": str(k.id), "name": k.name, "pieces": k.pieces} for k in self.d.library.list_kits(uid)]
        data = {"format": "fabrica-de-beats.export/1", "generated_at": _iso(self.d.clock()),
                "account": {"id": str(user.id), "username": user.username, "email": user.email, "display_name": user.display_name, "role": user.role, "created_at": _iso(getattr(user, "created_at", None) or user.terms_accepted_at),
                            "email_verified_at": _iso(user.email_verified_at), "terms_version": user.terms_version, "terms_accepted_at": _iso(user.terms_accepted_at)},
                "projects": projects, "samples": samples, "drum_kits": kits, "favorites": sorted(self.d.library.list_favorites(uid)),
                "assistant_conversations": self._assistant_export(uid), "subscription": None, "payments": [], "usage": [],
                "notes": "Os arquivos de áudio (renders e samples) não vão neste JSON: exporte-os pelo aplicativo (WAV, MP3, MIDI, stems) antes de excluir a conta."}
        if self.billing is not None:
            v = self.billing.subscription_view(uid)
            data["subscription"] = {"plan": v["plan"]["slug"], "state": v["state"], "paid_until": _iso(v["paid_until"]), "cancel_at_period_end": v["cancel_at_period_end"]}
            data["payments"] = [{k: _iso(x) for k, x in p.items() if k != "checkout_url"} for p in self.billing.payments(uid, 200)]
            data["usage"] = [{"kind": e.kind, "amount": e.amount, "reason": e.reason, "at": _iso(e.created_at)} for e in self.billing.repo.list_events(uid, 500)]
        self.d.audit.record("account.export", outcome="success", actor_id=uid, target_type="user", target_id=str(uid), ip=ctx.ip, user_agent=ctx.user_agent, request_id=ctx.request_id)
        self.d.uow.commit()
        return data

    def _assistant_export(self, uid: uuid.UUID) -> list[dict]:
        if self.assistant is None:
            return []
        out = []
        for c in self.assistant.repo.list_conversations(uid, None, 10_000):
            data = self.assistant.get(type("P", (), {"user_id": str(uid)})(), c.id)
            out.append({"title": c.title, "created_at": _iso(c.created_at), "messages": [{"role": m["role"], "text": m["text"], "voice": m["voice"], "at": _iso(m["created_at"]), "proposals": [{"summary": a["summary"], "status": a["status"]} for a in m["actions"]]} for m in data["messages"]]})
        return out

    def delete_account(self, principal: Any, password: Any, confirm: Any, ctx: Any) -> None:
        uid = uuid.UUID(principal.user_id)
        user = self.users.get(uid)
        if user is None:
            raise AuthenticationError()
        if confirm != "EXCLUIR" or not isinstance(password, str) or not password:
            raise ValidationFailed(details=[{"field": "confirm" if confirm != "EXCLUIR" else "password", "code": "required"}])
        if principal.is_owner:
            raise PermissionDenied("Contas de administrador não podem ser excluídas por aqui.", code="admin_protected")
        if not self.hasher.verify(user.password_hash, password):
            self.d.audit.record("account.delete", outcome="failure", actor_id=uid, ip=ctx.ip, request_id=ctx.request_id, details={"reason": "bad_password"})
            self.d.uow.commit()
            raise PermissionDenied("A senha está incorreta.", code="invalid_current_password")
        if self.assistant is not None:
            self.assistant.repo.delete_for_owner(uid)  # conversas e propostas
        for p in list(self.projects.list(principal)):
            self.projects.delete(principal, p.id, ctx)  # remove caixas, versões e arquivos de áudio
        for s in list(self.d.library.list_samples(uid)):
            self.library.delete_sample(principal, s.id, ctx)
        for k in list(self.d.library.list_kits(uid)):
            self.library.delete_kit(principal, k.id, ctx)
        if self.billing is not None:
            self.billing.repo.detach_user(uid)  # pagamentos ficam (obrigação fiscal), sem vínculo com a pessoa
        self.sessions.revoke_all(uid, "account_deleted", self.d.clock())
        self.users.delete(user)
        self.d.audit.record("account.deleted", outcome="success", target_type="user", target_id=str(uid), ip=ctx.ip, request_id=ctx.request_id)
        self.d.uow.commit()
