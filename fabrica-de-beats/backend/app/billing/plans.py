"""Planos de lançamento (HIPÓTESE COMERCIAL: preços e cotas ainda não validados financeiramente; veja docs/PRICING_ANALYSIS.md).

Os planos ficam no banco (editáveis pelo painel admin). Estes valores só criam os que ainda não existem.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

PERIOD_DAYS = 30


@dataclass(frozen=True)
class PlanInfo:
    slug: str
    name: str
    price_cents: int
    generations: int
    regenerations: int
    exports: int
    stems: int
    ai_commands: int
    storage_mb: int
    max_projects: int
    features: dict[str, bool] = field(default_factory=dict)
    sort: int = 0
    active: bool = True
    period_days: int = PERIOD_DAYS

    def limit(self, kind: str) -> int:
        return {"generation": self.generations, "regeneration": self.regenerations, "export": self.exports, "stems": self.stems, "ai_command": self.ai_commands}[kind]

    def has(self, feature: str) -> bool:
        return bool(self.features.get(feature))


_BASE = {"custom_kits": False, "mp3": False, "ai_text": False, "ai_voice": False, "priority_queue": False, "early_access": False}

DEFAULT_PLANS: list[dict[str, Any]] = [
    {"slug": "starter", "name": "Starter", "price_cents": 0, "generations": 3, "regenerations": 3, "exports": 0, "stems": 0, "ai_commands": 0, "storage_mb": 200, "max_projects": 5, "sort": 0, "features": dict(_BASE)},
    {"slug": "pro", "name": "Pro", "price_cents": 2990, "generations": 5, "regenerations": 10, "exports": 30, "stems": 5, "ai_commands": 50, "storage_mb": 3000, "max_projects": 50, "sort": 1,
     "features": {**_BASE, "custom_kits": True, "mp3": True, "ai_text": True}},
    {"slug": "studio", "name": "Studio", "price_cents": 5990, "generations": 10, "regenerations": 20, "exports": 80, "stems": 15, "ai_commands": 100, "storage_mb": 15000, "max_projects": 200, "sort": 2,
     "features": {**_BASE, "custom_kits": True, "mp3": True, "ai_text": True, "ai_voice": True, "priority_queue": True, "early_access": True}},
]

UNLIMITED = 10**9


def owner_plan() -> PlanInfo:
    """Plano interno do proprietário (NUNCA listado nem vendável): tudo liberado, sem cotas."""
    return PlanInfo(slug="owner", name="Proprietário", price_cents=0, generations=UNLIMITED, regenerations=UNLIMITED, exports=UNLIMITED, stems=UNLIMITED, ai_commands=UNLIMITED,
                    storage_mb=10**7, max_projects=10**6, features={k: True for k in _BASE}, sort=99, active=False)


KINDS = ("generation", "regeneration", "export", "stems", "ai_command")
KIND_LABELS = {"generation": "Gerações", "regeneration": "Novas versões de caixa", "export": "Exportações", "stems": "Exportações de stems", "ai_command": "Comandos do assistente"}
