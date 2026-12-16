from __future__ import annotations

import logging

from flask import Blueprint, jsonify

from app.services.container import get_services

logger = logging.getLogger(__name__)
health_bp = Blueprint("health", __name__)


@health_bp.get("/health/live")
def live():
    """O processo está de pé (usado pelo orquestrador para decidir se reinicia)."""
    return jsonify(status="ok")


@health_bp.get("/health/ready")
def ready():
    """Dependências essenciais respondem (usado pelo balanceador para enviar tráfego)."""
    checks: dict[str, bool] = {}
    for name, probe in get_services().readiness.items():
        try:
            checks[name] = bool(probe())
        except Exception:  # noqa: BLE001 - nunca vaze detalhes de infraestrutura
            logger.exception("readiness_check_failed", extra={"check": name})
            checks[name] = False
    healthy = all(checks.values())
    return jsonify(status="ok" if healthy else "degraded", checks=checks), (200 if healthy else 503)
