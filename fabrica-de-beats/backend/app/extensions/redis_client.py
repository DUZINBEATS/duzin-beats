from __future__ import annotations


def create_redis_client(url: str):  # noqa: ANN201 - redis.Redis
    """Cliente Redis com timeouts curtos (evita travar requisições se o Redis cair)."""
    import redis

    return redis.Redis.from_url(
        url,
        decode_responses=True,
        socket_connect_timeout=2,
        socket_timeout=2,
        health_check_interval=30,
    )
