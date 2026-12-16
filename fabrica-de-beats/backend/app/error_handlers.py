"""Tratamento padronizado de erros: sempre JSON no mesmo formato, sem vazar detalhes internos."""
from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any

from werkzeug.exceptions import HTTPException

from app.errors import AppError

if TYPE_CHECKING:
    from flask import Flask

logger = logging.getLogger(__name__)

_HTTP_CODES = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    413: "payload_too_large",
    415: "unsupported_media_type",
    429: "rate_limited",
}
_HTTP_MESSAGES = {
    400: "Requisição inválida.",
    404: "Recurso não encontrado.",
    405: "Método não permitido.",
    413: "O conteúdo enviado é grande demais.",
    415: "Tipo de conteúdo não suportado.",
}


def envelope(status: int, code: str, message: str, details: list[dict[str, Any]] | None = None, headers: dict[str, str] | None = None):  # noqa: ANN201
    """Resposta de erro no formato padrão da API."""
    from flask import g, jsonify

    body = {"error": {"code": code, "message": message, "details": details or [], "request_id": getattr(g, "request_id", None)}}
    response = jsonify(body)
    response.status_code = status
    for key, value in (headers or {}).items():
        response.headers[key] = value
    return response


def register_error_handlers(app: "Flask") -> None:
    @app.errorhandler(AppError)
    def handle_app_error(err: AppError):  # noqa: ANN202
        return envelope(err.status_code, err.code, err.message, err.details, err.headers)

    @app.errorhandler(HTTPException)
    def handle_http_error(err: HTTPException):  # noqa: ANN202
        status = err.code or 500
        headers: dict[str, str] = {}
        allowed = getattr(err, "valid_methods", None)
        if status == 405 and allowed:
            headers["Allow"] = ", ".join(allowed)
        return envelope(status, _HTTP_CODES.get(status, "http_error"), _HTTP_MESSAGES.get(status, "Não foi possível atender a requisição."), headers=headers)

    @app.errorhandler(Exception)
    def handle_unexpected(err: Exception):  # noqa: ANN202
        logger.exception("unhandled_exception")
        try:
            from app.extensions.database import db

            db.session.rollback()
        except Exception:  # noqa: BLE001
            pass
        return envelope(500, "internal_error", "Erro interno do servidor.")
