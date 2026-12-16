from __future__ import annotations

import base64
import json
import unittest
import uuid

import jwt

from app.security.tokens import TokenError, TokenService, generate_opaque_token, hash_opaque_token, tokens_equal

SECRET = "s" * 12 + "ecret-with-enough-length-1234567890"
USER, SESSION = str(uuid.uuid4()), str(uuid.uuid4())


def service(**kw):
    base = dict(secret=SECRET, issuer="fabrica-de-beats", audience="fabrica-de-beats-web", access_ttl_s=900)
    base.update(kw)
    return TokenService(**base)


def b64(data: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()


def payload(**over):
    now = 1_900_000_000
    p = {"iss": "fabrica-de-beats", "aud": "fabrica-de-beats-web", "sub": USER, "sid": SESSION, "jti": "abc", "typ": "access", "iat": now, "nbf": now, "exp": now + 900}
    p.update(over)
    return p


class TokenServiceTests(unittest.TestCase):
    def test_round_trip(self):
        token, ttl = service().issue_access_token(USER, SESSION)
        claims = service().decode_access_token(token)
        self.assertEqual((claims.user_id, claims.session_id, ttl), (USER, SESSION, 900))

    def test_expired_token(self):
        token, _ = service().issue_access_token(USER, SESSION, now=1_000)
        with self.assertRaises(TokenError) as cm:
            service().decode_access_token(token)
        self.assertEqual(cm.exception.reason, "expired")

    def test_rejects_other_algorithm_even_with_valid_signature(self):
        token = jwt.encode(payload(), SECRET, algorithm="HS512")
        with self.assertRaises(TokenError) as cm:
            service().decode_access_token(token)
        self.assertEqual(cm.exception.reason, "wrong_algorithm")

    def test_rejects_alg_none(self):
        forged = f"{b64({'alg': 'none', 'typ': 'JWT'})}.{b64(payload(exp=4_000_000_000))}."
        with self.assertRaises(TokenError):
            service().decode_access_token(forged)

    def test_rejects_wrong_audience_and_issuer(self):
        far = 4_000_000_000
        for over in ({"aud": "outro-app"}, {"iss": "atacante"}):
            token = jwt.encode(payload(iat=far - 10, nbf=far - 10, exp=far, **over), SECRET, algorithm="HS256")
            with self.assertRaises(TokenError):
                service().decode_access_token(token)

    def test_rejects_missing_required_claims(self):
        for missing in ("exp", "sid", "jti", "nbf", "aud", "iss", "sub", "typ", "iat"):
            p = payload(exp=4_000_000_000)
            p.pop(missing)
            with self.assertRaises(TokenError, msg=missing):
                service().decode_access_token(jwt.encode(p, SECRET, algorithm="HS256"))

    def test_rejects_tampered_payload_and_wrong_secret(self):
        token, _ = service().issue_access_token(USER, SESSION)
        head, body, sig = token.split(".")
        evil = b64({**json.loads(base64.urlsafe_b64decode(body + "==")), "sub": str(uuid.uuid4())})
        with self.assertRaises(TokenError):
            service().decode_access_token(f"{head}.{evil}.{sig}")
        with self.assertRaises(TokenError):
            service(secret="x" * 40).decode_access_token(token)

    def test_rejects_non_uuid_subject_wrong_type_and_oversized(self):
        far = 4_000_000_000
        for over in ({"sub": "1 OR 1=1"}, {"typ": "refresh"}):
            token = jwt.encode(payload(iat=far - 10, nbf=far - 10, exp=far, **over), SECRET, algorithm="HS256")
            with self.assertRaises(TokenError):
                service().decode_access_token(token)
        with self.assertRaises(TokenError):
            service().decode_access_token("a" * 3000)
        with self.assertRaises(TokenError):
            service().decode_access_token("")

    def test_construction_guards(self):
        with self.assertRaises(ValueError):
            service(secret="curto")
        with self.assertRaises(ValueError):
            service(algorithm="HS512")
        with self.assertRaises(ValueError):
            service(algorithm="none", allowed_algorithms=("HS256",))

    def test_opaque_tokens(self):
        a, b = generate_opaque_token(), generate_opaque_token()
        self.assertNotEqual(a, b)
        self.assertGreaterEqual(len(a), 60)  # 48 bytes => 64 chars
        self.assertEqual(len(hash_opaque_token(a)), 64)
        self.assertNotIn(a, hash_opaque_token(a))
        self.assertTrue(tokens_equal(a, a))
        self.assertFalse(tokens_equal(a, b))


if __name__ == "__main__":
    unittest.main()
