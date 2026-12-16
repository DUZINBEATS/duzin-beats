"""Planos, créditos, assinatura e pagamentos: limites verificados no SERVIDOR, webhook assinado, idempotência, valor conferido."""
from __future__ import annotations

import tempfile
import unittest
import uuid
from dataclasses import replace
from datetime import timedelta
from pathlib import Path
from unittest import mock

from app.billing.gateway import MercadoPagoGateway, PaymentInfo, cents, sign_mercadopago_webhook
from app.config.settings import RateRule, Settings, validate_production
from tests.api_scenarios import HIGH_REGISTER, ApiScenarios
from tests.fakes import build_fake_app
from tests.studio_scenarios import StudioScenarios

DAY = 86400


def helpers_only(cls):  # noqa: ANN001, ANN201
    """Reaproveita os ajudantes de ApiScenarios/StudioScenarios sem reexecutar os testes deles nesta configuração."""
    for base in (ApiScenarios, StudioScenarios):
        for name in dir(base):
            if name.startswith("test_") and name not in cls.__dict__:
                setattr(cls, name, None)
    return cls


@helpers_only
class BillingTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER, plans_enforced=True, payments_provider="fake", api_public_url="https://api.exemplo.com", owner_email="adm@exemplo.com")
        self.client, self.mail, self.gw, self.repo, self.clock = self.app.test_client(), self.app.env_.mail, self.app.gateway, self.app.billing_repo, self.app.env_.clock

    def tearDown(self):
        self.tmp.cleanup()

    def audit_entries(self):
        return [e.__dict__ for e in self.app.env_.sink.entries]

    # ------------------------------------------------------------------ ajudantes
    def user_id(self, email="ana@exemplo.com"):
        return self.app.env_.users.get_by_email(email).id

    def sub(self, token):  # noqa: ANN001
        r = self.api("get", "/api/v1/billing/subscription", token)
        self.assertEqual(r.status_code, 200, self.txt(r))
        return r.get_json()

    def checkout(self, token, plan="pro", method="pix", expect=201):  # noqa: ANN001
        r = self.api("post", "/api/v1/billing/checkout", token, {"plan": plan, "method": method})
        self.assertEqual(r.status_code, expect, self.txt(r))
        return r.get_json()["payment"] if expect == 201 else r.get_json()

    def provider_says(self, payment_id, status="approved", amount=None, provider_id=None):  # noqa: ANN001
        p = self.repo.payments[uuid.UUID(payment_id)]
        pid = provider_id or f"mp-{payment_id[:8]}"
        self.gw.remote[pid] = PaymentInfo(provider_payment_id=pid, external_reference=p.external_reference, status=status, amount_cents=p.amount_cents if amount is None else amount)
        return pid

    def webhook(self, provider_id, request_id="r1", signed=True, kind="payment"):  # noqa: ANN001
        headers = self.gw.sign(provider_id, request_id) if signed else {"x-signature": "ts=1,v1=00", "x-request-id": request_id}
        return self.client.post(f"/api/v1/billing/webhooks/fake?type={kind}&data.id={provider_id}", headers=headers, data=b"")

    def pay(self, token, plan="pro", method="pix", amount=None, request_id="r1"):  # noqa: ANN001
        payment = self.checkout(token, plan, method)
        pid = self.provider_says(payment["id"], "approved", amount)
        r = self.webhook(pid, request_id)
        self.assertEqual(r.status_code, 200, self.txt(r))
        return payment, r.get_json()

    def make_admin(self, email="adm@exemplo.com"):  # noqa: ANN001
        return self.new_account("adm", email)  # o e-mail do proprietário (OWNER_EMAIL) é o único que vira administrador

    # ------------------------------------------------------------------ catálogo
    def test_plans_are_public_and_follow_the_proposal(self):
        r = self.client.get("/api/v1/billing/plans")
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        plans = {p["slug"]: p for p in data["plans"]}
        self.assertEqual([plans[s]["price_cents"] for s in ("starter", "pro", "studio")], [0, 2990, 5990])
        for field, expected in (("generations", [3, 5, 10]), ("regenerations", [3, 10, 20]), ("exports", [0, 30, 80]), ("stems", [0, 5, 15]), ("ai_commands", [0, 50, 100])):
            self.assertEqual([plans[s][field] for s in ("starter", "pro", "studio")], expected, field)
        self.assertTrue(plans["studio"]["features"]["ai_voice"] and plans["studio"]["features"]["ai_text"] and plans["studio"]["features"]["priority_queue"])
        self.assertTrue(plans["pro"]["features"]["ai_text"])
        self.assertFalse(plans["pro"]["features"]["ai_voice"])  # voz só no Studio
        self.assertFalse(plans["starter"]["features"]["ai_text"])
        self.assertNotIn("owner", plans)  # o plano do proprietário nunca é listado nem vendável
        self.assertTrue(data["payments_enabled"])
        self.assertIn("hipótese", data["notice"])

    # ------------------------------------------------------------------ limites no servidor
    def test_starter_limits_are_enforced_by_the_server(self):
        token = self.new_account()
        project = self.new_project(token)
        for _ in range(3):
            self.assertEqual(self.generate(token, project["id"])["status"], "succeeded")
        r = self.api("post", f"/api/v1/projects/{project['id']}/generations", token, {"style": "funk", "bars": 4})
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (403, "plan_limit"))
        detail = r.get_json()["error"]["details"][0]
        self.assertEqual((detail["limit"], detail["used"]), (3, 3))
        usage = self.sub(token)["usage"]["generation"]
        self.assertEqual((usage["used"], usage["limit"], usage["remaining"]), (3, 3, 0))
        box_id = self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"][0]["id"]
        for fmt in ("wav", "midi", "mp3", "stems"):
            e = self.api("post", f"/api/v1/beat-boxes/{box_id}/export", token, {"format": fmt})
            self.assertEqual((e.status_code, e.get_json()["error"]["code"]), (403, "plan_required"), fmt)
        from tests.studio_scenarios import make_wav

        sample = self.upload(token, make_wav())
        self.assertEqual((sample.status_code, sample.get_json()["error"]["code"]), (403, "plan_required"))  # importar samples exige Pro
        for i in range(4):
            self.assertEqual(self.api("post", "/api/v1/projects", token, {"name": f"P{i}"}).status_code, 201)
        box_id = self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"][0]["id"]
        for _ in range(3):
            self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{box_id}/regenerate", token, {}).status_code, 200)
        blocked = self.api("post", f"/api/v1/beat-boxes/{box_id}/regenerate", token, {})
        self.assertEqual((blocked.status_code, blocked.get_json()["error"]["code"]), (403, "plan_limit"))  # nova versão de caixa também tem cota
        self.assertEqual(self.sub(token)["usage"]["regeneration"]["used"], 3)
        full = self.api("post", "/api/v1/projects", token, {"name": "P5"})
        self.assertEqual((full.status_code, full.get_json()["error"]["code"]), (409, "project_limit"))  # Starter: 5 projetos

    def test_failed_generation_gives_the_credit_back(self):
        token = self.new_account()
        project = self.new_project(token)
        with mock.patch("app.services.studio.generate_beat_boxes", side_effect=RuntimeError("falha simulada")):
            r = self.api("post", f"/api/v1/projects/{project['id']}/generations", token, {"style": "funk", "bars": 4})
            job = self.wait_job(token, r.get_json()["generation"]["id"])
        self.assertEqual(job["status"], "failed")
        self.assertEqual(self.sub(token)["usage"]["generation"]["used"], 0)  # crédito devolvido
        self.assertEqual([e.reason for e in self.repo.events if e.kind == "generation"], ["use", "refund"])
        self.assertEqual(self.generate(token, project["id"])["status"], "succeeded")

    def test_failed_box_regeneration_gives_the_credit_back(self):
        token = self.new_account()
        project = self.new_project(token)
        job = self.generate(token, project["id"])
        box_id = job["boxes"][0]["id"]
        from app.music.generation import GenerationError

        with mock.patch("app.services.studio.regenerate_box", side_effect=GenerationError("boxes_not_distinct", "falhou")):
            r = self.api("post", f"/api/v1/beat-boxes/{box_id}/regenerate", token, {})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(self.sub(token)["usage"]["regeneration"]["used"], 0)

    def test_credit_consumption_is_atomic_under_concurrency(self):
        import threading

        uid, results = self.user_id() if False else uuid.uuid4(), []
        billing = self.app.extensions["fabrica"].billing

        def hit():  # noqa: ANN202
            try:
                billing.consume(uid, "generation")
                results.append("ok")
            except Exception as exc:  # noqa: BLE001
                results.append(type(exc).__name__)

        threads = [threading.Thread(target=hit) for _ in range(12)]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual((results.count("ok"), results.count("PlanLimit")), (3, 9))  # Starter = 3, nunca 4

    # ------------------------------------------------------------------ pagamento
    def test_plan_changes_only_after_the_provider_confirms_a_signed_webhook(self):
        token = self.new_account()
        payment = self.checkout(token, "pro", "pix")
        self.assertEqual((payment["status"], payment["amount_cents"]), ("pending", 2990))
        self.assertTrue(payment["checkout_url"].startswith("https://pagamento.exemplo/checkout/"))
        sent = self.gw.checkouts[0]
        self.assertEqual((sent["amount_cents"], sent["method"], sent["email"]), (2990, "pix", "ana@exemplo.com"))
        self.assertEqual(sent["notification_url"], "https://api.exemplo.com/api/v1/billing/webhooks/fake")
        again = self.checkout(token, "pro", "pix")  # clique duplo / reenvio: NÃO cria outra cobrança
        self.assertEqual((again["id"], len(self.gw.checkouts)), (payment["id"], 1))
        # o navegador "dizer" que pagou não muda nada: a consulta ao provedor continua pendente
        self.clock.advance(60)
        polled = self.api("get", f"/api/v1/billing/payments/{payment['id']}", token).get_json()["payment"]
        self.assertEqual(polled["status"], "pending")
        self.assertEqual(self.sub(token)["plan"]["slug"], "starter")
        pid = self.provider_says(payment["id"])
        forged = self.webhook(pid, signed=False)
        self.assertEqual((forged.status_code, forged.get_json()["error"]["code"]), (401, "invalid_signature"))
        self.assertEqual(self.sub(token)["plan"]["slug"], "starter")
        self.assertIn("billing.webhook", [e["event"] for e in self.audit_entries()])
        real = self.webhook(pid)
        self.assertEqual((real.status_code, real.get_json()["result"]), (200, "approved"))
        s = self.sub(token)
        self.assertEqual((s["plan"]["slug"], s["state"], s["usage"]["generation"]["limit"]), ("pro", "active", 5))
        paid_until = s["paid_until"]
        dup = self.webhook(pid)  # provedor reenviou a mesma notificação
        self.assertEqual((dup.status_code, dup.get_json()["result"], dup.get_json()["duplicate"]), (200, "already_approved", True))
        self.assertEqual(self.sub(token)["paid_until"], paid_until)  # não soma 30 dias duas vezes
        self.assertEqual([p["status"] for p in self.api("get", "/api/v1/billing/payments", token).get_json()["payments"]], ["approved"])
        self.assertIn("billing.payment.approved", [e["event"] for e in self.audit_entries()])

    def test_amount_mismatch_unknown_reference_and_provider_outage_never_activate(self):
        token = self.new_account()
        payment = self.checkout(token, "pro")
        wrong = self.webhook(self.provider_says(payment["id"], "approved", amount=100))
        self.assertEqual(wrong.get_json()["result"], "amount_mismatch")
        self.assertEqual(self.repo.payments[uuid.UUID(payment["id"])].status, "mismatch")
        self.assertEqual(self.sub(token)["plan"]["slug"], "starter")
        self.gw.remote["ghost"] = PaymentInfo("ghost", "referencia-que-nao-existe", "approved", 2990)
        self.assertEqual(self.webhook("ghost").get_json()["result"], "unknown_reference")
        self.gw.fail_fetch = True
        self.assertEqual(self.webhook("mp-x", request_id="r9").status_code, 502)  # provedor fora do ar: devolve erro para ele tentar de novo
        self.gw.fail_fetch = False
        self.assertEqual(self.webhook("mp-x", request_id="r10", kind="merchant_order").get_json(), {"ok": True, "ignored": True})

    def test_rejected_payment_and_refund(self):
        token = self.new_account()
        p1 = self.checkout(token, "pro", "card")
        self.webhook(self.provider_says(p1["id"], "rejected"))
        self.assertEqual((self.repo.payments[uuid.UUID(p1["id"])].status, self.sub(token)["plan"]["slug"]), ("rejected", "starter"))
        p2, _ = self.pay(token, "pro", "pix", request_id="r2")
        self.assertEqual(self.sub(token)["plan"]["slug"], "pro")
        self.webhook(self.provider_says(p2["id"], "refunded"), "r3")  # estorno/chargeback no provedor
        self.assertEqual((self.repo.payments[uuid.UUID(p2["id"])].status, self.sub(token)["plan"]["slug"]), ("refunded", "starter"))

    def test_renewal_extends_upgrade_is_prorated_and_downgrade_is_scheduled(self):
        token = self.new_account()
        self.pay(token, "pro", request_id="a")
        first = self.sub(token)
        self.clock.advance(5 * DAY)
        self.pay(token, "pro", request_id="b")  # renovação antecipada soma 30 dias ao fim atual
        second = self.sub(token)
        self.assertEqual(second["state"], "active")
        self.assertGreater(second["paid_until"], first["paid_until"])
        upgrade = self.checkout(token, "studio", "card")
        self.assertLess(upgrade["amount_cents"], 5990)  # abate o que sobrou do plano atual (proporcional)
        self.assertGreater(upgrade["amount_cents"], 0)
        self.webhook(self.provider_says(upgrade["id"]), "c")
        s = self.sub(token)
        self.assertEqual((s["plan"]["slug"], s["usage"]["generation"]["used"], s["usage"]["generation"]["limit"]), ("studio", 0, 10))
        refused = self.checkout(token, "pro", "pix", expect=409)
        self.assertEqual(refused["error"]["code"], "use_scheduled_downgrade")
        sched = self.api("post", "/api/v1/billing/downgrade", token, {"plan": "pro"}).get_json()
        self.assertEqual(sched["next_plan"], "pro")
        self.assertEqual(self.api("post", "/api/v1/billing/downgrade", token, {"plan": "studio"}).status_code, 409)
        self.assertTrue(self.api("post", "/api/v1/billing/cancel", token).get_json()["cancel_at_period_end"])
        self.assertFalse(self.api("post", "/api/v1/billing/resume", token).get_json()["cancel_at_period_end"])
        free = self.new_account("bia", "bia@exemplo.com", ip="198.51.100.9")
        self.assertEqual(self.api("post", "/api/v1/billing/cancel", free).status_code, 409)  # quem é Starter não tem o que cancelar

    def test_credits_renew_each_cycle_without_accumulating_and_lapse_follows_grace(self):
        token = self.new_account()
        self.pay(token, "pro", request_id="a")
        project = self.new_project(token)
        self.generate(token, project["id"])
        self.assertEqual(self.sub(token)["usage"]["generation"]["used"], 1)
        self.clock.advance(31 * DAY)
        token = self.login().get_json()["access_token"]  # a sessão antiga venceu no relógio simulado
        s = self.sub(token)
        self.assertEqual((s["state"], s["plan"]["slug"]), ("past_due", "pro"))  # carência de 3 dias: mantém o plano, sem créditos novos
        self.assertEqual(s["usage"]["generation"]["used"], 1)
        self.pay(token, "pro", request_id="b")  # renovou: novo ciclo, créditos renovados (sem somar com o ciclo anterior)
        s = self.sub(token)
        self.assertEqual((s["state"], s["usage"]["generation"]["used"], s["usage"]["generation"]["limit"], s["usage"]["generation"]["remaining"]), ("active", 0, 5, 5))
        self.clock.advance(34 * DAY)
        token = self.login().get_json()["access_token"]
        s = self.sub(token)
        self.assertEqual((s["state"], s["plan"]["slug"]), ("free", "starter"))  # passou da carência: volta ao gratuito (dados preservados)
        self.assertEqual(len(self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"]), 4)  # os dados continuam todos lá

    def test_reconciliation_recovers_a_lost_webhook_and_expires_old_unpaid_orders(self):
        token = self.new_account()
        paid = self.checkout(token, "pro", "pix")
        self.provider_says(paid["id"])  # o provedor aprovou, mas a notificação se perdeu
        abandoned = self.checkout(token, "studio", "pix")
        admin = self.make_admin()
        self.assertEqual(self.api("post", "/api/v1/admin/billing/reconcile", admin).get_json()["checked"], 0)  # ainda é muito recente
        self.clock.advance(11 * 60)
        r = self.api("post", "/api/v1/admin/billing/reconcile", admin).get_json()
        self.assertEqual((r["checked"], r["updated"], r["expired"]), (2, 1, 0))
        self.assertEqual(self.sub(token)["plan"]["slug"], "pro")
        self.clock.advance(25 * 3600)
        r = self.api("post", "/api/v1/admin/billing/reconcile", admin).get_json()
        self.assertEqual(r["expired"], 1)
        self.assertEqual(self.repo.payments[uuid.UUID(abandoned["id"])].status, "expired")

    def test_pro_unlocks_exports_and_counts_them(self):
        token = self.new_account()
        project = self.new_project(token)
        job = self.generate(token, project["id"])
        box = job["boxes"][0]["id"]
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{box}/export", token, {"format": "wav"}).status_code, 403)
        self.pay(token, "pro")
        ok = self.api("post", f"/api/v1/beat-boxes/{box}/export", token, {"format": "wav"})
        self.assertEqual((ok.status_code, ok.data[:4]), (200, b"RIFF"))
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{box}/export", token, {"format": "stems"}).status_code, 200)
        usage = self.sub(token)["usage"]
        self.assertEqual((usage["export"]["used"], usage["stems"]["used"]), (2, 1))
        bad = self.api("post", f"/api/v1/beat-boxes/{box}/export", token, {"format": "wav", "options": {"bit_depth": 7}})
        self.assertEqual(bad.status_code, 422)
        self.assertEqual(self.sub(token)["usage"]["export"]["used"], 2)  # pedido inválido não gasta crédito
        other = self.new_account("bia", "bia@exemplo.com", ip="198.51.100.9")
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{box}/export", other, {"format": "wav"}).status_code, 404)  # caixa alheia: 404 antes de cobrar

    # ------------------------------------------------------------------ pagamentos desligados
    def test_without_a_configured_provider_checkout_is_503_and_webhook_is_404(self):
        app = build_fake_app(Path(self.tmp.name) / "b", rate_rules=HIGH_REGISTER, plans_enforced=True)
        self.app, self.client, self.mail = app, app.test_client(), app.env_.mail
        token = self.new_account()
        r = self.api("post", "/api/v1/billing/checkout", token, {"plan": "pro", "method": "pix"})
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (503, "payments_not_configured"))
        self.assertEqual(self.client.post("/api/v1/billing/webhooks/mercadopago", data=b"").status_code, 404)
        self.assertFalse(self.client.get("/api/v1/billing/plans").get_json()["payments_enabled"])

    def test_checkout_validation_and_gateway_failure(self):
        token = self.new_account()
        for body in ({"plan": "starter", "method": "pix"}, {"plan": "ouro", "method": "pix"}, {"plan": "pro", "method": "boleto"}, {"plan": "pro"}, {}):
            self.assertIn(self.api("post", "/api/v1/billing/checkout", token, body).status_code, (404, 422), body)
        self.gw.fail_checkout = True
        r = self.api("post", "/api/v1/billing/checkout", token, {"plan": "pro", "method": "pix"})
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (502, "gateway_error"))
        self.assertEqual([p.status for p in self.repo.payments.values()], ["cancelled"])
        self.gw.fail_checkout = False
        self.assertEqual(self.checkout(token, "pro")["status"], "pending")  # o pedido cancelado não bloqueia uma nova tentativa
        self.assertEqual(self.client.get("/api/v1/billing/subscription").status_code, 401)
        other = self.new_account("bia", "bia@exemplo.com", ip="198.51.100.9")
        pid = next(iter(self.repo.payments))
        self.assertEqual(self.api("get", f"/api/v1/billing/payments/{pid}", other).status_code, 404)  # pagamento alheio

    # ------------------------------------------------------------------ painel administrativo
    def test_admin_area_is_protected_and_every_action_is_audited(self):
        user = self.new_account()
        self.assertEqual(self.api("get", "/api/v1/admin/overview", user).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/admin/overview").status_code, 401)
        admin = self.make_admin()
        ov = self.api("get", "/api/v1/admin/overview", admin).get_json()
        self.assertEqual(ov["users"], 2)
        uid = str(self.user_id())
        listing = self.api("get", "/api/v1/admin/users?query=ana", admin).get_json()["users"]
        self.assertEqual([u["email"] for u in listing], ["ana@exemplo.com"])
        grant = self.api("post", f"/api/v1/admin/users/{uid}/plan", admin, {"plan": "studio", "days": 15, "reason": "parceria de lançamento"})
        self.assertEqual(grant.status_code, 200, self.txt(grant))
        self.assertEqual(self.sub(user)["plan"]["slug"], "studio")
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{uid}/plan", admin, {"plan": "studio", "days": 15, "reason": "x"}).status_code, 422)
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{uid}/plan", admin, {"plan": "studio", "days": 9999, "reason": "teste longo"}).status_code, 422)
        extra = self.api("post", f"/api/v1/admin/users/{uid}/credits", admin, {"kind": "generation", "amount": 5, "reason": "compensação"}).get_json()
        self.assertEqual((extra["usage"]["generation"]["bonus"], extra["usage"]["generation"]["remaining"]), (5, 15))
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{uid}/credits", admin, {"kind": "xx", "amount": 5, "reason": "abc"}).status_code, 422)
        detail = self.api("get", f"/api/v1/admin/users/{uid}", admin).get_json()
        self.assertEqual(detail["subscription"]["plan"]["slug"], "studio")
        updated = self.api("put", "/api/v1/admin/plans/pro", admin, {"generations": 50, "price_cents": 3490})
        self.assertEqual(updated.get_json()["plan"]["generations"], 50)
        self.assertEqual(self.client.get("/api/v1/billing/plans").get_json()["plans"][1]["price_cents"], 3490)
        self.assertEqual(self.api("put", "/api/v1/admin/plans/starter", admin, {"price_cents": 100}).status_code, 422)
        self.assertEqual(self.api("put", "/api/v1/admin/plans/pro", admin, {"generations": -1}).status_code, 422)
        self.assertEqual(self.api("put", "/api/v1/admin/plans/pro", admin, {"cor": "vermelho"}).status_code, 422)
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{self.user_id('adm@exemplo.com')}/status", admin, {"status": "suspended", "reason": "teste"}).status_code, 409)  # nunca a si mesmo
        susp = self.api("post", f"/api/v1/admin/users/{uid}/status", admin, {"status": "suspended", "reason": "fraude comprovada"})
        self.assertEqual(susp.status_code, 200, self.txt(susp))
        self.assertEqual(self.api("get", "/api/v1/billing/subscription", user).status_code, 401)  # sessões encerradas na hora
        self.assertEqual(self.login().status_code, 403)
        self.api("post", f"/api/v1/admin/users/{uid}/status", admin, {"status": "active", "reason": "revisado"})
        self.assertEqual(self.login().status_code, 200)
        events = [e["event"] for e in self.api("get", "/api/v1/admin/audit?prefix=admin.", admin).get_json()["events"]]
        for needed in ("admin.subscription.grant", "admin.credits.adjust", "admin.plan.update", "admin.user.status"):
            self.assertIn(needed, events)
        self.assertEqual(self.api("get", "/api/v1/admin/audit", user).status_code, 401)  # sessão suspensa antes
        self.assertEqual(self.api("get", "/api/v1/admin/generations?status=failed", admin).status_code, 200)
        self.assertEqual(self.api("get", "/api/v1/admin/payments", admin).status_code, 200)


@helpers_only
class AccountPrivacyTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    """LGPD: exportar os dados e excluir a conta de verdade."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER, owner_email="adm@exemplo.com")
        self.client, self.mail = self.app.test_client(), self.app.env_.mail

    def tearDown(self):
        self.tmp.cleanup()

    def audit_entries(self):
        return [e.__dict__ for e in self.app.env_.sink.entries]

    def test_export_has_everything_and_nothing_secret_then_delete_removes_it_all(self):
        import json

        from tests.studio_scenarios import make_wav

        token, project, job = self.setup_generation(style="funk", master_seed=5, bars=4)
        self.assertEqual(self.upload(token, make_wav()).status_code, 201)
        self.api("put", "/api/v1/favorites", token, {"ref": "builtin:kick.deep"})
        r = self.api("get", "/api/v1/users/me/export", token)
        self.assertEqual((r.status_code, r.mimetype), (200, "application/json"))
        self.assertIn("attachment", r.headers["Content-Disposition"])
        data = json.loads(r.data)
        self.assertEqual(data["account"]["email"], "ana@exemplo.com")
        self.assertEqual(len(data["projects"][0]["beat_boxes"]), 4)
        self.assertEqual(len(data["projects"][0]["beat_boxes"][0]["current_document"]["tracks"]) > 3, True)
        self.assertEqual(len(data["samples"]), 1)
        text = r.data.decode()
        for secret in ("password_hash", "refresh", "csrf", "Senha-Muito-Forte-91"):
            self.assertNotIn(secret, text)
        self.assertEqual(data["subscription"]["plan"], "starter")
        box_id = job["boxes"][0]["id"]
        other = self.app.test_client()
        t2 = self.new_account("bia", "bia@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("get", "/api/v1/users/me/export", t2, client=other).get_json() is None, False)
        # exclusão: exige confirmação explícita e a senha
        for body in ({}, {"password": "Senha-Muito-Forte-91"}, {"password": "Senha-Muito-Forte-91", "confirm": "sim"}, {"confirm": "EXCLUIR"}):
            self.assertEqual(self.api("delete", "/api/v1/users/me", token, body).status_code, 422, body)
        wrong = self.api("delete", "/api/v1/users/me", token, {"password": "Errada-Errada-12", "confirm": "EXCLUIR"})
        self.assertEqual((wrong.status_code, wrong.get_json()["error"]["code"]), (403, "invalid_current_password"))
        self.assertEqual(self.box(token, box_id)["id"], box_id)  # nada foi apagado com a senha errada
        self.assertEqual(self.api("delete", "/api/v1/users/me", token, {"password": "Senha-Muito-Forte-91", "confirm": "EXCLUIR"}).status_code, 429)  # limite de tentativas de senha (5 por 15 min)
        self.app.env_.clock.advance(16 * 60)
        ok = self.api("delete", "/api/v1/users/me", token, {"password": "Senha-Muito-Forte-91", "confirm": "EXCLUIR"})
        self.assertEqual((ok.status_code, ok.get_json()), (200, {"deleted": True}))
        self.assertEqual(self.api("get", "/api/v1/projects", token).status_code, 401)  # sessão encerrada
        self.assertEqual(self.login().status_code, 401)  # a conta não existe mais
        self.assertEqual(self.app.env_.users.get_by_email("ana@exemplo.com"), None)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{box_id}", t2, client=other).status_code, 404)
        self.assertEqual(self.api("get", "/api/v1/projects", t2, client=other).get_json()["projects"], [])
        self.assertEqual(list(Path(self.tmp.name, "private").rglob("*.wav")), [])  # arquivos de áudio apagados do armazenamento
        events = [e["event"] for e in self.audit_entries()]
        self.assertIn("account.deleted", events)
        self.assertIn("account.export", events)

    def test_owner_cannot_self_delete_and_payments_are_kept_without_the_person(self):
        owner = self.new_account("adm", "adm@exemplo.com")
        r = self.api("delete", "/api/v1/users/me", owner, {"password": "Senha-Muito-Forte-91", "confirm": "EXCLUIR"})
        self.assertEqual((r.status_code, r.get_json()["error"]["code"]), (403, "admin_protected"))
        ana = self.new_account("ana", "ana@exemplo.com", ip="198.51.100.7")
        uid = self.app.env_.users.get_by_email("ana@exemplo.com").id
        pay = self.app.billing_repo.create_payment(user_id=uid, plan_slug="pro", provider="fake", external_reference="r1", amount_cents=2990, currency="BRL", method="pix", status="approved", detail={}, created_at=self.app.env_.clock())
        self.assertEqual(self.api("delete", "/api/v1/users/me", ana, {"password": "Senha-Muito-Forte-91", "confirm": "EXCLUIR"}).status_code, 200)
        self.assertEqual((pay.user_id, pay.amount_cents, pay.status), (None, 2990, "approved"))  # registro fiscal permanece, sem a pessoa


@helpers_only
class OwnerModeTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    """Um ÚNICO e-mail (OWNER_EMAIL) tem acesso administrativo e Premium ilimitado, decidido no servidor."""

    OWNER = "dono@exemplo.com"

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        rules = {**HIGH_REGISTER, "exports": RateRule(limit=2, window_s=3600)}
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=rules, plans_enforced=True, payments_provider="fake", api_public_url="https://api.exemplo.com", owner_email=self.OWNER, max_boxes_per_project=8)
        self.client, self.mail = self.app.test_client(), self.app.env_.mail

    def tearDown(self):
        self.tmp.cleanup()

    def audit_entries(self):
        return [e.__dict__ for e in self.app.env_.sink.entries]

    def sub(self, token, client=None):  # noqa: ANN001
        return self.api("get", "/api/v1/billing/subscription", token, client=client).get_json()

    def test_owner_is_unlimited_in_everything_while_customers_stay_limited(self):
        from tests.studio_scenarios import make_wav

        owner = self.new_account("dono", self.OWNER)
        s = self.sub(owner)
        self.assertEqual((s["owner"], s["state"], s["plan"]["slug"], s["enforced"]), (True, "owner", "owner", True))
        self.assertTrue(all(line["unlimited"] and line["limit"] is None for line in s["usage"].values()))
        me = self.api("get", "/api/v1/users/me", owner).get_json()["user"]
        self.assertEqual((me["role"], me["is_owner"]), ("admin", True))
        # ---- gerações e Beat Boxes além do plano e do teto por projeto (8 caixas)
        project = self.new_project(owner)
        for _ in range(4):  # Starter pararia na 3ª; o teto de 8 caixas pararia na 3ª também
            self.assertEqual(self.generate(owner, project["id"])["status"], "succeeded")
        boxes = self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", owner).get_json()["beat_boxes"]
        self.assertEqual(len(boxes), 16)
        # ---- nova versão de caixa, importação de sample, projetos, exportações (WAV/MP3/MIDI/stems) sem cota
        box = boxes[0]["id"]
        for _ in range(5):
            self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{box}/regenerate", owner, {}).status_code, 200)
        self.assertEqual(self.upload(owner, make_wav()).status_code, 201)
        for i in range(8):
            self.assertEqual(self.api("post", "/api/v1/projects", owner, {"name": f"P{i}"}).status_code, 201)
        for fmt in ("wav", "midi", "mp3", "stems", "wav"):  # a regra de taxa de exportações é 2 por hora: o proprietário não é limitado
            r = self.api("post", f"/api/v1/beat-boxes/{box}/export", owner, {"format": fmt})
            self.assertEqual(r.status_code, 200, f"{fmt}: {self.txt(r)}")
        used = self.sub(owner)["usage"]
        self.assertGreaterEqual(used["generation"]["used"], 4)
        self.assertGreaterEqual(used["export"]["used"], 5)
        self.assertEqual(self.api("post", "/api/v1/billing/checkout", owner, {"plan": "pro", "method": "pix"}).get_json()["error"]["code"], "owner_account")
        # ---- um cliente comum, no mesmo servidor, continua limitado em tudo
        ana = self.new_account("ana", "ana@exemplo.com", ip="198.51.100.7")
        p2 = self.new_project(ana)
        self.assertEqual(self.generate(ana, p2["id"])["status"], "succeeded")
        self.assertEqual(self.generate(ana, p2["id"])["status"], "succeeded")
        full = self.api("post", f"/api/v1/projects/{p2['id']}/generations", ana, {"style": "funk", "bars": 4})
        self.assertEqual((full.status_code, full.get_json()["error"]["code"]), (409, "box_limit"))
        self.assertEqual(self.upload(ana, make_wav()).status_code, 403)
        ana_box = self.api("get", f"/api/v1/projects/{p2['id']}/beat-boxes", ana).get_json()["beat_boxes"][0]["id"]
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ana_box}/export", ana, {"format": "wav"}).get_json()["error"]["code"], "plan_required")
        # ---- plano concedido pelo proprietário ao cliente: o cliente ainda é limitado pela taxa e pelas cotas do plano
        ana_id = self.app.env_.users.get_by_email("ana@exemplo.com").id
        granted = self.api("post", f"/api/v1/admin/users/{ana_id}/plan", owner, {"plan": "studio", "days": 30, "reason": "teste do plano Studio"})
        self.assertEqual(granted.status_code, 200, self.txt(granted))
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ana_box}/export", ana, {"format": "wav"}).status_code, 200)  # (a tentativa bloqueada antes também conta na taxa: 2 por hora)
        limited = self.api("post", f"/api/v1/beat-boxes/{ana_box}/export", ana, {"format": "wav"})
        self.assertEqual(limited.status_code, 429)  # clientes continuam com teto de taxa; o proprietário não
        self.assertFalse(self.sub(ana)["owner"])

    def test_only_the_exact_verified_active_owner_email_is_owner(self):
        from types import SimpleNamespace

        from app.security.owner import effective_role, is_owner

        s = SimpleNamespace(owner_email=self.OWNER)
        ok = SimpleNamespace(email=self.OWNER, email_verified_at=object(), status="active", role="user")
        self.assertTrue(is_owner(ok, s))
        self.assertEqual(effective_role(ok, s), "admin")
        self.assertTrue(is_owner(SimpleNamespace(email="  Dono@Exemplo.COM ", email_verified_at=object(), status="active", role="user"), s))
        for bad in (dict(email="dono+x@exemplo.com"), dict(email="dono@exemplo.com.br"), dict(email="xdono@exemplo.com"), dict(email=self.OWNER, email_verified_at=None), dict(email=self.OWNER, status="suspended"), dict(email="")):
            user = SimpleNamespace(**{**dict(email=self.OWNER, email_verified_at=object(), status="active", role="user"), **bad})
            self.assertFalse(is_owner(user, s), bad)
        self.assertFalse(is_owner(ok, SimpleNamespace(owner_email="")))  # sem OWNER_EMAIL ninguém é proprietário
        self.assertFalse(is_owner(None, s))

    def test_database_admin_role_gives_nothing_to_anyone_but_the_owner(self):
        ana = self.new_account("ana", "ana@exemplo.com")
        self.app.env_.users.get_by_email("ana@exemplo.com").role = "admin"  # alguém mexeu no banco / promoveu por engano
        self.assertEqual(self.api("get", "/api/v1/admin/overview", ana).status_code, 403)
        self.assertEqual(self.api("get", "/api/v1/admin/users", ana).status_code, 403)
        me = self.api("get", "/api/v1/users/me", ana).get_json()["user"]
        self.assertEqual((me["role"], me["is_owner"]), ("user", False))
        s = self.sub(ana)
        self.assertEqual((s["owner"], s["state"], s["plan"]["slug"]), (False, "free", "starter"))
        self.assertEqual(self.api("get", "/api/v1/admin/overview", self.new_account("dono", self.OWNER, ip="198.51.100.8")).status_code, 200)

    def test_nobody_can_be_made_owner_or_receive_the_owner_plan_through_the_api(self):
        owner = self.new_account("dono", self.OWNER)
        ana = self.new_account("ana", "ana@exemplo.com", ip="198.51.100.7")
        ana_id = self.app.env_.users.get_by_email("ana@exemplo.com").id
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{ana_id}/plan", owner, {"plan": "owner", "days": 30, "reason": "tentativa"}).status_code, 404)
        self.assertEqual(self.api("put", "/api/v1/admin/plans/owner", owner, {"generations": 10}).status_code, 404)
        self.assertEqual(self.api("post", "/api/v1/billing/checkout", ana, {"plan": "owner", "method": "pix"}).status_code, 404)
        self.assertNotIn("owner", [p["slug"] for p in self.client.get("/api/v1/billing/plans").get_json()["plans"]])
        for body in ({"role": "admin"}, {"is_owner": True}, {"owner": True}):
            self.api("patch", "/api/v1/users/me", ana, body)
        self.assertFalse(self.sub(ana)["owner"])
        owner_id = self.app.env_.users.get_by_email(self.OWNER).id
        self.assertEqual(self.api("post", f"/api/v1/admin/users/{owner_id}/status", owner, {"status": "suspended", "reason": "teste"}).status_code, 409)  # proprietário nunca é suspenso
        self.assertEqual(self.api("delete", "/api/v1/users/me", owner, {"password": "Senha-Muito-Forte-91", "confirm": "EXCLUIR"}).status_code, 403)

    def test_registering_the_owner_email_first_gives_no_privilege_until_the_mailbox_is_verified(self):
        client = self.app.test_client()
        r = client.post("/api/v1/auth/register", json={"username": "invasor", "email": self.OWNER, "password": "Cadeado-Verde-Azul-55", "accept_terms": True, "website": ""}, headers={"Origin": "http://localhost:5173"}, environ_base={"REMOTE_ADDR": "198.51.100.66"})
        self.assertIn(r.status_code, (200, 201, 202), r.get_data(as_text=True))
        login = client.post("/api/v1/auth/login", json={"email": self.OWNER, "password": "Cadeado-Verde-Azul-55"}, headers={"Origin": "http://localhost:5173"}, environ_base={"REMOTE_ADDR": "198.51.100.66"})
        self.assertEqual(login.status_code, 403)  # e-mail não confirmado: nem entra
        user = self.app.env_.users.get_by_email(self.OWNER)
        from app.security.owner import is_owner

        self.assertFalse(is_owner(user, self.app.extensions["fabrica"].settings))


class CliTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER, plans_enforced=True, payments_provider="fake", api_public_url="https://api.exemplo.com", owner_email="dono@exemplo.com")

    def tearDown(self):
        self.tmp.cleanup()

    def test_only_the_owner_email_can_be_made_admin_and_a_pre_registered_account_is_taken_over(self):
        runner = self.app.test_cli_runner()
        other = runner.invoke(args=["create-admin", "--email", "outro@exemplo.com", "--username", "outro", "--password", "Senha-Muito-Forte-91"])
        self.assertNotEqual(other.exit_code, 0)
        self.assertIn("apenas o e-mail definido em OWNER_EMAIL", other.output)
        self.assertIsNone(self.app.env_.users.get_by_email("outro@exemplo.com"))
        users = self.app.env_.users
        attacker = users.create(username="invasor", email="dono@exemplo.com", password_hash=self.app.extensions["fabrica"].auth._hasher.hash("Cadeado-Verde-Azul-55"), display_name="x", terms_version="1", now=self.app.env_.clock())
        self.assertIsNone(attacker.email_verified_at)
        ok = runner.invoke(args=["create-admin", "--email", "dono@exemplo.com", "--username", "dono", "--password", "Senha-Muito-Forte-91"])
        self.assertEqual(ok.exit_code, 0, ok.output)
        client = self.app.test_client()
        origin = {"Origin": "http://localhost:5173"}
        self.assertEqual(client.post("/api/v1/auth/login", json={"email": "dono@exemplo.com", "password": "Cadeado-Verde-Azul-55"}, headers=origin).status_code, 401)  # a senha do invasor morreu
        self.assertEqual(client.post("/api/v1/auth/login", json={"email": "dono@exemplo.com", "password": "Senha-Muito-Forte-91"}, headers=origin).status_code, 200)

    def test_without_owner_email_there_is_no_administrator_at_all(self):
        app = build_fake_app(Path(self.tmp.name) / "sem-dono", rate_rules=HIGH_REGISTER)
        r = app.test_cli_runner().invoke(args=["create-admin", "--email", "dono@exemplo.com", "--username", "dono", "--password", "Senha-Muito-Forte-91"])
        self.assertNotEqual(r.exit_code, 0)
        self.assertIn("OWNER_EMAIL", r.output)

    def test_create_admin_enforces_password_policy_and_promotes_existing_users(self):
        runner = self.app.test_cli_runner()
        weak = runner.invoke(args=["create-admin", "--email", "dono@exemplo.com", "--username", "dono", "--password", "123456"])
        self.assertNotEqual(weak.exit_code, 0)
        self.assertIn("Senha fraca", weak.output)
        self.assertIsNone(self.app.env_.users.get_by_email("dono@exemplo.com"))
        ok = runner.invoke(args=["create-admin", "--email", "Dono@Exemplo.com", "--username", "dono", "--password", "Senha-Muito-Forte-91"])
        self.assertEqual(ok.exit_code, 0, ok.output)
        user = self.app.env_.users.get_by_email("dono@exemplo.com")
        self.assertEqual((user.role, user.email_verified_at is not None), ("admin", True))
        client = self.app.test_client()
        login = client.post("/api/v1/auth/login", json={"email": "dono@exemplo.com", "password": "Senha-Muito-Forte-91"}, headers={"Origin": "http://localhost:5173"})
        self.assertEqual(login.status_code, 200, login.get_data(as_text=True))
        token = login.get_json()["access_token"]
        overview = client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(overview.status_code, 200)

    def test_operational_commands_run(self):
        runner = self.app.test_cli_runner()
        out = runner.invoke(args=["billing-reconcile"])
        self.assertEqual(out.exit_code, 0, out.output)
        self.assertIn("Conciliação: 0 conferidos", out.output)
        stale = runner.invoke(args=["recover-stale-jobs"])
        self.assertEqual((stale.exit_code, "Gerações recuperadas: 0" in stale.output), (0, True), stale.output)


class GatewayAndConfigTests(unittest.TestCase):
    def test_mercadopago_signature_verification(self):
        gw = MercadoPagoGateway("APP_USR-x", "segredo")
        sig = sign_mercadopago_webhook("segredo", "ABC123", "req-1", "1700000000")
        ok = gw.verify_webhook({"X-Signature": sig, "X-Request-Id": "req-1"}, {"data.id": "ABC123", "type": "payment"}, b"")
        self.assertEqual((ok.kind, ok.data_id), ("payment", "ABC123"))
        from app.billing.gateway import InvalidWebhook

        for headers, query in (({"x-signature": sig, "x-request-id": "outro"}, {"data.id": "ABC123"}), ({"x-signature": sig, "x-request-id": "req-1"}, {"data.id": "999"}),
                               ({"x-request-id": "req-1"}, {"data.id": "ABC123"}), ({"x-signature": sign_mercadopago_webhook("errado", "ABC123", "req-1", "1700000000"), "x-request-id": "req-1"}, {"data.id": "ABC123"}),
                               ({"x-signature": "lixo", "x-request-id": "req-1"}, {"data.id": "ABC123"})):
            with self.assertRaises(InvalidWebhook):
                gw.verify_webhook(headers, query, b"")
        body = b'{"type":"payment","data":{"id":"ABC123"}}'  # id também aceito no corpo
        self.assertEqual(gw.verify_webhook({"x-signature": sig, "x-request-id": "req-1"}, {}, body).data_id, "ABC123")

    def test_money_and_status_mapping(self):
        self.assertEqual([cents(x) for x in (29.9, "59.90", 0.1 + 0.2, 1)], [2990, 5990, 30, 100])
        info = MercadoPagoGateway._info({"id": 7, "external_reference": "ref", "status": "approved", "transaction_amount": 29.9, "payment_method_id": "pix"})
        self.assertEqual((info.provider_payment_id, info.status, info.amount_cents, info.method), ("7", "approved", 2990, "pix"))
        for remote, ours in (("in_process", "pending"), ("rejected", "rejected"), ("cancelled", "cancelled"), ("charged_back", "refunded"), ("???", "pending")):
            self.assertEqual(MercadoPagoGateway._info({"status": remote})[2] if False else MercadoPagoGateway._info({"status": remote}).status, ours)

    def test_production_refuses_unsafe_billing_settings(self):
        base = replace(Settings.from_env("testing", {}), env="production")
        self.assertTrue(any("PLANS_ENFORCED" in p for p in validate_production(replace(base, plans_enforced=False))))
        bad = replace(base, payments_provider="mercadopago", mp_access_token="TEST-123", mp_webhook_secret="s", api_public_url="http://api.exemplo.com")
        self.assertTrue(any("Mercado Pago" in p for p in validate_production(bad)))
        self.assertTrue(any("exige" in p for p in validate_production(replace(base, payments_provider="mercadopago"))))


if __name__ == "__main__":
    unittest.main()
