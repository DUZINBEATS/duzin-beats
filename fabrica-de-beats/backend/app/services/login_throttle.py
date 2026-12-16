from __future__ import annotations

from app.errors import RateLimited
from app.security.rate_limit import RateLimiter


class LoginThrottle:
    """Combina os limites de login: por (IP+conta), por IP e por conta.

    Contam só FALHAS. Bloqueios são temporários, progressivos e com teto. O login correto zera
    apenas o contador do par (IP+conta), para o dono da conta não ficar preso por tentativas
    de terceiros.
    """

    def __init__(self, limiter: RateLimiter) -> None:
        self._l = limiter

    def _targets(self, ip: str, account: str) -> tuple[tuple[str, str], ...]:
        return (
            ("login", self._l.ident("pair", ip, account)),
            ("login_ip", self._l.ident("ip", ip)),
            ("login_account", self._l.ident("acct", account)),
        )

    def check(self, ip: str, account: str) -> None:
        wait = 0
        for rule, ident in self._targets(ip, account):
            decision = self._l.blocked(rule, ident)
            if not decision.allowed:
                wait = max(wait, decision.retry_after_s)
        if wait:
            raise RateLimited(wait)

    def failure(self, ip: str, account: str) -> bool:
        """Registra a falha. Devolve True se algum limite acabou de virar bloqueio."""
        newly_blocked = False
        for rule, ident in self._targets(ip, account):
            if not self._l.record_failure(rule, ident).allowed:
                newly_blocked = True
        return newly_blocked

    def success(self, ip: str, account: str) -> None:
        self._l.clear("login", self._l.ident("pair", ip, account))
