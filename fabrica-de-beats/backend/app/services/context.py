from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RequestContext:
    """Dados da requisição que os serviços precisam, sem depender do Flask."""

    ip: str = ""
    user_agent: str = ""
    request_id: str | None = None
