"""Hash de senhas com Argon2id (biblioteca `argon2-cffi`, mantida e padrão da comunidade).

Nunca implementamos criptografia própria. A verificação usa o `verify` da biblioteca
(comparação em tempo constante); jamais comparamos strings de hash manualmente.
"""
from __future__ import annotations

import secrets
import threading
from typing import Protocol


class PasswordHasherPort(Protocol):
    def hash(self, password: str) -> str: ...
    def verify(self, hashed: str, password: str) -> bool: ...
    def needs_rehash(self, hashed: str) -> bool: ...
    def verify_dummy(self, password: str) -> None: ...


class Argon2PasswordHasher:
    """Argon2id com parâmetros configuráveis por ambiente (referência: t=3, m=64 MiB, p=2)."""

    def __init__(
        self,
        *,
        time_cost: int = 3,
        memory_cost: int = 65536,
        parallelism: int = 2,
        hash_len: int = 32,
        salt_len: int = 16,
    ) -> None:
        from argon2 import PasswordHasher, Type  # importado aqui para o módulo carregar sem a lib
        from argon2.exceptions import VerificationError

        self._verification_error = VerificationError
        self._ph = PasswordHasher(
            time_cost=time_cost,
            memory_cost=memory_cost,
            parallelism=parallelism,
            hash_len=hash_len,
            salt_len=salt_len,
            type=Type.ID,
        )
        self._dummy_hash: str | None = None
        self._lock = threading.Lock()

    def hash(self, password: str) -> str:
        return self._ph.hash(password)

    def verify(self, hashed: str, password: str) -> bool:
        try:
            return bool(self._ph.verify(hashed, password))
        except (self._verification_error, ValueError):
            # VerifyMismatchError herda de VerificationError; InvalidHashError herda de ValueError.
            return False

    def needs_rehash(self, hashed: str) -> bool:
        try:
            return bool(self._ph.check_needs_rehash(hashed))
        except ValueError:
            return True

    def verify_dummy(self, password: str) -> None:
        """Gasta o mesmo tempo de uma verificação real (login com e-mail inexistente)."""
        if self._dummy_hash is None:
            with self._lock:
                if self._dummy_hash is None:
                    self._dummy_hash = self._ph.hash(secrets.token_urlsafe(16))
        self.verify(self._dummy_hash, password)
