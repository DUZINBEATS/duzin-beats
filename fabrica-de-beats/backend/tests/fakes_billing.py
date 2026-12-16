"""Dublês de cobrança: repositório em memória e provedor de pagamento FALSO (só para testes; nunca é selecionável em produção)."""
from __future__ import annotations

import hashlib
import hmac
import itertools
import json
import threading
import uuid
from types import SimpleNamespace
from typing import Any, Mapping

from app.billing.gateway import Checkout, GatewayError, InvalidWebhook, PaymentInfo, WebhookNotification


class FakeBilling:
    def __init__(self) -> None:
        self.plans: dict[str, Any] = {}
        self.subs: dict[Any, Any] = {}
        self.counters: dict[tuple, int] = {}
        self.events: list[Any] = []
        self.payments: dict[Any, Any] = {}
        self.webhooks: set[tuple] = set()
        self._ids = itertools.count(1)
        self._lock = threading.Lock()

    # planos
    def list_plans(self): return sorted(self.plans.values(), key=lambda p: p.sort)  # noqa: ANN201, E704
    def get_plan(self, slug): return self.plans.get(slug)  # noqa: ANN001, ANN201, E704
    def add_plan(self, fields):  # noqa: ANN001, ANN201
        self.plans[fields["slug"]] = SimpleNamespace(**fields)
        return self.plans[fields["slug"]]

    def update_plan(self, plan, fields):  # noqa: ANN001, ANN201
        for k, v in fields.items():
            setattr(plan, k, v)

    # assinatura
    def get_subscription(self, user_id): return self.subs.get(user_id)  # noqa: ANN001, ANN201, E704
    def save_subscription(self, user_id, now, **fields):  # noqa: ANN001, ANN003, ANN201
        sub = self.subs.get(user_id)
        if sub is None:
            sub = self.subs[user_id] = SimpleNamespace(id=uuid.uuid4(), user_id=user_id, created_at=now, **fields)
        else:
            for k, v in fields.items():
                setattr(sub, k, v)
        return sub

    def count_subscriptions(self, now):  # noqa: ANN001, ANN201
        out: dict[str, int] = {}
        for sub in self.subs.values():
            if sub.paid_until > now:
                out[sub.plan_slug] = out.get(sub.plan_slug, 0) + 1
        return out

    # consumo (atômico por trava, como o SELECT ... FOR UPDATE do banco)
    def try_consume(self, user_id, kind, period_key, amount, limit):  # noqa: ANN001, ANN201
        with self._lock:
            used = self.counters.get((user_id, kind, period_key), 0)
            if used + amount > limit:
                return False
            self.counters[(user_id, kind, period_key)] = used + amount
            return True

    def release(self, user_id, kind, period_key, amount):  # noqa: ANN001, ANN201
        with self._lock:
            k = (user_id, kind, period_key)
            self.counters[k] = max(0, self.counters.get(k, 0) - amount)

    def adjust(self, user_id, kind, period_key, delta):  # noqa: ANN001, ANN201
        with self._lock:
            k = (user_id, kind, period_key)
            self.counters[k] = self.counters.get(k, 0) + delta

    def used(self, user_id, kind, period_key): return self.counters.get((user_id, kind, period_key), 0)  # noqa: ANN001, ANN201, E704
    def add_event(self, user_id, kind, amount, period_key, ref, reason, now):  # noqa: ANN001, ANN201
        self.events.append(SimpleNamespace(id=next(self._ids), user_id=user_id, kind=kind, amount=amount, period_key=period_key, ref=ref, reason=reason, created_at=now))

    def has_event(self, user_id, kind, ref, reason): return any(e.user_id == user_id and e.kind == kind and e.ref == ref and e.reason == reason for e in self.events)  # noqa: ANN001, ANN201, E704
    def list_events(self, user_id, limit, offset=0): return [e for e in reversed(self.events) if e.user_id == user_id][offset:offset + limit]  # noqa: ANN001, ANN201, E704

    def usage_totals_since(self, since):  # noqa: ANN001, ANN201
        out: dict[str, int] = {}
        for e in self.events:
            if e.created_at >= since:
                out[e.kind] = out.get(e.kind, 0) + e.amount
        return out

    # pagamentos
    def create_payment(self, **fields):  # noqa: ANN003, ANN201
        p = SimpleNamespace(id=uuid.uuid4(), provider_payment_id=None, checkout_url=None, confirmed_at=None, **fields)
        self.payments[p.id] = p
        return p

    def get_payment(self, payment_id): return self.payments.get(payment_id)  # noqa: ANN001, ANN201, E704
    def get_payment_by_reference(self, reference): return next((p for p in self.payments.values() if p.external_reference == reference), None)  # noqa: ANN001, ANN201, E704
    def find_open_payment(self, user_id, plan_slug, method, since): return next((p for p in sorted(self.payments.values(), key=lambda x: x.created_at, reverse=True) if p.user_id == user_id and p.plan_slug == plan_slug and p.method == method and p.status == "pending" and p.created_at >= since), None)  # noqa: ANN001, ANN201, E704

    def list_payments(self, user_id, limit, offset=0, status=None):  # noqa: ANN001, ANN201
        rows = [p for p in sorted(self.payments.values(), key=lambda x: x.created_at, reverse=True) if (user_id is None or p.user_id == user_id) and (status is None or p.status == status)]
        return rows[offset:offset + limit]

    def list_pending_before(self, before): return [p for p in self.payments.values() if p.status == "pending" and p.created_at < before]  # noqa: ANN001, ANN201, E704
    def update_payment(self, payment, fields):  # noqa: ANN001, ANN201
        for k, v in fields.items():
            setattr(payment, k, v)

    def detach_user(self, user_id):  # noqa: ANN001, ANN201
        for p in self.payments.values():
            if p.user_id == user_id:
                p.user_id = None
        self.subs.pop(user_id, None)

    def sum_approved_since(self, since): return sum(p.amount_cents for p in self.payments.values() if p.status == "approved" and p.confirmed_at and p.confirmed_at >= since)  # noqa: ANN001, ANN201, E704
    def record_webhook(self, provider, event_key, payload, now):  # noqa: ANN001, ANN201
        key = (provider, event_key)
        if key in self.webhooks:
            return False
        self.webhooks.add(key)
        return True


