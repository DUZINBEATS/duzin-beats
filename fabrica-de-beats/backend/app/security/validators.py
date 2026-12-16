"""Validações de entrada reutilizáveis (e-mail, usuário, UUID, texto, senha, listas permitidas).

As funções levantam ValueError com um CÓDIGO estável (ex.: "email_invalid"), que o frontend
traduz para mensagens. Nunca devolva o valor recebido nas mensagens de erro.
"""
from __future__ import annotations

import re
import unicodedata
import uuid
from typing import Iterable

PASSWORD_MIN_LENGTH = 10
PASSWORD_MAX_LENGTH = 128

_LOCAL_RE = re.compile(r"^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$")
_LABEL_RE = re.compile(r"^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$")
_TLD_RE = re.compile(r"^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$")
_USERNAME_RE = re.compile(r"^[a-z][a-z0-9_]{2,29}$")

RESERVED_USERNAMES = frozenset(
    "admin administrator root support suporte help ajuda fabrica moderator moderacao api login logout "
    "register cadastro settings configuracoes explore explorar messages mensagens security seguranca privacy "
    "privacidade terms termos about sobre null undefined me u p www mail system sistema".split()
)

_COMMON_PASSWORDS = frozenset(
    """123456 1234567 12345678 123456789 1234567890 12345 123123 654321 111111 000000 696969 password password1
    password123 passw0rd p@ssw0rd qwerty qwertyuiop qwerty123 abc123 abcdef1234 1q2w3e4r 1q2w3e4r5t q1w2e3r4
    iloveyou letmein welcome monkey dragon football baseball master sunshine princess admin admin123 administrator
    senha senha123 senha1234 senha@123 minhasenha mudar123 123mudar teste123 brasil brasil123 flamengo corinthians
    palmeiras saopaulo santos gremio vasco cruzeiro internet computador amorzinho meuamor familia deus123 jesus123
    batman naruto pokemon fabrica fabrica123""".split()
)

_BIDI_CONTROLS = {chr(c) for c in range(0x202A, 0x202F)} | {chr(c) for c in range(0x2066, 0x206A)}
_INVISIBLE = {"\u200b", "\u2060", "\ufeff", "\u00ad"}


# ------------------------------------------------------------------------------------ e-mail
def normalize_email_lenient(raw: str) -> str:
    """Normalização leve (sem validar): usada no LOGIN para não revelar nada pelo formato."""
    return unicodedata.normalize("NFKC", str(raw)).strip().lower()[:254]


def normalize_email(raw: str) -> str:
    """Valida e normaliza (minúsculas, domínio IDNA). Parte local só ASCII (limitação documentada)."""
    if not isinstance(raw, str):
        raise ValueError("email_invalid")
    value = normalize_email_lenient(raw)
    if len(value) > 254 or value.count("@") != 1:
        raise ValueError("email_invalid")
    local, domain = value.split("@")
    if not local or len(local) > 64 or not _LOCAL_RE.match(local):
        raise ValueError("email_invalid")
    try:
        domain = domain.encode("idna").decode("ascii")
    except UnicodeError as exc:
        raise ValueError("email_invalid") from exc
    labels = domain.split(".")
    if len(domain) > 253 or len(labels) < 2 or not all(_LABEL_RE.match(label) for label in labels):
        raise ValueError("email_invalid")
    if not _TLD_RE.match(labels[-1]):
        raise ValueError("email_invalid")
    return f"{local}@{domain}"


# ------------------------------------------------------------------------------------ usuário
def validate_username(raw: str) -> str:
    if not isinstance(raw, str):
        raise ValueError("username_invalid")
    value = unicodedata.normalize("NFKC", raw).strip().lower()
    if not _USERNAME_RE.match(value) or "__" in value:
        raise ValueError("username_invalid")
    if value in RESERVED_USERNAMES:
        raise ValueError("username_reserved")
    return value


# ------------------------------------------------------------------------------------ UUID
def parse_uuid_v4(raw: object) -> uuid.UUID | None:
    """Aceita só UUID v4 na forma canônica. Qualquer outra coisa vira None (o chamador responde 404)."""
    if not isinstance(raw, str) or len(raw) != 36:
        return None
    try:
        parsed = uuid.UUID(raw)
    except ValueError:
        return None
    return parsed if parsed.version == 4 and str(parsed) == raw.lower() else None


# ------------------------------------------------------------------------------------ listas permitidas
def validate_choice(value: str | None, allowed: Iterable[str], default: str | None = None) -> str:
    """Ordenações/filtros dinâmicos só podem usar valores de uma lista permitida."""
    if value is None or value == "":
        if default is None:
            raise ValueError("choice_required")
        return default
    options = tuple(allowed)
    if value not in options:
        raise ValueError("choice_invalid")
    return value


# ------------------------------------------------------------------------------------ texto
def clean_text(value: str, *, max_len: int, allow_newlines: bool = False) -> str:
    """Texto simples e seguro: NFC, sem caracteres de controle/invisíveis/bidi, tamanho limitado.

    Não "escapa" HTML (o React já escapa na saída); o objetivo é impedir texto enganoso e lixo.
    """
    if not isinstance(value, str):
        raise ValueError("text_invalid")
    chars: list[str] = []
    for ch in unicodedata.normalize("NFC", value):
        if ch in _BIDI_CONTROLS or ch in _INVISIBLE or ch == "\r":
            continue
        if unicodedata.category(ch) == "Cc":
            if ch == "\n":
                chars.append("\n" if allow_newlines else " ")
            elif ch == "\t":
                chars.append(" ")
            continue  # demais caracteres de controle são descartados
        chars.append(ch)
    text = "".join(chars).strip()
    text = re.sub(r"\n{3,}", "\n\n", text) if allow_newlines else re.sub(r"\s+", " ", text)
    if len(text) > max_len:
        raise ValueError("text_too_long")
    return text


# ------------------------------------------------------------------------------------ senha
def _is_sequence(value: str) -> bool:
    if len(value) < 6:
        return False
    steps = {ord(b) - ord(a) for a, b in zip(value, value[1:])}
    return steps in ({1}, {-1})


def check_password_policy(password: str, *, email: str | None = None, username: str | None = None) -> list[str]:
    """Devolve a lista de códigos de violação (vazia = senha aceitável).

    Segue a ideia do NIST 800-63B: tamanho > regras de composição, e bloqueio de senhas comuns.
    NÃO consulta bases de vazamento (ex.: HIBP) — isso exigiria um serviço externo.
    """
    problems: list[str] = []
    if not isinstance(password, str) or "\x00" in password:
        return ["password_invalid"]
    if len(password) < PASSWORD_MIN_LENGTH:
        problems.append("password_too_short")
    if len(password) > PASSWORD_MAX_LENGTH:
        problems.append("password_too_long")
    lowered = password.lower()
    if lowered in _COMMON_PASSWORDS:
        problems.append("password_common")
    if len(set(password)) <= 2:
        problems.append("password_repetitive")
    if _is_sequence(lowered):
        problems.append("password_sequence")
    identities: list[str] = []
    if username and len(username) >= 3:
        identities.append(username.lower())
    if email and "@" in email:
        local = email.split("@", 1)[0].lower()
        if len(local) >= 4:
            identities.append(local)
        if lowered == email.lower():
            problems.append("password_contains_identity")
    if any(identity in lowered for identity in identities):
        problems.append("password_contains_identity")
    return sorted(set(problems))
