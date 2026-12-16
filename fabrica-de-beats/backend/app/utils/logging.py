"""Logs estruturados em JSON, com remoção automática de segredos e ID de requisição."""
from __future__ import annotations

import json
import logging
import re
import sys
import time
import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from flask import Flask

SENSITIVE_PARTS = ("password", "senha", "token", "secret", "authoriz", "cookie", "csrf", "otp", "credential")
_JWT_RE = re.compile(r"eyJ[A-Za-z0-9_\-]{5,}\.[A-Za-z0-9_\-]{5,}\.[A-Za-z0-9_\-]*")
_BEARER_RE = re.compile(r"(?i)bearer\s+[A-Za-z0-9._~+/\-]+=*")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._\-]{8,64}$")
_RESERVED = set(logging.LogRecord("", 0, "", 0, "", (), None).__dict__) | {"message", "asctime", "request_id"}
_MAX_DEPTH = 4


def scrub(text: str) -> str:
    """Remove JWTs e cabeçalhos Bearer que tenham escapado para dentro de mensagens."""
    return _BEARER_RE.sub("Bearer [REDACTED]", _JWT_RE.sub("[REDACTED_JWT]", text))


def redact(value: Any, depth: int = 0) -> Any:
    if depth > _MAX_DEPTH:
        return "[truncado]"
    if isinstance(value, dict):
        return {
            str(k): "[REDACTED]" if any(p in str(k).lower() for p in SENSITIVE_PARTS) else redact(v, depth + 1)
            for k, v in value.items()
        }
    if isinstance(value, (list, tuple, set)):
        return [redact(v, depth + 1) for v in list(value)[:50]]
    if isinstance(value, str):
        return scrub(value)[:1000]
    return value


class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if not hasattr(record, "request_id"):
            try:
                from flask import g, has_request_context

                record.request_id = getattr(g, "request_id", None) if has_request_context() else None
            except Exception:  # noqa: BLE001
                record.request_id = None
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "message": scrub(record.getMessage()),
            "request_id": getattr(record, "request_id", None),
        }
        extras = {k: v for k, v in record.__dict__.items() if k not in _RESERVED and not k.startswith("_")}
        if extras:
            payload.update(redact(extras))
        if record.exc_info:
            payload["exception"] = scrub(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False, default=str)


def configure_logging(level: str = "INFO") -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    handler.addFilter(RequestIdFilter())
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(getattr(logging, level, logging.INFO))
    logging.getLogger("werkzeug").setLevel(logging.WARNING)  # o app gera o log de acesso


def init_request_logging(app: "Flask") -> None:
    from flask import g, request

    access = logging.getLogger("fabrica.access")

    @app.before_request
    def start_request():  # noqa: ANN202
        supplied = request.headers.get("X-Request-ID", "")
        g.request_id = supplied if _REQUEST_ID_RE.match(supplied) else uuid.uuid4().hex
        g.started = time.perf_counter()

    @app.after_request
    def finish_request(response):  # noqa: ANN001, ANN202
        response.headers["X-Request-ID"] = getattr(g, "request_id", "")
        principal = getattr(g, "principal", None)
        access.info(
            "request",
            extra={
                "method": request.method,
                "path": request.path,  # sem query string (pode conter dados sensíveis)
                "status": response.status_code,
                "duration_ms": round((time.perf_counter() - getattr(g, "started", time.perf_counter())) * 1000, 1),
                "ip": request.remote_addr,
                "user_id": principal.user_id if principal else None,
            },
        )
        return response
