from __future__ import annotations


class DuplicateError(Exception):
    """Violação de unicidade (campo: 'username', 'email' ou 'unknown')."""

    def __init__(self, field: str) -> None:
        super().__init__(field)
        self.field = field
