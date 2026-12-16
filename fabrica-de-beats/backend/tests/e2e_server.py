"""Servidor de TESTE ponta a ponta: aplicação COMPLETA (rotas, segurança, serviços e motor musical reais) com
repositórios em memória + frontend estático. Os dados somem ao fechar. NÃO é um modo de produção.

Uso: python tests/e2e_server.py PORTA CAMINHO_DO_DIST
"""
from __future__ import annotations

import socket
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from flask import abort, jsonify, request, send_file  # noqa: E402

from app.billing.gateway import PaymentInfo  # noqa: E402

from tests.api_scenarios import HIGH_REGISTER  # noqa: E402
from tests.fakes import build_fake_app  # noqa: E402

# Mesma política que o Nginx de produção aplica ao frontend (deploy/nginx.conf).
SPA_CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; font-src 'self'; "
           "frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")


def main(port: int, dist: Path) -> None:
    origin = f"http://127.0.0.1:{port}"
    app = build_fake_app(tempfile.mkdtemp(), jobs_mode="thread", rate_rules=HIGH_REGISTER, cors_origins=(origin,), frontend_base_url=origin, plans_enforced=True, payments_provider="fake", api_public_url="https://api.exemplo.com",
                         owner_email="dono@exemplo.com", ai_provider="fake", ai_model="e2e")

    @app.get("/__e2e__/mail")
    def last_mail():
        outbox = app.env_.mail.outbox
        return jsonify(count=len(outbox), body=outbox[-1].body if outbox else "")

    @app.get("/__e2e__/approve")
    def approve():
        """Faz o papel do PROVEDOR: confirma o pagamento e chama o webhook ASSINADO (o servidor ainda consulta o "provedor" antes de ativar)."""
        reference = request.args["reference"]
        payment = app.billing_repo.get_payment_by_reference(reference)
        pid = "mp-" + reference[:8]
        app.gateway.remote[pid] = PaymentInfo(pid, reference, "approved", payment.amount_cents)
        r = app.test_client().post(f"/api/v1/billing/webhooks/fake?type=payment&data.id={pid}", headers=app.gateway.sign(pid, "req-" + reference[:6]), data=b"")
        return_url = [c for c in app.gateway.checkouts if c["payment_id"] == reference][-1]["return_url"]
        return jsonify(status=r.status_code, result=r.get_json(), return_url=return_url)

    @app.get("/__e2e__/provision-owner")
    def provision_owner():
        """O proprietário só nasce pelo comando do servidor (create-admin), nunca pela interface."""
        r = app.test_cli_runner().invoke(args=["create-admin", "--email", "dono@exemplo.com", "--username", "dono", "--password", "Senha-Muito-Forte-91"])
        return jsonify(ok=r.exit_code == 0, output=r.output)

    @app.get("/__e2e__/ai-propose")
    def ai_propose():
        """Faz o papel do MODELO de IA: enfileira uma resposta com duas propostas para a Caixa 1 do projeto indicado."""
        user = app.env_.users.get_by_email(request.args["email"])
        d = app.extensions["fabrica"].projects.d
        project = next(p for p in d.projects.list_for_owner(user.id) if p.name == request.args["project"])
        box = next(b for b in d.boxes.list_boxes(project.id) if b.slot == 1)
        app.ai.say("Para dar mais energia, proponho subir o andamento e renomear a caixa.", ("set_bpm", {"box_id": str(box.id), "bpm": float(request.args["bpm"])}), ("rename_box", {"box_id": str(box.id), "name": "Nome sugerido pelo assistente"}))
        return jsonify(ok=True)

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def spa(path: str):
        if path.startswith(("api/", "health/", "__e2e__/")):
            abort(404)
        target = (dist / path).resolve()
        response = send_file(target if path and target.is_file() and dist.resolve() in target.parents else dist / "index.html")
        response.headers["Content-Security-Policy"] = SPA_CSP
        response.headers["Cache-Control"] = "no-store"
        return response

    with socket.socket() as probe:  # porta ocupada (ex.: servidor órfão de outra rodada) => falha ANTES do READY, não testa o servidor errado
        probe.bind(("127.0.0.1", port))
    print("READY", flush=True)
    app.run(host="127.0.0.1", port=port, threaded=True, use_reloader=False)


if __name__ == "__main__":
    main(int(sys.argv[1]), Path(sys.argv[2]))
