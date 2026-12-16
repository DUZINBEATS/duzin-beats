"""Acesso a dados de planos, assinaturas, consumo e pagamentos (SQLAlchemy). Sem regra de negócio.

STATUS: escrito, mas NÃO executado neste ambiente (sem SQLAlchemy/PostgreSQL). A bateria de testes de integração
(tests/integration) cobre estes métodos quando houver banco.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.extensions.database import db
from app.models.billing import Payment, Plan, Subscription, UsageCounter, UsageEvent, WebhookEvent


class BillingRepository:
    # ---- planos
    def list_plans(self) -> list[Plan]:
        return list(db.session.execute(select(Plan).order_by(Plan.sort)).scalars())

    def get_plan(self, slug: str) -> Plan | None:
        return db.session.get(Plan, slug)

    def add_plan(self, fields: dict[str, Any]) -> Plan:
        plan = Plan(**fields)
        db.session.add(plan)
        db.session.flush()
        return plan

    def update_plan(self, plan: Plan, fields: dict[str, Any]) -> None:
        for k, v in fields.items():
            setattr(plan, k, v)

    # ---- assinatura
    def get_subscription(self, user_id: uuid.UUID) -> Subscription | None:
        return db.session.execute(select(Subscription).where(Subscription.user_id == user_id)).scalar_one_or_none()

    def save_subscription(self, user_id: uuid.UUID, now: datetime, **fields: Any) -> Subscription:
        sub = self.get_subscription(user_id)
        if sub is None:
            sub = Subscription(user_id=user_id, created_at=now, **fields)
            db.session.add(sub)
        else:
            for k, v in fields.items():
                setattr(sub, k, v)
            sub.updated_at = now
        db.session.flush()
        return sub

    def count_subscriptions(self, now: datetime) -> dict[str, int]:
        rows = db.session.execute(select(Subscription.plan_slug, func.count()).where(Subscription.paid_until > now).group_by(Subscription.plan_slug)).all()
        return {slug: int(n) for slug, n in rows}

    # ---- consumo
    def try_consume(self, user_id: uuid.UUID, kind: str, period_key: str, amount: int, limit: int) -> bool:
        stmt = select(UsageCounter).where(UsageCounter.user_id == user_id, UsageCounter.kind == kind, UsageCounter.period_key == period_key).with_for_update()
        row = db.session.execute(stmt).scalar_one_or_none()
        if row is None:
            try:
                with db.session.begin_nested():
                    db.session.add(UsageCounter(user_id=user_id, kind=kind, period_key=period_key, used=0))
            except IntegrityError:
                pass
            row = db.session.execute(stmt).scalar_one()
        if row.used + amount > limit:
            return False
        row.used += amount
        return True

    def release(self, user_id: uuid.UUID, kind: str, period_key: str, amount: int) -> None:
        row = db.session.execute(select(UsageCounter).where(UsageCounter.user_id == user_id, UsageCounter.kind == kind, UsageCounter.period_key == period_key).with_for_update()).scalar_one_or_none()
        if row is not None:
            row.used = max(0, row.used - amount)

    def adjust(self, user_id: uuid.UUID, kind: str, period_key: str, delta: int) -> None:
        """Soma `delta` ao consumo SEM piso em zero (delta negativo = créditos extras concedidos)."""
        stmt = select(UsageCounter).where(UsageCounter.user_id == user_id, UsageCounter.kind == kind, UsageCounter.period_key == period_key).with_for_update()
        row = db.session.execute(stmt).scalar_one_or_none()
        if row is None:
            try:
                with db.session.begin_nested():
                    db.session.add(UsageCounter(user_id=user_id, kind=kind, period_key=period_key, used=0))
            except IntegrityError:
                pass
            row = db.session.execute(stmt).scalar_one()
        row.used += delta

    def used(self, user_id: uuid.UUID, kind: str, period_key: str) -> int:
        v = db.session.execute(select(UsageCounter.used).where(UsageCounter.user_id == user_id, UsageCounter.kind == kind, UsageCounter.period_key == period_key)).scalar_one_or_none()
        return int(v or 0)

    def add_event(self, user_id: uuid.UUID, kind: str, amount: int, period_key: str, ref: str | None, reason: str, now: datetime) -> None:
        db.session.add(UsageEvent(user_id=user_id, kind=kind, amount=amount, period_key=period_key, ref=ref, reason=reason, created_at=now))

    def has_event(self, user_id: uuid.UUID, kind: str, ref: str, reason: str) -> bool:
        return db.session.execute(select(func.count()).select_from(UsageEvent).where(UsageEvent.user_id == user_id, UsageEvent.kind == kind, UsageEvent.ref == ref, UsageEvent.reason == reason)).scalar_one() > 0

    def list_events(self, user_id: uuid.UUID, limit: int, offset: int = 0) -> list[UsageEvent]:
        return list(db.session.execute(select(UsageEvent).where(UsageEvent.user_id == user_id).order_by(UsageEvent.id.desc()).limit(limit).offset(offset)).scalars())

    def usage_totals_since(self, since: datetime) -> dict[str, int]:
        rows = db.session.execute(select(UsageEvent.kind, func.sum(UsageEvent.amount)).where(UsageEvent.created_at >= since).group_by(UsageEvent.kind)).all()
        return {k: int(v or 0) for k, v in rows}

    # ---- pagamentos
    def create_payment(self, **fields: Any) -> Payment:
        payment = Payment(**fields)
        db.session.add(payment)
        db.session.flush()
        return payment

    def get_payment(self, payment_id: uuid.UUID) -> Payment | None:
        return db.session.get(Payment, payment_id)

    def get_payment_by_reference(self, reference: str) -> Payment | None:
        return db.session.execute(select(Payment).where(Payment.external_reference == reference)).scalar_one_or_none()

    def find_open_payment(self, user_id: uuid.UUID, plan_slug: str, method: str, since: datetime) -> Payment | None:
        return db.session.execute(select(Payment).where(Payment.user_id == user_id, Payment.plan_slug == plan_slug, Payment.method == method, Payment.status == "pending", Payment.created_at >= since).order_by(Payment.created_at.desc())).scalars().first()

    def list_payments(self, user_id: uuid.UUID | None, limit: int, offset: int = 0, status: str | None = None) -> list[Payment]:
        stmt = select(Payment).order_by(Payment.created_at.desc()).limit(limit).offset(offset)
        if user_id is not None:
            stmt = stmt.where(Payment.user_id == user_id)
        if status:
            stmt = stmt.where(Payment.status == status)
        return list(db.session.execute(stmt).scalars())

    def list_pending_before(self, before: datetime) -> list[Payment]:
        return list(db.session.execute(select(Payment).where(Payment.status == "pending", Payment.created_at < before)).scalars())

    def update_payment(self, payment: Payment, fields: dict[str, Any]) -> None:
        for k, v in fields.items():
            setattr(payment, k, v)

    def sum_approved_since(self, since: datetime) -> int:
        return int(db.session.execute(select(func.coalesce(func.sum(Payment.amount_cents), 0)).where(Payment.status == "approved", Payment.confirmed_at >= since)).scalar_one())

    def record_webhook(self, provider: str, event_key: str, payload: dict, now: datetime) -> bool:
        try:
            with db.session.begin_nested():
                db.session.add(WebhookEvent(provider=provider, event_key=event_key[:120], payload=payload, received_at=now))
            return True
        except IntegrityError:
            return False

    def detach_user(self, user_id: uuid.UUID) -> None:
        """Mantém o registro financeiro, sem vínculo com a pessoa (LGPD + obrigação fiscal)."""
        from sqlalchemy import update

        db.session.execute(update(Payment).where(Payment.user_id == user_id).values(user_id=None))
        db.session.flush()
