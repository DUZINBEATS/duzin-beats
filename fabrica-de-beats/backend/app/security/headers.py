"""Cabeçalhos de segurança para todas as respostas da API."""
from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from flask import Flask

# A API só devolve JSON/imagens: nada pode ser carregado, embutido ou enquadrado.
API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
PERMISSIONS_POLICY = "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
HSTS = "max-age=31536000; includeSubDomains"


def init_security_headers(app: "Flask") -> None:
    from flask import request

    @app.after_request
    def add_security_headers(response):  # noqa: ANN001, ANN202
        h = response.headers
        h.setdefault("X-Content-Type-Options", "nosniff")
        h.setdefault("Referrer-Policy", "no-referrer")
        h.setdefault("Permissions-Policy", PERMISSIONS_POLICY)
        h.setdefault("Content-Security-Policy", API_CSP)
        h.setdefault("X-Frame-Options", "DENY")
        h.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        h.setdefault("Cross-Origin-Resource-Policy", "same-site")
        if request.is_secure:
            h.setdefault("Strict-Transport-Security", HSTS)
        if response.mimetype == "application/json":
            h.setdefault("Cache-Control", "no-store")
        return response
