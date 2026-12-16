"""Hash Argon2id real (precisa de argon2-cffi; é pulado automaticamente se não estiver instalado)."""
from __future__ import annotations

import importlib.util
import unittest

HAS_ARGON2 = importlib.util.find_spec("argon2") is not None


@unittest.skipUnless(HAS_ARGON2, "argon2-cffi não instalado neste ambiente (pip install -r requirements.txt)")
class Argon2Tests(unittest.TestCase):
    def setUp(self):
        from app.security.passwords import Argon2PasswordHasher

        # custo reduzido só para o teste ser rápido; produção usa t=3, m=65536, p=2
        self.hasher = Argon2PasswordHasher(time_cost=2, memory_cost=8, parallelism=1)

    def test_hash_is_argon2id_salted_and_verifiable(self):
        h1, h2 = self.hasher.hash("Senha-Forte-123"), self.hasher.hash("Senha-Forte-123")
        self.assertTrue(h1.startswith("$argon2id$"))
        self.assertNotEqual(h1, h2)  # sal aleatório
        self.assertNotIn("Senha-Forte-123", h1)
        self.assertTrue(self.hasher.verify(h1, "Senha-Forte-123"))
        self.assertFalse(self.hasher.verify(h1, "senha-forte-123"))

    def test_garbage_hashes_never_raise_and_never_verify(self):
        for bad in ("", "texto", "$argon2id$quebrado", "$2b$12$bcrypt-hash-nao-aceito"):
            self.assertFalse(self.hasher.verify(bad, "x"))

    def test_needs_rehash_when_parameters_change(self):
        from app.security.passwords import Argon2PasswordHasher

        old = self.hasher.hash("Senha-Forte-123")
        self.assertFalse(self.hasher.needs_rehash(old))
        stronger = Argon2PasswordHasher(time_cost=3, memory_cost=16, parallelism=1)
        self.assertTrue(stronger.needs_rehash(old))
        self.assertTrue(stronger.needs_rehash("lixo"))

    def test_dummy_verify_does_not_raise(self):
        self.hasher.verify_dummy("qualquer")


if __name__ == "__main__":
    unittest.main()
