from __future__ import annotations

import unittest
import uuid

from app.security.validators import (
    check_password_policy,
    clean_text,
    normalize_email,
    normalize_email_lenient,
    parse_uuid_v4,
    validate_choice,
    validate_username,
)


class EmailTests(unittest.TestCase):
    def test_valid_addresses_are_normalized(self):
        self.assertEqual(normalize_email("  Ana.Silva+promo@Exemplo.COM "), "ana.silva+promo@exemplo.com")
        self.assertEqual(normalize_email("a@bücher.example").split("@")[1], "xn--bcher-kva.example")

    def test_invalid_addresses_are_rejected(self):
        for bad in ["", "sem-arroba", "a@b", "a@@b.com", "a b@c.com", "<script>@x.com", "a@x.c", "ñ@x.com", ".a@x.com", "a..b@x.com",
                    "a@-x.com", "a@x_y.com", "a" * 65 + "@x.com", "a@" + "b" * 64 + ".com", "x" * 250 + "@y.com", "a@x.com\nBcc: v@x.com", None, 123]:
            with self.assertRaises(ValueError, msg=repr(bad)):
                normalize_email(bad)  # type: ignore[arg-type]

    def test_lenient_normalization_never_raises(self):
        self.assertEqual(normalize_email_lenient("  X@Y  "), "x@y")
        self.assertEqual(len(normalize_email_lenient("a" * 1000)), 254)


class UsernameTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(validate_username("  Ana_Silva9 "), "ana_silva9")

    def test_invalid_and_reserved(self):
        for bad in ["ab", "1abc", "_abc", "a b", "a-b", "a__b", "a" * 31, "ana<script>", "ação", "", None]:
            with self.assertRaises(ValueError, msg=repr(bad)):
                validate_username(bad)  # type: ignore[arg-type]
        for reserved in ["admin", "ADMIN", "fabrica", "suporte"]:
            with self.assertRaises(ValueError) as cm:
                validate_username(reserved)
            self.assertEqual(str(cm.exception), "username_reserved")


class UuidTests(unittest.TestCase):
    def test_accepts_only_canonical_v4(self):
        good = str(uuid.uuid4())
        self.assertEqual(parse_uuid_v4(good), uuid.UUID(good))
        self.assertEqual(parse_uuid_v4(good.upper()), uuid.UUID(good))
        for bad in [str(uuid.uuid1()), good.replace("-", ""), "1", "../../etc/passwd", "' OR 1=1 --", None, 5, good + "x", "{" + good + "}"]:
            self.assertIsNone(parse_uuid_v4(bad), msg=repr(bad))


class ChoiceTests(unittest.TestCase):
    def test_allow_list(self):
        allowed = ("created_at", "likes")
        self.assertEqual(validate_choice("likes", allowed), "likes")
        self.assertEqual(validate_choice(None, allowed, default="created_at"), "created_at")
        for bad in ["id; DROP TABLE users", "created_at desc", "LIKES", "1"]:
            with self.assertRaises(ValueError):
                validate_choice(bad, allowed)
        with self.assertRaises(ValueError):
            validate_choice("", allowed)


class TextTests(unittest.TestCase):
    def test_strips_controls_bidi_and_invisible(self):
        self.assertEqual(clean_text("oi\x00\x07 mundo", max_len=50), "oi mundo")
        self.assertEqual(clean_text("a\u202eb\u200bc", max_len=50), "abc")
        self.assertEqual(clean_text("  muitos     espaços\t\taqui ", max_len=50), "muitos espaços aqui")

    def test_newlines_only_when_allowed(self):
        self.assertEqual(clean_text("a\n\n\n\nb", max_len=50, allow_newlines=True), "a\n\nb")
        self.assertEqual(clean_text("a\nb", max_len=50), "a b")

    def test_keeps_emoji_and_accents_and_does_not_html_escape(self):
        text = "Olá 👨‍👩‍👧 <b>negrito</b>"
        self.assertEqual(clean_text(text, max_len=100), text)  # escape é papel do React na saída

    def test_length_limit(self):
        with self.assertRaises(ValueError):
            clean_text("x" * 281, max_len=280)


class PasswordPolicyTests(unittest.TestCase):
    def test_accepts_long_unique_passwords(self):
        self.assertEqual(check_password_policy("Tr0ub4dor&3-xyz!"), [])
        self.assertEqual(check_password_policy("frase longa com espaços e acentuação"), [])

    def test_rejects_weak_ones(self):
        cases = {
            "curta1!": "password_too_short",
            "senha123": "password_too_short",
            "1234567890": "password_common",
            "SENHA@123": "password_too_short",
            "aaaaaaaaaaaa": "password_repetitive",
            "abcdefghijkl": "password_sequence",
            "x" * 129: "password_too_long",
        }
        for password, code in cases.items():
            self.assertIn(code, check_password_policy(password), msg=password)

    def test_rejects_identity_in_password(self):
        self.assertIn("password_contains_identity", check_password_policy("maria-silva-2026!", username="maria_silva".replace("_", "-")))
        self.assertIn("password_contains_identity", check_password_policy("joaozinho-na-praia", email="joaozinho@x.com"))
        self.assertIn("password_contains_identity", check_password_policy("ana@exemplo.com", email="ana@exemplo.com"))

    def test_nul_byte(self):
        self.assertEqual(check_password_policy("abc\x00defghijkl"), ["password_invalid"])


if __name__ == "__main__":
    unittest.main()
