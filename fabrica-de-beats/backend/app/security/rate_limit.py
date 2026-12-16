"""Limitação de requisições e proteção contra força bruta.

- `CounterStore`: contrato de armazenamento (Redis em produção, memória em testes/dev).
- `RateLimiter.consume`: limite simples por janela fixa (criação de posts/comentários/API).
- `RateLimiter.blocked/record_failure/clear`: bloqueio PROGRESSIVO para tentativas de login.

Decisões de segurança:
* As chaves usam HMAC dos identificadores (IP/e-mail) para não gravar dados pessoais no Redis.
* Bloqueios são sempre temporários e têm teto, para que um atacante não consiga trancar
  a conta de outra pessoa para sempre.
* Se o Redis cair, `FallbackStore` mantém uma proteção local (por processo) em vez de
  desligar o limite ou derrubar o site.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import math
import threading
import time
from dataclasses import dataclass
from typing import Callable, Mapping, Protocol

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RateRule:
    limit: int
    window_s: int
    progressive: bool = False
    max_block_s: int = 3600


@dataclass(frozen=True)
class RateDecision:
    allowed: bool
    limit: int
    remaining: int
    retry_after_s: int = 0


class CounterStore(Protocol):
    def incr(self, key: str, ttl_ms: int) -> tuple[int, int]: ...
    def ttl_ms(self, key: str) -> int: ...
    def get(self, key: str) -> str | None: ...
    def set(self, key: str, value: str, ttl_ms: int) -> None: ...
    def delete(self, *keys: str) -> None: ...
    def ping(self) -> bool: ...


class MemoryStore:
    """Armazenamento em memória (por processo). Use apenas em testes e desenvolvimento."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._data: dict[str, tuple[str, float]] = {}
        self._lock = threading.Lock()

    def _expired(self, key: str, now: float) -> bool:
        item = self._data.get(key)
        if item is not None and item[1] <= now:
            del self._data[key]
            return True
        return False

    def _sweep(self, now: float) -> None:
        if len(self._data) > 10_000:
            for key in [k for k, (_, exp) in self._data.items() if exp <= now]:
                del self._data[key]

    def incr(self, key: str, ttl_ms: int) -> tuple[int, int]:
        now = self._clock()
        with self._lock:
            self._sweep(now)
            self._expired(key, now)
            if key in self._data:
                value, expires = self._data[key]
                count = int(value) + 1
            else:
                expires = now + ttl_ms / 1000
                count = 1
            self._data[key] = (str(count), expires)
            return count, max(int((expires - now) * 1000), 0)

    def ttl_ms(self, key: str) -> int:
        now = self._clock()
        with self._lock:
            if self._expired(key, now) or key not in self._data:
                return 0
            return max(int((self._data[key][1] - now) * 1000), 0)

    def get(self, key: str) -> str | None:
        now = self._clock()
        with self._lock:
            if self._expired(key, now):
                return None
            item = self._data.get(key)
            return item[0] if item else None

    def set(self, key: str, value: str, ttl_ms: int) -> None:
        with self._lock:
            self._data[key] = (value, self._clock() + ttl_ms / 1000)

    def delete(self, *keys: str) -> None:
        with self._lock:
            for key in keys:
                self._data.pop(key, None)

    def ping(self) -> bool:
        return True


class RedisStore:
    """Armazenamento compartilhado entre processos/servidores (cliente com decode_responses=True)."""

    def __init__(self, client) -> None:  # noqa: ANN001 - cliente redis.Redis
        self._r = client

    def incr(self, key: str, ttl_ms: int) -> tuple[int, int]:
        pipe = self._r.pipeline(transaction=True)  # MULTI/EXEC: as três operações são atômicas
        pipe.set(key, 0, nx=True, px=ttl_ms)
        pipe.incr(key)
        pipe.pttl(key)
        _, count, pttl = pipe.execute()
        if pttl == -1:  # chave sem expiração (não deveria acontecer): corrige
            self._r.pexpire(key, ttl_ms)
            pttl = ttl_ms
        return int(count), max(int(pttl), 0)

    def ttl_ms(self, key: str) -> int:
        value = self._r.pttl(key)
        return int(value) if value and value > 0 else 0

    def get(self, key: str) -> str | None:
        return self._r.get(key)

    def set(self, key: str, value: str, ttl_ms: int) -> None:
        self._r.set(key, value, px=ttl_ms)

    def delete(self, *keys: str) -> None:
        if keys:
            self._r.delete(*keys)

    def ping(self) -> bool:
        try:
            return bool(self._r.ping())
        except Exception:  # noqa: BLE001 - qualquer falha de rede significa "indisponível"
            return False


