"""Exceções de domínio. Cada uma mapeia para um status HTTP e um código estável para o frontend."""
from __future__ import annotations

from typing import Any


class AppError(Exception):
    status_code = 500
    code = "internal_error"
    default_message = "Erro interno do servidor."

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        details: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        self.message = message or self.default_message
        super().__init__(self.message)
        if code:
            self.code = code
        self.details = details or []
        self.headers = headers or {}


class BadRequest(AppError):
    status_code = 400
    code = "bad_request"
    default_message = "Requisição inválida."


class ValidationFailed(AppError):
    status_code = 422
    code = "validation_error"
    default_message = "Alguns campos são inválidos."


class AuthenticationError(AppError):
    status_code = 401
    code = "unauthorized"
    default_message = "Autenticação necessária."

    def __init__(self, message: str | None = None, **kwargs: Any) -> None:
        headers = dict(kwargs.pop("headers", None) or {})
        headers.setdefault("WWW-Authenticate", "Bearer")
        super().__init__(message, headers=headers, **kwargs)


class PermissionDenied(AppError):
    status_code = 403
    code = "forbidden"
    default_message = "Você não tem permissão para esta ação."


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"
    default_message = "Recurso não encontrado."


class ConflictError(AppError):
    status_code = 409
    code = "conflict"
    default_message = "Conflito com o estado atual do recurso."


class PayloadTooLarge(AppError):
    status_code = 413
    code = "payload_too_large"
    default_message = "O conteúdo enviado é grande demais."


class UnsupportedMediaType(AppError):
    status_code = 415
    code = "unsupported_media_type"
    default_message = "Tipo de conteúdo não suportado."


class RateLimited(AppError):
    status_code = 429
    code = "rate_limited"
    default_message = "Muitas tentativas. Tente novamente em instantes."

    def __init__(self, retry_after_s: int = 60, message: str | None = None) -> None:
        retry_after_s = max(int(retry_after_s), 1)
        super().__init__(message, headers={"Retry-After": str(retry_after_s)})
        self.retry_after_s = retry_after_s


class ServiceUnavailable(AppError):
    status_code = 503
    code = "service_unavailable"
    default_message = "Serviço temporariamente indisponível."


class PlanLimit(AppError):
    """Limite do plano esgotado (HTTP 403, código estável `plan_limit`)."""

    status_code = 403
    code = "plan_limit"
    default_message = "Você atingiu o limite do seu plano."


class PlanRequired(AppError):
    """Recurso que o plano atual não inclui (HTTP 403, código `plan_required`)."""

    status_code = 403
    code = "plan_required"
    default_message = "Este recurso não está incluído no seu plano."


class BadGateway(AppError):
    status_code = 502
    code = "gateway_error"
    default_message = "O provedor de pagamento não respondeu. Tente novamente."
