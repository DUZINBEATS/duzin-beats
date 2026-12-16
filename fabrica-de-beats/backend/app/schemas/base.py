"""Validação declarativa de corpos JSON (sem dependências externas).

Cada campo é descrito por um `Field`. Campos desconhecidos são REJEITADOS (extra_forbidden), os erros
voltam como {campo, código} e nunca incluem o valor enviado (pode ser uma senha).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Mapping

from app.errors import ValidationFailed


@dataclass(frozen=True)
class Field:
    kind: str = "str"  # "str" | "bool"
    required: bool = True
    min_len: int = 1
    max_len: int = 255
    strip: bool = True  # senhas usam strip=False
    check: Callable[[str], str] | None = None  # valida/normaliza; levanta ValueError("codigo")
    must_be_true: bool = False
    default: Any = None


def parse_payload(data: Mapping[str, Any], fields: Mapping[str, Field]) -> dict[str, Any]:
    errors: list[dict[str, str]] = []
    out: dict[str, Any] = {}
    for key in data:
        if key not in fields:
            errors.append({"field": str(key)[:64], "code": "extra_forbidden"})
    for name, spec in fields.items():
        if name not in data or (data[name] is None and not spec.required):
            if spec.required:
                errors.append({"field": name, "code": "missing"})
            else:
                out[name] = spec.default
            continue
        value = data[name]
        if spec.kind == "bool":
            if not isinstance(value, bool):
                errors.append({"field": name, "code": "bool_type"})
            elif spec.must_be_true and not value:
                errors.append({"field": name, "code": "must_be_true"})
            else:
                out[name] = value
            continue
        if not isinstance(value, str):
            errors.append({"field": name, "code": "string_type"})
            continue
        text = value.strip() if spec.strip else value
        if len(text) < spec.min_len:
            errors.append({"field": name, "code": "string_too_short" if text else "missing"})
            continue
        if len(text) > spec.max_len:
            errors.append({"field": name, "code": "string_too_long"})
            continue
        if spec.check is not None:
            try:
                text = spec.check(text)
            except ValueError as exc:
                errors.append({"field": name, "code": str(exc) or "invalid"})
                continue
        out[name] = text
    if errors:
        raise ValidationFailed(details=errors)
    return out
