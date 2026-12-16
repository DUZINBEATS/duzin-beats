"""Armazenamento PRIVADO de arquivos (renders de áudio e samples), fora do código executável.

Em produção prefira armazenamento de objetos S3 compatível (mesma interface: save/path_for/delete) — essa
troca ainda NÃO está implementada. Aqui: nomes aleatórios, sem escapar do diretório, sem permissão de execução.
Arquivos nunca são servidos por link público: sempre por rota autenticada que confere o dono.
"""
from __future__ import annotations

import os
import re
import uuid
from pathlib import Path

_KEY_RE = re.compile(r"^[0-9a-f]{32}\.(?:wav|mp3|mid|zip|bin)$")


class StorageError(RuntimeError):
    pass


class LocalPrivateStorage:
    def __init__(self, root: Path) -> None:
        self._root = Path(root).resolve()
        self._root.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def new_key(ext: str) -> str:
        return f"{uuid.uuid4().hex}.{ext}"

    def path_for(self, key: str) -> Path:
        if not _KEY_RE.match(key):
            raise StorageError("chave de armazenamento inválida")
        path = (self._root / key).resolve()
        if path.parent != self._root:
            raise StorageError("caminho fora do diretório de armazenamento")
        return path

    def save(self, key: str, data: bytes) -> None:
        path = self.path_for(key)
        tmp = path.with_name(f"{path.name}.{uuid.uuid4().hex[:8]}.tmp")
        try:
            with open(tmp, "wb") as handle:
                handle.write(data)
            try:
                os.chmod(tmp, 0o640)
            except OSError:
                pass
            os.replace(tmp, path)
        finally:
            if tmp.exists():
                tmp.unlink(missing_ok=True)

    def read(self, key: str) -> bytes:
        return self.path_for(key).read_bytes()

    def delete(self, key: str) -> None:
        self.path_for(key).unlink(missing_ok=True)

    def exists(self, key: str) -> bool:
        return self.path_for(key).is_file()
