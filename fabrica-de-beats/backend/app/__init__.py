"""Fábrica de Beats — backend Flask.

Este módulo expõe apenas `create_app`. As importações pesadas ficam dentro da função
para que módulos isolados (ex.: app.security.tokens) possam ser testados sem o banco.
"""
from __future__ import annotations

from typing import TYPE_CHECKING, Any, Mapping

if TYPE_CHECKING:
    from flask import Flask


def create_app(config_name: str | None = None, overrides: Mapping[str, Any] | None = None) -> "Flask":
    from app.factory import build_app

    return build_app(config_name, overrides)
