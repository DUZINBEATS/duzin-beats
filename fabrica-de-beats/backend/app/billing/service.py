"""Regras de planos, créditos, assinatura pré-paga e pagamentos.

Princípios: (1) o servidor decide; (2) pagamento só vale depois de CONFIRMADO no provedor (webhook assinado + consulta
à API do provedor, nunca o corpo da notificação nem o retorno do navegador); (3) tudo idempotente; (4) valor e moeda
conferidos contra o pedido; (5) consumo atômico (sem corrida entre requisições).
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Mapping

from app.billing.gateway import GatewayError, InvalidWebhook, PaymentGateway, PaymentInfo
from app.billing.plans import DEFAULT_PLANS, KIND_LABELS, KINDS, PlanInfo, owner_plan
from app.security.owner import is_owner
from app.errors import AuthenticationError, BadGateway, ConflictError, NotFoundError, PlanLimit, PlanRequired, ServiceUnavailable, ValidationFailed


def _issue(field: str, code: str) -> ValidationFailed:
    return ValidationFailed(details=[{"field": field, "code": code}])


@dataclass
class Standing:
    plan: PlanInfo
    state: str  # free | active | past_due
    subscription: Any
    period_key: str
    period_start: datetime
    period_end: datetime | None
    cancel_at_period_end: bool = False
    next_plan: str | None = None


def plan_dict(p: PlanInfo) -> dict:
    return {"slug": p.slug, "name": p.name, "price_cents": p.price_cents, "period_days": p.period_days, "generations": p.generations, "exports": p.exports, "stems": p.stems,
            "ai_commands": p.ai_commands, "storage_mb": p.storage_mb, "max_projects": p.max_projects, "features": p.features, "sort": p.sort, "regenerations": p.regenerations}


class BillingService:
    def __init__(self, repo: Any, settings: Any, clock: Any, audit: Any, uow: Any, gateway: PaymentGateway | None = None, users: Any = None) -> None:
        self.repo, self.settings, self.clock, self.audit, self.uow, self.gateway, self.users = repo, settings, clock, audit, uow, gateway, users
        self._seeded = False

    # ------------------------------------------------------------------ catálogo
    def _ensure(self) -> None:
        if self._seeded:
            return
        have = {p.slug for p in self.repo.list_plans()}
        for d in DEFAULT_PLANS:
            if d["slug"] not in have:
                self.repo.add_plan({**d, "active": True})
        self.uow.commit()
        self._seeded = True

    @staticmethod
    def _info(row: Any) -> PlanInfo:
        return PlanInfo(slug=row.slug, name=row.name, price_cents=row.price_cents, generations=row.generations, regenerations=row.regenerations, exports=row.exports, stems=row.stems, ai_commands=row.ai_commands,
                        storage_mb=row.storage_mb, max_projects=row.max_projects, features=dict(row.features or {}), sort=row.sort, active=row.active)

    def plans(self, include_inactive: bool = False) -> list[PlanInfo]:
        self._ensure()
        return [self._info(r) for r in self.repo.list_plans() if include_inactive or r.active]

    def plan(self, slug: str) -> PlanInfo:
        self._ensure()
        row = self.repo.get_plan(slug) if isinstance(slug, str) else None
        if row is None:
            raise NotFoundError("Plano não encontrado.", code="plan_not_found")
        return self._info(row)

    # ------------------------------------------------------------------ situação do usuário
    def is_owner(self, user_id: uuid.UUID) -> bool:
        """Modo proprietário: decidido AQUI, no servidor, a partir da conta no banco e de OWNER_EMAIL."""
        return bool(self.users is not None and is_owner(self.users.get(user_id), self.settings))

    def standing(self, user_id: uuid.UUID) -> Standing:
        now = self.clock()
        if self.is_owner(user_id):
            return Standing(owner_plan(), "owner", None, "owner", datetime(now.year, now.month, 1, tzinfo=timezone.utc), None)
        sub = self.repo.get_subscription(user_id)
        if sub is not None and sub.status == "active":
            plan = self.plan(sub.plan_slug)
            span = plan.period_days * 86400
            if now < sub.paid_until:
                idx = int((now - sub.anchor).total_seconds() // span)
                start = sub.anchor + timedelta(days=idx * plan.period_days)
                return Standing(plan, "active", sub, f"sub:{sub.id}:{int(sub.anchor.timestamp())}:{idx}", start, min(start + timedelta(days=plan.period_days), sub.paid_until), sub.cancel_at_period_end, sub.next_plan_slug)
            if now < sub.paid_until + timedelta(days=self.settings.billing_grace_days):  # inadimplência dentro da carência: mantém o plano, SEM novos créditos
                idx = max(0, int((sub.paid_until - sub.anchor).total_seconds() // span) - 1)
                start = sub.anchor + timedelta(days=idx * plan.period_days)
                return Standing(plan, "past_due", sub, f"sub:{sub.id}:{int(sub.anchor.timestamp())}:{idx}", start, sub.paid_until, sub.cancel_at_period_end, sub.next_plan_slug)
        free = self.plan("starter")
        start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
        end = datetime(now.year + (now.month == 12), 1 if now.month == 12 else now.month + 1, 1, tzinfo=timezone.utc)
        return Standing(free, "free", None, f"cal:{now:%Y-%m}", start, end)

    def usage(self, user_id: uuid.UUID) -> dict[str, dict]:
        st = self.standing(user_id)
        out = {}
        for kind in KINDS:
            used, limit = self.repo.used(user_id, kind, st.period_key), st.plan.limit(kind)
            if st.state == "owner":
                out[kind] = {"label": KIND_LABELS[kind], "used": max(0, used), "bonus": 0, "limit": None, "remaining": None, "unlimited": True}
            else:
                out[kind] = {"label": KIND_LABELS[kind], "used": max(0, used), "bonus": max(0, -used), "limit": limit, "remaining": max(0, limit - used), "unlimited": False}
        return out

    # ------------------------------------------------------------------ consumo
    def consume(self, user_id: uuid.UUID, kind: str, ref: str | None = None, amount: int = 1) -> dict | None:
        if not self.settings.plans_enforced:
            return None
        st = self.standing(user_id)
        if st.state == "owner":  # sem cota: só registra o uso (visibilidade nos testes)
            self.repo.adjust(user_id, kind, st.period_key, amount)
            self.repo.add_event(user_id, kind, amount, st.period_key, ref, "owner", self.clock())
            return None
        limit = st.plan.limit(kind)
        if limit <= 0:
            raise PlanRequired(f"{KIND_LABELS[kind]} não estão incluídas no plano {st.plan.name}. Faça upgrade para usar este recurso.", details=[{"field": kind, "code": "plan_required"}])
        if not self.repo.try_consume(user_id, kind, st.period_key, amount, limit):
            used = max(0, self.repo.used(user_id, kind, st.period_key))
            raise PlanLimit(f"Você usou {used} de {limit} em “{KIND_LABELS[kind]}” no plano {st.plan.name} neste ciclo. Os créditos renovam no próximo ciclo ou você pode fazer upgrade.", details=[{"field": kind, "code": "plan_limit", "limit": limit, "used": used}])
        self.repo.add_event(user_id, kind, amount, st.period_key, ref, "use", self.clock())
        return {"kind": kind, "period_key": st.period_key, "amount": amount}

    def refund(self, user_id: uuid.UUID, charge: dict | None, ref: str) -> None:
        """Devolve o crédito de uma operação que FALHOU (uma vez só por operação)."""
        if not charge or self.repo.has_event(user_id, charge["kind"], ref, "refund"):
            return
        self.repo.release(user_id, charge["kind"], charge["period_key"], charge["amount"])
        self.repo.add_event(user_id, charge["kind"], -charge["amount"], charge["period_key"], ref, "refund", self.clock())

    def require_feature(self, user_id: uuid.UUID, feature: str, message: str) -> None:
        if self.settings.plans_enforced and not self.standing(user_id).plan.has(feature):
            raise PlanRequired(message, details=[{"field": feature, "code": "plan_required"}])

    def max_projects(self, user_id: uuid.UUID) -> int:
        return self.standing(user_id).plan.max_projects if self.settings.plans_enforced else self.settings.max_projects

    def storage_limit_bytes(self, user_id: uuid.UUID) -> int:
        return self.standing(user_id).plan.storage_mb * 1024 * 1024 if self.settings.plans_enforced else self.settings.max_sample_total_bytes

    def has_feature(self, user_id: uuid.UUID, feature: str) -> bool:
        return (not self.settings.plans_enforced) or self.standing(user_id).plan.has(feature)

    # ------------------------------------------------------------------ visão para a interface
    def subscription_view(self, user_id: uuid.UUID) -> dict:
        st = self.standing(user_id)
        sub = st.subscription
        return {"owner": st.state == "owner", "plan": plan_dict(st.plan), "state": st.state, "period_start": st.period_start, "period_end": st.period_end, "paid_until": sub.paid_until if sub else None,
                "cancel_at_period_end": st.cancel_at_period_end, "next_plan": st.next_plan, "usage": self.usage(user_id), "payments_enabled": self.gateway is not None, "enforced": self.settings.plans_enforced}

    # ------------------------------------------------------------------ compra
    def _log(self, event: str, actor: uuid.UUID | None, *, target_id: Any = None, outcome: str = "success", details: dict | None = None, ctx: Any = None) -> None:
        self.audit.record(event, outcome=outcome, actor_id=actor, target_type="payment", target_id=str(target_id) if target_id else None,
                          ip=getattr(ctx, "ip", None), user_agent=getattr(ctx, "user_agent", None), request_id=getattr(ctx, "request_id", None), details=details)

    def _proration_credit(self, user_id: uuid.UUID, target: PlanInfo, now: datetime) -> int:
        st = self.standing(user_id)
        if st.state != "active" or st.plan.slug == target.slug or st.plan.price_cents <= 0:
            return 0
        if target.price_cents < st.plan.price_cents:
            raise ConflictError("Para mudar para um plano mais barato, agende a troca para o fim do ciclo atual.", code="use_scheduled_downgrade")
        remaining = max(0.0, (st.subscription.paid_until - now).total_seconds())
        return int(st.plan.price_cents * min(1.0, remaining / (st.plan.period_days * 86400)))

    def start_checkout(self, user_id: uuid.UUID, email: str, plan_slug: Any, method: Any, ctx: Any = None) -> dict:
        if method not in ("pix", "card"):
            raise _issue("method", "method_invalid")
        plan = self.plan(plan_slug)
        if not plan.active or plan.price_cents <= 0:
            raise _issue("plan", "plan_not_purchasable")
        if self.is_owner(user_id):
            raise ConflictError("Esta é a conta do proprietário: já tem acesso completo e ilimitado, sem assinatura.", code="owner_account")
        if self.gateway is None:
            raise ServiceUnavailable("Os pagamentos ainda não foram configurados neste servidor.", code="payments_not_configured")
        now = self.clock()
        existing = self.repo.find_open_payment(user_id, plan.slug, method, now - timedelta(minutes=30))
        if existing is not None and existing.checkout_url:  # proteção contra cobrança duplicada: reaproveita o pedido aberto
            return self.payment_view(existing)
        amount = plan.price_cents - self._proration_credit(user_id, plan, now)
        reference = uuid.uuid4().hex
        payment = self.repo.create_payment(user_id=user_id, plan_slug=plan.slug, provider=self.gateway.name, external_reference=reference, amount_cents=amount, currency="BRL", method=method, status="pending", detail={}, created_at=now)
        self.uow.commit()  # grava ANTES de falar com o provedor: o webhook precisa encontrar o pedido
        try:
            checkout = self.gateway.create_checkout(payment_id=reference, email=email, title=f"Fábrica de Beats — plano {plan.name} (30 dias)", amount_cents=amount, method=method,
                                                    return_url=f"{self.settings.frontend_base_url}/account?payment={payment.id}", notification_url=f"{self.settings.api_public_url}/api/v1/billing/webhooks/{self.gateway.name}")
        except GatewayError as exc:
            self.repo.update_payment(payment, {"status": "cancelled", "detail": {"error": "gateway"}})
            self.uow.commit()
            raise BadGateway() from exc
        self.repo.update_payment(payment, {"checkout_url": checkout.url, "detail": {"provider_ref": checkout.provider_ref}})
        self._log("billing.checkout.created", user_id, target_id=payment.id, details={"plan": plan.slug, "method": method, "amount_cents": amount}, ctx=ctx)
        self.uow.commit()
        return self.payment_view(payment)

    @staticmethod
    def payment_view(p: Any) -> dict:
        return {"id": str(p.id), "plan": p.plan_slug, "status": p.status, "method": p.method, "amount_cents": p.amount_cents, "currency": p.currency, "checkout_url": p.checkout_url if p.status == "pending" else None,
                "created_at": p.created_at, "confirmed_at": p.confirmed_at}

    def payments(self, user_id: uuid.UUID, limit: int = 50) -> list[dict]:
        return [self.payment_view(p) for p in self.repo.list_payments(user_id, limit)]

    def payment_status(self, user_id: uuid.UUID, payment_id: uuid.UUID) -> dict:
        p = self.repo.get_payment(payment_id)
        if p is None or p.user_id != user_id:
            raise NotFoundError("Pagamento não encontrado.")
        if p.status == "pending" and self.gateway is not None and (self.clock() - p.created_at).total_seconds() > 15:
            try:  # confirma NO PROVEDOR (nunca pelo que o navegador diz) caso o webhook ainda não tenha chegado
                for info in self.gateway.find_payments(p.external_reference):
                    self._apply_payment(info)
                    break
            except GatewayError:
                pass
            p = self.repo.get_payment(payment_id)
        return self.payment_view(p)

    # ------------------------------------------------------------------ confirmação
    def handle_webhook(self, headers: Mapping[str, str], query: Mapping[str, str], body: bytes, ctx: Any = None) -> dict:
        if self.gateway is None:
            raise ServiceUnavailable("Pagamentos não configurados.", code="payments_not_configured")
        try:
            note = self.gateway.verify_webhook(headers, query, body)
        except InvalidWebhook as exc:
            self._log("billing.webhook", None, outcome="denied", details={"reason": str(exc)}, ctx=ctx)
            self.uow.commit()
            raise AuthenticationError("Assinatura da notificação inválida.", code="invalid_signature") from exc
        fresh = self.repo.record_webhook(self.gateway.name, f"{note.kind}:{note.data_id}:{note.request_id}", {"kind": note.kind, "data_id": note.data_id}, self.clock())
        self.uow.commit()
        if note.kind != "payment":
            return {"ignored": True}
        try:
            info = self.gateway.fetch_payment(note.data_id)  # a verdade vem da API do provedor, não do corpo recebido
        except GatewayError as exc:
            raise BadGateway() from exc  # o provedor tenta de novo
        result = self._apply_payment(info, ctx)
        return {**result, "duplicate": not fresh}

    def _apply_payment(self, info: PaymentInfo, ctx: Any = None) -> dict:
        payment = self.repo.get_payment_by_reference(info.external_reference)
        if payment is None:
            self._log("billing.payment.unknown", None, outcome="denied", details={"provider_payment_id": info.provider_payment_id}, ctx=ctx)
            self.uow.commit()
            return {"result": "unknown_reference"}
        now = self.clock()
        if info.status == "approved":
            if payment.status == "approved":
                return {"result": "already_approved"}
            if info.amount_cents != payment.amount_cents or info.currency != payment.currency:
                self.repo.update_payment(payment, {"status": "mismatch", "provider_payment_id": info.provider_payment_id, "detail": {**payment.detail, "expected": payment.amount_cents, "received": info.amount_cents}})
                self._log("billing.payment.mismatch", payment.user_id, target_id=payment.id, outcome="denied", details={"expected": payment.amount_cents, "received": info.amount_cents}, ctx=ctx)
                self.uow.commit()
                return {"result": "amount_mismatch"}
            self.repo.update_payment(payment, {"status": "approved", "provider_payment_id": info.provider_payment_id, "confirmed_at": now})
            self._activate(payment.user_id, payment.plan_slug, now, provider=payment.provider)
            self._log("billing.payment.approved", payment.user_id, target_id=payment.id, details={"plan": payment.plan_slug, "amount_cents": payment.amount_cents}, ctx=ctx)
            self.uow.commit()
            return {"result": "approved"}
        if info.status == "refunded" and payment.status == "approved":
            self.repo.update_payment(payment, {"status": "refunded"})
            self._revoke(payment.user_id, now)
            self._log("billing.payment.refunded", payment.user_id, target_id=payment.id, ctx=ctx)
            self.uow.commit()
            return {"result": "refunded"}
        if info.status in ("rejected", "cancelled") and payment.status == "pending":
            self.repo.update_payment(payment, {"status": info.status, "provider_payment_id": info.provider_payment_id or payment.provider_payment_id})
            self._log(f"billing.payment.{info.status}", payment.user_id, target_id=payment.id, outcome="failure", ctx=ctx)
            self.uow.commit()
            return {"result": info.status}
        return {"result": "pending"}

    def _activate(self, user_id: uuid.UUID, plan_slug: str, now: datetime, *, provider: str, days: int | None = None) -> None:
        plan, sub = self.plan(plan_slug), self.repo.get_subscription(user_id)
        period = timedelta(days=days or plan.period_days)
        if sub is not None and sub.status == "active" and now < sub.paid_until and sub.plan_slug == plan_slug:  # renovação antecipada: soma ao fim atual
            anchor, paid_until = sub.anchor, sub.paid_until + period
        else:  # assinatura nova, retorno após vencer ou upgrade: novo ciclo de créditos a partir de agora
            anchor, paid_until = now, now + period
        self.repo.save_subscription(user_id, now, plan_slug=plan_slug, status="active", anchor=anchor, paid_until=paid_until, cancel_at_period_end=False, next_plan_slug=None, provider=provider)

    def _revoke(self, user_id: uuid.UUID, now: datetime) -> None:
        sub = self.repo.get_subscription(user_id)
        if sub is not None:
            self.repo.save_subscription(user_id, now, paid_until=now, status="canceled")

    # ------------------------------------------------------------------ gerenciar assinatura
    def cancel(self, user_id: uuid.UUID, ctx: Any = None) -> dict:
        st = self.standing(user_id)
        if st.subscription is None:
            raise ConflictError("Você está no plano gratuito.", code="no_subscription")
        self.repo.save_subscription(user_id, self.clock(), cancel_at_period_end=True, next_plan_slug=None)
        self._log("billing.subscription.cancel", user_id, ctx=ctx)
        self.uow.commit()
        return self.subscription_view(user_id)

    def resume(self, user_id: uuid.UUID, ctx: Any = None) -> dict:
        if self.standing(user_id).subscription is None:
            raise ConflictError("Você está no plano gratuito.", code="no_subscription")
        self.repo.save_subscription(user_id, self.clock(), cancel_at_period_end=False)
        self._log("billing.subscription.resume", user_id, ctx=ctx)
        self.uow.commit()
        return self.subscription_view(user_id)

    def schedule_downgrade(self, user_id: uuid.UUID, plan_slug: Any, ctx: Any = None) -> dict:
        st, target = self.standing(user_id), self.plan(plan_slug)
        if st.state != "active" or target.price_cents >= st.plan.price_cents:
            raise ConflictError("Só é possível agendar a troca para um plano mais barato durante uma assinatura ativa.", code="downgrade_invalid")
        self.repo.save_subscription(user_id, self.clock(), next_plan_slug=target.slug, cancel_at_period_end=False)
        self._log("billing.subscription.downgrade_scheduled", user_id, details={"to": target.slug}, ctx=ctx)
        self.uow.commit()
        return self.subscription_view(user_id)

    # ------------------------------------------------------------------ operação
    def reconcile(self, older_than_minutes: int = 10) -> dict:
        """Confere no provedor os pagamentos que ficaram pendentes (webhook perdido). Pode rodar a cada 10 min (flask billing-reconcile)."""
        if self.gateway is None:
            raise ServiceUnavailable("Pagamentos não configurados.", code="payments_not_configured")
        now, stats = self.clock(), {"checked": 0, "updated": 0, "expired": 0, "errors": 0}
        for p in self.repo.list_pending_before(now - timedelta(minutes=older_than_minutes)):
            stats["checked"] += 1
            try:
                infos = self.gateway.find_payments(p.external_reference)
            except GatewayError:
                stats["errors"] += 1
                continue
            hit = next((i for i in infos if i.status == "approved"), infos[0] if infos else None)
            if hit is not None and hit.status != "pending":
                self._apply_payment(hit)
                stats["updated"] += 1
            elif now - p.created_at > timedelta(hours=24):
                self.repo.update_payment(p, {"status": "expired"})
                stats["expired"] += 1
        self.uow.commit()
        return stats

    # ------------------------------------------------------------------ administração
    def admin_grant_plan(self, admin_id: uuid.UUID, user_id: uuid.UUID, plan_slug: Any, days: Any, reason: Any, ctx: Any = None) -> dict:
        if not isinstance(days, int) or isinstance(days, bool) or not 1 <= days <= 365:
            raise _issue("days", "days_invalid")
        if not isinstance(reason, str) or len(reason.strip()) < 3:
            raise _issue("reason", "reason_required")
        plan = self.plan(plan_slug)
        self._activate(user_id, plan.slug, self.clock(), provider="admin", days=days)
        self.audit.record("admin.subscription.grant", outcome="success", actor_id=admin_id, target_type="user", target_id=str(user_id), ip=getattr(ctx, "ip", None), user_agent=getattr(ctx, "user_agent", None),
                          request_id=getattr(ctx, "request_id", None), details={"plan": plan.slug, "days": days, "reason": reason.strip()[:200]})
        self.uow.commit()
        return self.subscription_view(user_id)

    def admin_adjust_credits(self, admin_id: uuid.UUID, user_id: uuid.UUID, kind: Any, amount: Any, reason: Any, ctx: Any = None) -> dict:
        if kind not in KINDS:
            raise _issue("kind", "kind_invalid")
        if not isinstance(amount, int) or isinstance(amount, bool) or not -1000 <= amount <= 1000 or amount == 0:
            raise _issue("amount", "amount_invalid")
        if not isinstance(reason, str) or len(reason.strip()) < 3:
            raise _issue("reason", "reason_required")
        st = self.standing(user_id)
        self.repo.adjust(user_id, kind, st.period_key, -amount)  # amount > 0 concede créditos
        self.repo.add_event(user_id, kind, -amount, st.period_key, None, "admin_grant", self.clock())
        self.audit.record("admin.credits.adjust", outcome="success", actor_id=admin_id, target_type="user", target_id=str(user_id), ip=getattr(ctx, "ip", None), user_agent=getattr(ctx, "user_agent", None),
                          request_id=getattr(ctx, "request_id", None), details={"kind": kind, "amount": amount, "reason": reason.strip()[:200]})
        self.uow.commit()
        return self.subscription_view(user_id)

    def update_plan_limits(self, admin_id: uuid.UUID, slug: str, fields: dict, ctx: Any = None) -> PlanInfo:
        self._ensure()
        row = self.repo.get_plan(slug)
        if row is None:
            raise NotFoundError("Plano não encontrado.", code="plan_not_found")
        allowed = {"name": str, "price_cents": int, "generations": int, "regenerations": int, "exports": int, "stems": int, "ai_commands": int, "storage_mb": int, "max_projects": int, "active": bool}
        clean: dict[str, Any] = {}
        for k, v in fields.items():
            if k == "features" and isinstance(v, dict) and all(isinstance(x, bool) for x in v.values()):
                clean[k] = {**(row.features or {}), **v}
            elif k in allowed and isinstance(v, allowed[k]) and (allowed[k] is not int or (not isinstance(v, bool) and 0 <= v <= 10_000_000)):
                clean[k] = v
            else:
                raise _issue(k, "field_invalid")
        if slug == "starter" and clean.get("price_cents", 0) != 0:
            raise _issue("price_cents", "starter_is_free")
        self.repo.update_plan(row, clean)
        self.audit.record("admin.plan.update", outcome="success", actor_id=admin_id, target_type="plan", target_id=slug, ip=getattr(ctx, "ip", None), user_agent=getattr(ctx, "user_agent", None),
                          request_id=getattr(ctx, "request_id", None), details={"fields": sorted(clean)})
        self.uow.commit()
        return self._info(row)
