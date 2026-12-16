"""Planos, assinatura, pagamentos e webhook do provedor."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from flask import Blueprint, g, jsonify, request

from app.billing.service import plan_dict
from app.errors import NotFoundError, ValidationFailed
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import json_object, request_context

billing_bp = Blueprint("billing", __name__, url_prefix="/api/v1/billing")


def iso_all(value: Any) -> Any:
    """Converte datas (em qualquer profundidade) para texto ISO-8601."""
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: iso_all(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [iso_all(v) for v in value]
    return value


def _uid():  # noqa: ANN202
    import uuid

    return uuid.UUID(g.principal.user_id)


@billing_bp.get("/plans")
def plans():
    b = get_services().billing
    return jsonify(plans=[plan_dict(p) for p in b.plans()], payments_enabled=b.gateway is not None, currency="BRL", billing_model="prepaid_30_days",
                   notice="Preços e cotas de lançamento (hipótese comercial). A assinatura é paga por período de 30 dias, via Pix ou cartão, sem renovação automática.")


@billing_bp.get("/subscription")
@require_auth
def subscription():
    return jsonify(iso_all(get_services().billing.subscription_view(_uid())))


@billing_bp.post("/checkout")
@require_auth
@rate_limited("checkout", by="user")
def checkout():
    body = json_object()
    user = get_services().users.get(_uid())
    return jsonify(payment=iso_all(get_services().billing.start_checkout(_uid(), user.email, body.get("plan"), body.get("method"), request_context()))), 201


@billing_bp.get("/payments")
@require_auth
def payments():
    return jsonify(payments=iso_all(get_services().billing.payments(_uid())))


@billing_bp.get("/payments/<payment_id>")
@require_auth
def payment_status(payment_id: str):
    pid = parse_uuid_v4(payment_id)
    if pid is None:
        raise NotFoundError("Pagamento não encontrado.")
    return jsonify(payment=iso_all(get_services().billing.payment_status(_uid(), pid)))


@billing_bp.get("/usage")
@require_auth
def usage():
    raw = request.args.get("limit", "50")
    if not raw.isdigit() or not 1 <= int(raw) <= 200:
        raise ValidationFailed(details=[{"field": "limit", "code": "out_of_range"}])
    s = get_services().billing
    events = s.repo.list_events(_uid(), int(raw))
    return jsonify(events=[{"kind": e.kind, "amount": e.amount, "reason": e.reason, "at": iso_all(e.created_at)} for e in events], usage=s.usage(_uid()))


@billing_bp.post("/cancel")
@require_auth
def cancel():
    return jsonify(iso_all(get_services().billing.cancel(_uid(), request_context())))


@billing_bp.post("/resume")
@require_auth
def resume():
    return jsonify(iso_all(get_services().billing.resume(_uid(), request_context())))


@billing_bp.post("/downgrade")
@require_auth
def downgrade():
    return jsonify(iso_all(get_services().billing.schedule_downgrade(_uid(), json_object().get("plan"), request_context())))


@billing_bp.post("/webhooks/<provider>")
@rate_limited("billing_webhook", by="ip")
def webhook(provider: str):
    billing = get_services().billing
    if billing.gateway is None or billing.gateway.name != provider:
        raise NotFoundError()
    result = billing.handle_webhook(request.headers, request.args, request.get_data(), request_context())
    return jsonify(ok=True, **result), 200
