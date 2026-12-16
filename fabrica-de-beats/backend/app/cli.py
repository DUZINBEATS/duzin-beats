"""Comandos de manutenção: `flask --app run <comando>`."""
from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING

import click

if TYPE_CHECKING:
    from flask import Flask


def register_cli(app: "Flask") -> None:
    @app.cli.command("cleanup-data")
    @click.option("--session-days", default=30, show_default=True, help="Apaga sessões encerradas/expiradas há mais dias que isto.")
    def cleanup_data(session_days: int) -> None:
        """Retenção de dados (LGPD): remove sessões, tokens e logs de auditoria antigos."""
        from app.extensions.database import db
        from app.repositories.audit import AuditRepository
        from app.repositories.email_tokens import EmailTokenRepository
        from app.repositories.sessions import SessionRepository
        from app.utils.time import utcnow

        now = utcnow()
        retention = app.extensions["fabrica"].settings.audit_retention_days
        sessions = SessionRepository().purge(now - timedelta(days=session_days))
        tokens = EmailTokenRepository().purge(now - timedelta(days=7))
        logs = AuditRepository().purge(now - timedelta(days=retention))
        db.session.commit()
        click.echo(f"Removidos: {sessions} sessões, {tokens} tokens de e-mail, {logs} registros de auditoria.")

    @app.cli.command("create-admin")
    @click.option("--email", prompt=True)
    @click.option("--username", prompt=True)
    @click.password_option(confirmation_prompt=True, help="Senha forte (a mesma política dos usuários).")
    def create_admin(email: str, username: str, password: str) -> None:
        """Cria a conta do PROPRIETÁRIO (único administrador, e-mail = OWNER_EMAIL), já confirmada. Só pelo servidor: não existe rota HTTP para isto."""
        from app.security.validators import check_password_policy
        from app.utils.time import utcnow

        services = app.extensions["fabrica"]
        email = email.strip().lower()
        owner = services.settings.owner_email
        if not owner:
            raise click.ClickException("Defina OWNER_EMAIL: este sistema só admite UM administrador (o proprietário).")
        if email != owner:
            raise click.ClickException("Recusado: apenas o e-mail definido em OWNER_EMAIL pode ser administrador.")
        problems = check_password_policy(password, email=email, username=username)
        if problems:
            raise click.ClickException("Senha fraca: " + ", ".join(problems))
        users, now = services.auth._users, utcnow()  # noqa: SLF001
        user = users.get_by_email(email)
        if user is None:
            user = users.create(username=username, email=email, password_hash=services.auth._hasher.hash(password), display_name=username, terms_version=services.settings.terms_version, now=now)  # noqa: SLF001
        else:  # conta pré-existente com o e-mail do dono (ex.: alguém se cadastrou antes): a senha passa a ser a do dono
            user.password_hash = services.auth._hasher.hash(password)  # noqa: SLF001
            user.status = "active"
            services.auth._sessions.revoke_all(user.id, "owner_provisioned", now)  # noqa: SLF001
        user.role = "admin"
        user.email_verified_at = user.email_verified_at or now
        services.auth._uow.commit()  # noqa: SLF001
        click.echo(f"Administrador pronto: {email}")

    @app.cli.command("billing-reconcile")
    def billing_reconcile() -> None:
        """Confere no provedor os pagamentos pendentes (webhook perdido) e expira pedidos antigos. Agende a cada 10 minutos."""
        stats = app.extensions["fabrica"].billing.reconcile()
        click.echo(f"Conciliação: {stats['checked']} conferidos, {stats['updated']} atualizados, {stats['expired']} expirados, {stats['errors']} erros.")

    @app.cli.command("recover-stale-jobs")
    def recover_stale_jobs() -> None:
        """Marca como interrompidas as gerações paradas e devolve o crédito de cada uma."""
        click.echo(f"Gerações recuperadas: {app.extensions['fabrica'].generations.recover_stale()}")
        click.echo(f"Análises de referência recuperadas: {app.extensions['fabrica'].references.recover_stale()}")

    @app.cli.command("prepare-models")
    def prepare_models() -> None:
        """Baixa/verifica os modelos opcionais do motor de referência (Demucs e Basic Pitch), se instalados."""
        from app.music.refengine.pitched import basic_pitch_available
        from app.music.refengine.separation import demucs_available, get_separator

        s = app.extensions["fabrica"].settings
        click.echo(f"Basic Pitch (ONNX): {'disponível' if basic_pitch_available() else 'NÃO instalado (usa pYIN)'}")
        if not demucs_available():
            click.echo("Demucs: NÃO instalado (a separação usa o modo DSP leve). Veja requirements-ml.txt.")
            return
        sep = get_separator("demucs", model=s.demucs_model, device=s.demucs_device, threads=s.analysis_threads)
        sep._model()  # baixa os pesos para TORCH_HOME na primeira vez
        click.echo(f"Demucs: modelo {s.demucs_model} pronto.")
