from __future__ import annotations

import unittest

from app.security.rate_limit import FallbackStore, MemoryStore, RateLimiter, RateRule


class Clock:
    def __init__(self):
        self.t = 100.0

    def __call__(self):
        return self.t


def make(rules=None):
    clock = Clock()
    rules = rules or {"posts": RateRule(3, 60), "login": RateRule(5, 900, progressive=True), "plain": RateRule(2, 10)}
    return RateLimiter(MemoryStore(clock=clock), rules, salt="salt" * 10), clock


class ConsumeTests(unittest.TestCase):
    def test_allows_up_to_limit_then_denies_with_retry_after(self):
        rl, clock = make()
        results = [rl.consume("posts", "u1") for _ in range(4)]
        self.assertEqual([r.allowed for r in results], [True, True, True, False])
        self.assertEqual([r.remaining for r in results], [2, 1, 0, 0])
        self.assertEqual(results[-1].retry_after_s, 60)
        clock.t += 20
        self.assertEqual(rl.consume("posts", "u1").retry_after_s, 40)

    def test_window_resets(self):
        rl, clock = make()
        for _ in range(4):
            rl.consume("posts", "u1")
        clock.t += 61
        self.assertTrue(rl.consume("posts", "u1").allowed)

    def test_identifiers_are_independent(self):
        rl, _ = make()
        for _ in range(3):
            rl.consume("posts", "a")
        self.assertTrue(rl.consume("posts", "b").allowed)
        self.assertFalse(rl.consume("posts", "a").allowed)

    def test_rules_are_independent(self):
        rl, _ = make()
        for _ in range(3):
            rl.consume("posts", "a")
        self.assertTrue(rl.consume("plain", "a").allowed)

    def test_ident_is_opaque_and_stable(self):
        rl, _ = make()
        a = rl.ident("ip", "203.0.113.5")
        self.assertEqual(a, rl.ident("ip", "203.0.113.5"))
        self.assertNotEqual(a, rl.ident("ip", "203.0.113.6"))
        self.assertNotIn("203.0.113.5", a)
        other = RateLimiter(MemoryStore(), {"x": RateRule(1, 1)}, salt="outro-sal" * 5)
        self.assertNotEqual(a, other.ident("ip", "203.0.113.5"))  # depende do segredo

    def test_unknown_rule_is_a_programming_error(self):
        rl, _ = make()
        with self.assertRaises(KeyError):
            rl.consume("inexistente", "a")


class FailureBlockTests(unittest.TestCase):
    def test_blocks_on_limit_progressively_with_cap(self):
        rl, clock = make({"login": RateRule(3, 100, progressive=True, max_block_s=250)})
        waits = []
        for _ in range(4):
            for _ in range(2):
                self.assertTrue(rl.record_failure("login", "k").allowed)
            decision = rl.record_failure("login", "k")  # a 3ª falha vira bloqueio
            self.assertFalse(decision.allowed)
            waits.append(decision.retry_after_s)
            self.assertFalse(rl.blocked("login", "k").allowed)
            clock.t += decision.retry_after_s + 1
            self.assertTrue(rl.blocked("login", "k").allowed)
        self.assertEqual(waits, [100, 200, 250, 250])

    def test_clear_resets_counter_but_not_strikes(self):
        rl, clock = make({"login": RateRule(3, 100, progressive=True)})
        rl.record_failure("login", "k")
        rl.record_failure("login", "k")
        rl.clear("login", "k")
        self.assertEqual(rl.blocked("login", "k").remaining, 3)
        for _ in range(3):
            last = rl.record_failure("login", "k")
        self.assertEqual(last.retry_after_s, 100)

    def test_block_is_temporary_never_permanent(self):
        rl, clock = make({"login": RateRule(1, 60, progressive=True, max_block_s=120)})
        for _ in range(20):
            rl.record_failure("login", "k")
            clock.t += 500
        self.assertTrue(rl.blocked("login", "k").allowed)


class FallbackTests(unittest.TestCase):
    def test_falls_back_to_memory_when_redis_is_down(self):
        class Broken:
            def __getattr__(self, name):
                def boom(*a, **k):
                    raise ConnectionError("redis fora do ar")
                return boom

        rl = RateLimiter(FallbackStore(Broken()), {"r": RateRule(2, 60)}, salt="s" * 40)
        self.assertEqual([rl.consume("r", "a").allowed for _ in range(3)], [True, True, False])


if __name__ == "__main__":
    unittest.main()
