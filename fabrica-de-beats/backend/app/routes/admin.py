"""Painel administrativo. Todas as rotas exigem papel com permissão; toda ação é auditada."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from flask import Blueprint, g, jsonify, request

from app.billing.service import plan_dict
from app.errors import ConflictError, NotFoundError, ValidationFailed
from app.routes.billing import iso_all
from app.security.permissions import Permission, require_auth, require_permission
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import json_object, request_context

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1/admin")


def _admin() -> uuid.UUID:
    return uuid.UUID(g.principal.user_id)


def _user_id(value: str) -> uuid.UUID:
    parsed = parse_uuid_v4(value)
    if parsed is None or get_services().users.get(parsed) is None:
        raise NotFoundError("Usuário não encontrado.")
    return parsed


def _limit(default: int = 50) -> int:
    raw = request.args.get("limit", str(default))
    if not raw.isdigit() or not 1 <= int(raw) <= 200:
        raise ValidationFailed(details=[{"field": "limit", "code": "out_of_range"}])
    return int(raw)


def _user(u: Any) -> dict:
    from app.security.owner import effective_role

    return {"id": str(u.id), "username": u.username, "email": u.email, "display_name": u.display_name, "role": effective_role(u, get_services().settings), "status": u.status,
            "email_verified": u.email_verified_at is not None, "created_at": iso_all(getattr(u, "created_at", None) or getattr(u, "terms_accepted_at", None))}


admin_guard = (require_auth, require_permission(Permission.USERS_MANAGE))


def protected(fn):  # noqa: ANN001, ANN201
    for deco in reversed(admin_guard):
        fn = deco(fn)
    return fn


@admin_bp.get("/overview")
@protected
def overview():
    s = get_services()
    now = s.billing.clock()
    month = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
    plans = {p.slug: p for p in s.billing.plans(include_inactive=True)}
    subs = s.billing.repo.count_subscriptions(now)
    return jsonify(users=s.users.count(), subscriptions_by_plan=subs, mrr_estimate_cents=sum(plans[k].price_cents * n for k, n in subs.items() if k in plans),
                   revenue_month_cents=s.billing.repo.sum_approved_since(month), usage_month=s.billing.repo.usage_totals_since(month), generations_month=s.generations.d.generations.counts_by_status(month),
                   pending_payments=len(s.billing.repo.list_payments(None, 500, status="pending")), payments_enabled=s.billing.gateway is not None,
                   note="Estimativas calculadas a partir dos registros; não substituem a conciliação financeira com o provedor.")


@admin_bp.get("/users")
@protected
def users():
    rows = get_services().users.search((request.args.get("query") or "")[:80] or None, _limit(), int(request.args.get("offset", "0")) if request.args.get("offset", "0").isdigit() else 0)
    return jsonify(users=[_user(u) for u in rows])


@admin_bp.get("/users/<user_id>")
@protected
def user_detail(user_id: str):
    s, uid = get_services(), _user_id(user_id)
    return jsonify(user=_user(s.users.get(uid)), subscription=iso_all(s.billing.subscription_view(uid)), payments=iso_all(s.billing.payments(uid, 20)))


@admin_bp.post("/users/<user_id>/plan")
@protected
def grant_plan(user_id: str):
    b, body = get_services().billing, json_object()
    return jsonify(iso_all(b.admin_grant_plan(_admin(), _user_id(user_id), body.get("plan"), body.get("days"), body.get("reason"), request_context())))


@admin_bp.post("/users/<user_id>/credits")
@protected
def adjust_credits(user_id: str):
    b, body = get_services().billing, json_object()
    return jsonify(iso_all(b.admin_adjust_credits(_admin(), _user_id(user_id), body.get("kind"), body.get("amount"), body.get("reason"), request_context())))


@admin_bp.post("/users/<user_id>/status")
@protected
def set_status(user_id: str):
    s, body = get_services(), json_object()
    uid, status, reason = _user_id(user_id), body.get("status"), body.get("reason")
    if status not in ("active", "suspended") or not isinstance(reason, str) or len(reason.strip()) < 3:
        raise ValidationFailed(details=[{"field": "status" if status not in ("active", "suspended") else "reason", "code": "invalid"}])
    target = s.users.get(uid)
    from app.security.owner import is_owner

    if uid == _admin() or is_owner(target, s.settings):
        raise ConflictError("Contas de administrador não podem ser suspensas por aqui.", code="admin_protected")
    s.users.set_status(target, status)
    if status == "suspended":
        s.auth._sessions.revoke_all(uid, "suspended", s.billing.clock())  # encerra todas as sessões na hora
    ctx = request_context()
    s.audit.record("admin.user.status", outcome="success", actor_id=_admin(), target_type="user", target_id=str(uid), ip=ctx.ip, user_agent=ctx.user_agent, request_id=ctx.request_id, details={"status": status, "reason": reason.strip()[:200]})
    s.uow.commit()
    return jsonify(user=_user(target))


@admin_bp.get("/payments")
@protected
def payments():
    rows = get_services().billing.repo.list_payments(None, _limit(), status=request.args.get("status") or None)
    return jsonify(payments=iso_all([{**get_services().billing.payment_view(p), "user_id": str(p.user_id) if p.user_id else None, "provider": p.provider, "provider_payment_id": p.provider_payment_id} for p in rows]))


@admin_bp.post("/billing/reconcile")
@protected
def reconcile():
    s = get_services()
    result = s.billing.reconcile()
    ctx = request_context()
    s.audit.record("admin.billing.reconcile", outcome="success", actor_id=_admin(), ip=ctx.ip, request_id=ctx.request_id, details=result)
    s.uow.commit()
    return jsonify(result)


@admin_bp.get("/plans")
@protected
def plans():
    return jsonify(plans=[{**plan_dict(p), "active": p.active} for p in get_services().billing.plans(include_inactive=True)])


@admin_bp.put("/plans/<slug>")
@protected
def update_plan(slug: str):
    p = get_services().billing.update_plan_limits(_admin(), slug, json_object(), request_context())
    return jsonify(plan={**plan_dict(p), "active": p.active})


@admin_bp.get("/generations")
@protected
def generations():
    rows = get_services().generations.d.generations.list_recent(request.args.get("status") or None, _limit())
    return jsonify(generations=[{"id": str(j.id), "owner_id": str(j.owner_id), "status": j.status, "stage": j.stage, "progress": j.progress, "attempts": j.attempts, "error_code": j.error_code,
                                 "error_message": j.error_message, "style": (j.request or {}).get("style"), "created_at": iso_all(j.created_at), "finished_at": iso_all(j.finished_at)} for j in rows])


@admin_bp.get("/audit")
@require_auth
@require_permission(Permission.AUDIT_VIEW)
def audit():
    entries = get_services().audit.recent(_limit(100), (request.args.get("prefix") or "")[:40] or None)
    return jsonify(events=[{"event": e.event, "outcome": e.outcome, "actor_id": str(e.actor_id) if e.actor_id else None, "target_type": e.target_type, "target_id": e.target_id,
                            "details": e.details, "at": iso_all(e.created_at)} for e in entries])
