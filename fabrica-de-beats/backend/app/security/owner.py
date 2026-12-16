"""Modo proprietário: UM único e-mail (variável OWNER_EMAIL) tem acesso administrativo e Premium ilimitado.

Regras (todas verificadas NO SERVIDOR a cada requisição, nunca por dado vindo do navegador):
 - o e-mail precisa estar CONFIRMADO (quem se cadastrar antes com o e-mail do dono não ganha nada sem abrir o link na caixa de entrada dele);
 - a conta precisa estar ativa;
 - o papel `admin` gravado no banco NÃO vale para ninguém além do proprietário (efeito neutralizado).
Não existe rota, painel ou parâmetro que conceda isto a outra pessoa.
"""
from __future__ import annotations

import re
from typing import Any

_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$")


def normalize_email(value: str | None) -> str:
    return (value or "").strip().lower()


def valid_owner_email(value: str) -> bool:
    return value == "" or bool(_EMAIL.match(value))


def is_owner(user: Any, settings: Any) -> bool:
    owner = getattr(settings, "owner_email", "")
    return bool(owner and user is not None and normalize_email(user.email) == owner and user.email_verified_at is not None and user.status == "active")


def effective_role(user: Any, settings: Any) -> str:
    if is_owner(user, settings):
        return "admin"
    return "user" if user.role == "admin" else user.role
