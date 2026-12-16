"""Envio de e-mails transacionais.

Os links levam o token no FRAGMENTO da URL (#token=...): fragmentos não vão para logs de servidor
nem para o cabeçalho Referer. O frontend lê o fragmento, remove-o da barra de endereço e faz POST.
"""
from __future__ import annotations

import logging
import smtplib
import ssl
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr, parseaddr
from typing import Protocol

logger = logging.getLogger(__name__)


class MailTransport(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...


@dataclass(frozen=True)
class SentMail:
    to: str
    subject: str
    body: str


class MemoryMailer:
    """Guarda as mensagens em memória (testes)."""

    def __init__(self) -> None:
        self.outbox: list[SentMail] = []

    def send(self, to: str, subject: str, body: str) -> None:
        self.outbox.append(SentMail(to, subject, body))


class ConsoleMailer:
    """Imprime o e-mail no terminal (SOMENTE desenvolvimento: o texto contém links de acesso)."""

    def send(self, to: str, subject: str, body: str) -> None:
        print(f"\n===== E-MAIL (modo desenvolvimento) =====\nPara: {to}\nAssunto: {subject}\n\n{body}\n=========================================\n", flush=True)


class SmtpMailer:
    def __init__(self, *, host: str, port: int, user: str, password: str, sender: str, starttls: bool = True) -> None:
        self._host, self._port, self._user, self._password = host, port, user, password
        self._sender, self._starttls = sender, starttls

    def send(self, to: str, subject: str, body: str) -> None:
        message = EmailMessage()
        name, address = parseaddr(self._sender)
        message["From"] = formataddr((name, address))
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)
        with smtplib.SMTP(self._host, self._port, timeout=10) as smtp:
            if self._starttls:
                smtp.starttls(context=ssl.create_default_context())
            if self._user:
                smtp.login(self._user, self._password)
            smtp.send_message(message)


class AsyncMailer:
    """Envia em segundo plano: a resposta HTTP não espera o SMTP (e o tempo não revela se o e-mail existe)."""

    def __init__(self, transport: MailTransport, workers: int = 2) -> None:
        self._transport = transport
        self._pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="mailer")

    def send(self, to: str, subject: str, body: str) -> None:
        self._pool.submit(self._deliver, to, subject, body)

    def _deliver(self, to: str, subject: str, body: str) -> None:
        try:
            self._transport.send(to, subject, body)
        except Exception:  # noqa: BLE001
            logger.exception("mail_send_failed")


class AccountMailer:
    """Textos (pt-BR) dos e-mails de conta."""

    def __init__(self, transport: MailTransport, frontend_base_url: str, *, verify_ttl_h: int = 24, reset_ttl_min: int = 30) -> None:
        self._t = transport
        self._base = frontend_base_url.rstrip("/")
        self._verify_ttl_h = verify_ttl_h
        self._reset_ttl_min = reset_ttl_min

    def send_verification(self, to: str, raw_token: str) -> None:
        link = f"{self._base}/verify-email#token={raw_token}"
        self._t.send(
            to,
            "Confirme seu e-mail no Fábrica de Beats",
            f"Olá!\n\nPara ativar sua conta no Fábrica de Beats, abra o link abaixo (válido por {self._verify_ttl_h} horas):\n\n{link}\n\n"
            "Se você não criou esta conta, ignore esta mensagem.",
        )

    def send_account_exists(self, to: str) -> None:
        self._t.send(
            to,
            "Tentativa de cadastro no Fábrica de Beats",
            "Olá!\n\nAlguém tentou criar uma conta no Fábrica de Beats com este e-mail, mas ele já está cadastrado.\n"
            f"Se foi você, entre normalmente ou use \"Esqueci minha senha\": {self._base}/forgot-password\n"
            "Se não foi você, nenhuma ação é necessária.",
        )

    def send_password_reset(self, to: str, raw_token: str) -> None:
        link = f"{self._base}/reset-password#token={raw_token}"
        self._t.send(
            to,
            "Redefinição de senha do Fábrica de Beats",
            f"Olá!\n\nRecebemos um pedido para redefinir sua senha. O link abaixo vale por {self._reset_ttl_min} minutos "
            f"e só pode ser usado uma vez:\n\n{link}\n\nSe você não pediu, ignore esta mensagem; sua senha continua a mesma.",
        )

    def send_password_changed(self, to: str) -> None:
        self._t.send(
            to,
            "Sua senha do Fábrica de Beats foi alterada",
            "Olá!\n\nA senha da sua conta foi alterada e todas as outras sessões foram encerradas.\n"
            f"Se não foi você, redefina a senha imediatamente: {self._base}/forgot-password",
        )
