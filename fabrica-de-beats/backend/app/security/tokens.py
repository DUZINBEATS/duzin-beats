"""Tokens de acesso (JWT) e tokens opacos (refresh, e-mail).

JWT: só o algoritmo configurado é aceito (lista fixa), com validação de assinatura, expiração,
emissor, audiência e claims obrigatórias. Refresh/e-mail NÃO são JWT: são aleatórios (384 bits)
e só o hash SHA-256 vai para o banco.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets
import time
import uuid
from dataclasses import dataclass
from typing import Iterable

import jwt

REQUIRED_CLAIMS = ["exp", "iat", "nbf", "iss", "aud", "sub", "sid", "jti", "typ"]
MAX_TOKEN_LENGTH = 2048


class TokenError(Exception):
    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


@dataclass(frozen=True)
class AccessClaims:
    user_id: str
    session_id: str
    token_id: str
    issued_at: int
    expires_at: int


class TokenService:
    def __init__(
        self,
        *,
        secret: str,
        issuer: str,
        audience: str,
        algorithm: str = "HS256",
        access_ttl_s: int = 900,
        leeway_s: int = 0,
        allowed_algorithms: Iterable[str] = ("HS256",),
    ) -> None:
        if algorithm not in set(allowed_algorithms):
            raise ValueError(f"algoritmo JWT não permitido: {algorithm}")
        if len(secret) < 32:
            raise ValueError("segredo JWT deve ter ao menos 32 caracteres")
        self._secret = secret
        self._issuer = issuer
        self._audience = audience
        self._algorithm = algorithm
        self._ttl = access_ttl_s
        self._leeway = leeway_s

    @property
    def access_ttl_s(self) -> int:
        return self._ttl

    def issue_access_token(self, user_id: str, session_id: str, *, now: int | None = None) -> tuple[str, int]:
        issued = int(time.time() if now is None else now)
        payload = {
            "iss": self._issuer,
            "aud": self._audience,
            "sub": str(user_id),
            "sid": str(session_id),
            "jti": uuid.uuid4().hex,
            "typ": "access",
            "iat": issued,
            "nbf": issued,
            "exp": issued + self._ttl,
        }
        return jwt.encode(payload, self._secret, algorithm=self._algorithm), self._ttl

    def decode_access_token(self, token: str) -> AccessClaims:
        if not isinstance(token, str) or not token or len(token) > MAX_TOKEN_LENGTH:
            raise TokenError("malformed")
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise TokenError("malformed") from exc
        if header.get("alg") != self._algorithm:  # rejeita "none", RS256, HS512, ausente...
            raise TokenError("wrong_algorithm")
        try:
            claims = jwt.decode(
                token,
                self._secret,
                algorithms=[self._algorithm],
                audience=self._audience,
                issuer=self._issuer,
                leeway=self._leeway,
                options={"require": REQUIRED_CLAIMS},
            )
        except jwt.ExpiredSignatureError as exc:
            raise TokenError("expired") from exc
        except jwt.PyJWTError as exc:
            raise TokenError("invalid") from exc
        if claims.get("typ") != "access":
            raise TokenError("wrong_type")
        try:
            user_id = str(uuid.UUID(str(claims["sub"])))
            session_id = str(uuid.UUID(str(claims["sid"])))
        except ValueError as exc:
            raise TokenError("invalid") from exc
        return AccessClaims(
            user_id=user_id,
            session_id=session_id,
            token_id=str(claims["jti"]),
            issued_at=int(claims["iat"]),
            expires_at=int(claims["exp"]),
        )


def generate_opaque_token(nbytes: int = 48) -> str:
    """Token aleatório criptograficamente seguro (URL-safe)."""
    return secrets.token_urlsafe(nbytes)


def hash_opaque_token(token: str) -> str:
    """SHA-256 em hexadecimal. Tokens têm 384 bits de entropia, então um hash rápido é suficiente."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def tokens_equal(a: str, b: str) -> bool:
    """Comparação em tempo constante."""
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))