class FallbackStore:
    """Usa o Redis; se ele falhar, cai para memória local e registra o erro."""

    def __init__(self, primary: CounterStore, fallback: CounterStore | None = None) -> None:
        self._primary = primary
        self._fallback = fallback or MemoryStore()

    def _call(self, name: str, *args):  # noqa: ANN002, ANN202
        try:
            return getattr(self._primary, name)(*args)
        except Exception:  # noqa: BLE001
            logger.error("rate_limit_store_unavailable", extra={"operation": name})
            return getattr(self._fallback, name)(*args)

    def incr(self, key: str, ttl_ms: int) -> tuple[int, int]:
        return self._call("incr", key, ttl_ms)

    def ttl_ms(self, key: str) -> int:
        return self._call("ttl_ms", key)

    def get(self, key: str) -> str | None:
        return self._call("get", key)

    def set(self, key: str, value: str, ttl_ms: int) -> None:
        self._call("set", key, value, ttl_ms)

    def delete(self, *keys: str) -> None:
        self._call("delete", *keys)

    def ping(self) -> bool:
        return self._primary.ping()


def _ceil_s(ms: int) -> int:
    return max(math.ceil(ms / 1000), 1)


class RateLimiter:
    def __init__(
        self,
        store: CounterStore,
        rules: Mapping[str, RateRule],
        *,
        salt: str,
        prefix: str = "fb:rl",
    ) -> None:
        self._store = store
        self._rules = dict(rules)
        self._salt = salt.encode("utf-8")
        self._prefix = prefix

    # -- utilidades -------------------------------------------------------------------
    def ident(self, *parts: str) -> str:
        """Identificador opaco (HMAC) para IP/e-mail/usuário."""
        raw = "\x1f".join(parts).encode("utf-8")
        return hmac.new(self._salt, raw, hashlib.sha256).hexdigest()[:32]

    def rule(self, name: str) -> RateRule:
        try:
            return self._rules[name]
        except KeyError as exc:
            raise KeyError(f"regra de limite desconhecida: {name}") from exc

    def _k(self, kind: str, rule: str, ident: str) -> str:
        return f"{self._prefix}:{kind}:{rule}:{ident}"

    # -- limite simples (janela fixa) ------------------------------------------------
    def consume(self, rule_name: str, ident: str) -> RateDecision:
        rule = self.rule(rule_name)
        count, ttl = self._store.incr(self._k("c", rule_name, ident), rule.window_s * 1000)
        if count > rule.limit:
            return RateDecision(False, rule.limit, 0, _ceil_s(ttl))
        return RateDecision(True, rule.limit, rule.limit - count, 0)

    # -- bloqueio progressivo por falhas (login) --------------------------------------
    def blocked(self, rule_name: str, ident: str) -> RateDecision:
        rule = self.rule(rule_name)
        ttl = self._store.ttl_ms(self._k("b", rule_name, ident))
        if ttl > 0:
            return RateDecision(False, rule.limit, 0, _ceil_s(ttl))
        raw = self._store.get(self._k("c", rule_name, ident))
        used = int(raw) if raw else 0
        return RateDecision(True, rule.limit, max(rule.limit - used, 0), 0)

    def record_failure(self, rule_name: str, ident: str) -> RateDecision:
        rule = self.rule(rule_name)
        counter = self._k("c", rule_name, ident)
        count, _ = self._store.incr(counter, rule.window_s * 1000)
        if count < rule.limit:
            return RateDecision(True, rule.limit, rule.limit - count, 0)
        block_s = rule.window_s
        if rule.progressive:
            strikes, _ = self._store.incr(self._k("s", rule_name, ident), 86_400_000)
            block_s = min(rule.window_s * (2 ** min(strikes - 1, 10)), rule.max_block_s)
        self._store.set(self._k("b", rule_name, ident), "1", block_s * 1000)
        self._store.delete(counter)
        return RateDecision(False, rule.limit, 0, block_s)

    def clear(self, rule_name: str, ident: str) -> None:
        """Zera o contador de falhas (após login bem-sucedido). Não apaga as 'strikes'."""
        self._store.delete(self._k("c", rule_name, ident))
