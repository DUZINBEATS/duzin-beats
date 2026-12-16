from __future__ import annotations

import unittest

from app.security.csrf import CsrfError, CsrfProtector, origin_of

SECRET = "c" * 16 + "srf-secret-with-length-1234567890"
ALLOWED = ["https://app.fabricadebeats.com.br", "http://localhost:5173"]


def protector():
    return CsrfProtector(SECRET, ALLOWED)


class CsrfTests(unittest.TestCase):
    def check(self, p, **over):
        token = p.new_token()
        args = dict(origin="https://app.fabricadebeats.com.br", referer=None, own_origin="https://api.fabricadebeats.com.br/", cookie_token=token, header_token=token)
        args.update(over)
        p.check(**args)

    def test_valid_request_passes(self):
        self.check(protector())

    def test_missing_cookie_or_header_fails(self):
        p = protector()
        for over in ({"cookie_token": None}, {"header_token": None}, {"cookie_token": "", "header_token": ""}):
            with self.assertRaises(CsrfError):
                self.check(p, **over)

    def test_cookie_and_header_must_match(self):
        p = protector()
        with self.assertRaises(CsrfError) as cm:
            self.check(p, header_token=p.new_token())
        self.assertEqual(cm.exception.reason, "mismatch")

    def test_forged_token_without_valid_signature_fails(self):
        p = protector()
        forged = "abc.def"
        with self.assertRaises(CsrfError) as cm:
            self.check(p, cookie_token=forged, header_token=forged)
        self.assertEqual(cm.exception.reason, "bad_signature")
        other = CsrfProtector("z" * 40, ALLOWED).new_token()  # assinado por outro servidor
        with self.assertRaises(CsrfError):
            self.check(p, cookie_token=other, header_token=other)

    def test_origin_rules(self):
        p = protector()
        for bad in ("https://evil.example", "null", "http://app.fabricadebeats.com.br", "https://app.fabricadebeats.com.br.evil.example"):
            with self.assertRaises(CsrfError, msg=bad):
                self.check(p, origin=bad)
        with self.assertRaises(CsrfError):
            self.check(p, origin=None, referer=None)  # sem Origin nem Referer
        self.check(p, origin=None, referer="https://app.fabricadebeats.com.br/login?x=1")  # Referer serve de reserva
        self.check(p, origin="https://api.fabricadebeats.com.br")  # própria origem da API
        with self.assertRaises(CsrfError):
            self.check(p, origin=None, referer="https://evil.example/page")

    def test_origin_guard_without_requirement_allows_non_browser_clients(self):
        p = protector()
        p.check_origin(origin=None, referer=None, require=False)
        with self.assertRaises(CsrfError):
            p.check_origin(origin="https://evil.example", referer=None, require=False)

    def test_helpers(self):
        self.assertEqual(origin_of("https://A.com:8443/x?y=1"), "https://a.com:8443")
        self.assertIsNone(origin_of("/relativo"))
        self.assertIsNone(origin_of(None))
        with self.assertRaises(ValueError):
            CsrfProtector("curto", ALLOWED)
        self.assertFalse(protector().is_valid_token("sem-ponto"))
        self.assertFalse(protector().is_valid_token("a.b.c"))


if __name__ == "__main__":
    unittest.main()
