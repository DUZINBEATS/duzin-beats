"""Porta de pagamento + adaptador do Mercado Pago (Checkout Pro: Pix e cartão).

STATUS: o adaptador do Mercado Pago foi escrito conforme a documentação pública, mas NUNCA foi executado contra o
sandbox/produção do Mercado Pago (sem rede e sem credenciais no ambiente de construção). A verificação de assinatura e o
mapeamento de status têm testes unitários com dados sintéticos. Valide no sandbox antes de vender.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal
from typing import Any, Mapping, Protocol


class GatewayError(Exception):
    """Falha ao falar com o provedor (rede, credencial, resposta inesperada)."""


class InvalidWebhook(Exception):
    """Notificação sem assinatura válida."""


@dataclass(frozen=True)
class Checkout:
    url: str
    provider_ref: str | None = None


@dataclass(frozen=True)
class PaymentInfo:
    provider_payment_id: str
    external_reference: str
    status: str  # pending | approved | rejected | cancelled | refunded
    amount_cents: int
    currency: str = "BRL"
    method: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class WebhookNotification:
    kind: str  # payment | other
    data_id: str
    request_id: str


class PaymentGateway(Protocol):
    name: str

    def create_checkout(self, *, payment_id: str, email: str, title: str, amount_cents: int, method: str, return_url: str, notification_url: str) -> Checkout: ...
    def verify_webhook(self, headers: Mapping[str, str], query: Mapping[str, str], body: bytes) -> WebhookNotification: ...
    def fetch_payment(self, provider_payment_id: str) -> PaymentInfo: ...
    def find_payments(self, external_reference: str) -> list[PaymentInfo]: ...


_STATUS = {"approved": "approved", "authorized": "pending", "pending": "pending", "in_process": "pending", "in_mediation": "pending",
           "rejected": "rejected", "cancelled": "cancelled", "refunded": "refunded", "charged_back": "refunded"}


def cents(amount: Any) -> int:
    return int((Decimal(str(amount)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


class MercadoPagoGateway:
    name = "mercadopago"
    API = "https://api.mercadopago.com"

    def __init__(self, access_token: str, webhook_secret: str, timeout_s: float = 15.0) -> None:
        self._token, self._secret, self._timeout = access_token, webhook_secret.encode(), timeout_s

    # ------------------------------------------------------------------ HTTP
    def _call(self, method: str, path: str, payload: dict | None = None, idempotency_key: str | None = None) -> dict:
        headers = {"Authorization": f"Bearer {self._token}", "Content-Type": "application/json", "Accept": "application/json"}
        if idempotency_key:
            headers["X-Idempotency-Key"] = idempotency_key
        req = urllib.request.Request(self.API + path, method=method, headers=headers, data=json.dumps(payload).encode() if payload is not None else None)
        try:
            with urllib.request.urlopen(req, timeout=self._timeout) as response:  # noqa: S310 (URL fixa, https)
                return json.loads(response.read().decode() or "{}")
        except urllib.error.HTTPError as exc:
            raise GatewayError(f"Mercado Pago respondeu {exc.code}") from exc
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            raise GatewayError("Não foi possível falar com o Mercado Pago.") from exc

    # ------------------------------------------------------------------ porta
    def create_checkout(self, *, payment_id: str, email: str, title: str, amount_cents: int, method: str, return_url: str, notification_url: str) -> Checkout:
        excluded = [{"id": "credit_card"}, {"id": "debit_card"}, {"id": "ticket"}, {"id": "atm"}] if method == "pix" else [{"id": "bank_transfer"}, {"id": "ticket"}, {"id": "atm"}]
        body = {
            "items": [{"title": title, "quantity": 1, "currency_id": "BRL", "unit_price": amount_cents / 100}],
            "payer": {"email": email},
            "external_reference": payment_id,
            "notification_url": notification_url,
            "back_urls": {"success": return_url, "failure": return_url, "pending": return_url},
            "auto_return": "approved",
            "payment_methods": {"excluded_payment_types": excluded},
            "statement_descriptor": "FABRICADEBEATS",
        }
        data = self._call("POST", "/checkout/preferences", body, idempotency_key=payment_id)
        url = data.get("init_point") if not self._token.startswith("TEST-") else data.get("sandbox_init_point") or data.get("init_point")
        if not url:
            raise GatewayError("Resposta do Mercado Pago sem link de pagamento.")
        return Checkout(url=url, provider_ref=str(data.get("id", "")) or None)

    def verify_webhook(self, headers: Mapping[str, str], query: Mapping[str, str], body: bytes) -> WebhookNotification:
        """Assinatura do Mercado Pago: x-signature = "ts=...,v1=..."; HMAC-SHA256 de "id:{data.id};request-id:{x-request-id};ts:{ts};"."""
        h = {k.lower(): v for k, v in headers.items()}
        signature, request_id = h.get("x-signature", ""), h.get("x-request-id", "")
        parts = dict(p.strip().split("=", 1) for p in signature.split(",") if "=" in p)
        ts, given = parts.get("ts", ""), parts.get("v1", "")
        try:
            payload = json.loads(body.decode() or "{}") if body else {}
        except ValueError:
            payload = {}
        data_id = str(query.get("data.id") or (payload.get("data") or {}).get("id") or "")
        if not (ts and given and request_id and data_id):
            raise InvalidWebhook("assinatura ausente")
        manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{ts};"
        expected = hmac.new(self._secret, manifest.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, given):
            raise InvalidWebhook("assinatura inválida")
        kind = str(query.get("type") or payload.get("type") or payload.get("topic") or "other")
        return WebhookNotification("payment" if kind == "payment" else "other", data_id, request_id)

    @staticmethod
    def _info(data: dict) -> PaymentInfo:
        return PaymentInfo(provider_payment_id=str(data.get("id", "")), external_reference=str(data.get("external_reference") or ""), status=_STATUS.get(str(data.get("status")), "pending"),
                           amount_cents=cents(data.get("transaction_amount", 0)), currency=str(data.get("currency_id") or "BRL"),
                           method="pix" if data.get("payment_method_id") == "pix" else ("card" if data.get("payment_type_id") in ("credit_card", "debit_card") else None), raw={"status": data.get("status"), "status_detail": data.get("status_detail")})

    def fetch_payment(self, provider_payment_id: str) -> PaymentInfo:
        return self._info(self._call("GET", f"/v1/payments/{urllib.parse.quote(provider_payment_id, safe='')}"))

    def find_payments(self, external_reference: str) -> list[PaymentInfo]:
        data = self._call("GET", "/v1/payments/search?external_reference=" + urllib.parse.quote(external_reference, safe=""))
        return [self._info(r) for r in data.get("results", [])]


def sign_mercadopago_webhook(secret: str, data_id: str, request_id: str, ts: str) -> str:
    """Gera o cabeçalho x-signature (usado SÓ nos testes para simular o provedor)."""
    manifest = f"id:{data_id.lower()};request-id:{request_id};ts:{ts};"
    return f"ts={ts},v1={hmac.new(secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()}"