class FakeGateway:
    """Provedor falso: o teste decide o que o "provedor" diz sobre cada pagamento. Assinatura HMAC como a do Mercado Pago."""

    name = "fake"
    SECRET = "segredo-do-teste"

    def __init__(self) -> None:
        self.checkouts: list[dict] = []
        self.remote: dict[str, PaymentInfo] = {}  # id do provedor -> o que ele responde
        self.fail_checkout = False
        self.fail_fetch = False

    def create_checkout(self, *, payment_id, email, title, amount_cents, method, return_url, notification_url):  # noqa: ANN001, ANN201
        if self.fail_checkout:
            raise GatewayError("fora do ar")
        self.checkouts.append({"payment_id": payment_id, "email": email, "amount_cents": amount_cents, "method": method, "title": title, "notification_url": notification_url, "return_url": return_url})
        return Checkout(url=f"https://pagamento.exemplo/checkout/{payment_id}", provider_ref=f"pref-{payment_id[:6]}")

    def sign(self, data_id: str, request_id: str = "req-1", ts: str = "1700000000") -> dict[str, str]:
        manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{ts};"
        return {"x-signature": f"ts={ts},v1={hmac.new(self.SECRET.encode(), manifest.encode(), hashlib.sha256).hexdigest()}", "x-request-id": request_id}

    def verify_webhook(self, headers: Mapping[str, str], query: Mapping[str, str], body: bytes) -> WebhookNotification:
        h = {k.lower(): v for k, v in headers.items()}
        parts = dict(p.split("=", 1) for p in h.get("x-signature", "").split(",") if "=" in p)
        payload = json.loads(body.decode() or "{}") if body else {}
        data_id = str(query.get("data.id") or (payload.get("data") or {}).get("id") or "")
        manifest = f"id:{data_id.lower()};request-id:{h.get('x-request-id', '')};ts:{parts.get('ts', '')};"
        if not hmac.compare_digest(hmac.new(self.SECRET.encode(), manifest.encode(), hashlib.sha256).hexdigest(), parts.get("v1", "")):
            raise InvalidWebhook("assinatura inválida")
        return WebhookNotification("payment" if (query.get("type") or payload.get("type")) == "payment" else "other", data_id, h.get("x-request-id", ""))

    def fetch_payment(self, provider_payment_id):  # noqa: ANN001, ANN201
        if self.fail_fetch:
            raise GatewayError("fora do ar")
        if provider_payment_id not in self.remote:
            raise GatewayError("pagamento inexistente")
        return self.remote[provider_payment_id]

    def find_payments(self, external_reference):  # noqa: ANN001, ANN201
        return [i for i in self.remote.values() if i.external_reference == external_reference]


class FakeReferences:
    def __init__(self) -> None:
        self.items: dict[Any, Any] = {}

    def add(self, **fields):  # noqa: ANN003, ANN201
        r = SimpleNamespace(id=uuid.uuid4(), **fields)
        self.items[r.id] = r
        return r

    def get(self, ref_id): return self.items.get(ref_id)  # noqa: ANN001, ANN201, E704
    def list_for_project(self, project_id): return sorted((r for r in self.items.values() if r.project_id == project_id), key=lambda r: r.created_at, reverse=True)  # noqa: ANN001, ANN201, E704
    def count_for_project(self, project_id): return len(self.list_for_project(project_id))  # noqa: ANN001, ANN201, E704
    def keys_for_project(self, project_id): return [k for r in self.list_for_project(project_id) for k in (r.storage_key, getattr(r, "source_key", None)) if k]  # noqa: ANN001, ANN201, E704
    def find_done_by_hash(self, owner_id, sha256): return next((r for r in sorted(self.items.values(), key=lambda r: r.created_at, reverse=True) if r.owner_id == owner_id and getattr(r, "sha256", None) == sha256 and getattr(r, "status", "done") == "done"), None)  # noqa: ANN001, ANN201, E501, E704
    def stale_running(self, before): return [r for r in self.items.values() if getattr(r, "status", "done") in ("queued", "running") and r.updated_at is not None and r.updated_at < before]  # noqa: ANN001, ANN201, E704
    def delete(self, ref): self.items.pop(ref.id, None)  # noqa: ANN001, ANN201, E704
    def total_bytes(self, owner_id): return sum(r.size_bytes for r in self.items.values() if r.owner_id == owner_id)  # noqa: ANN001, ANN201, E704
