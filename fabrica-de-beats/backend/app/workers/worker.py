"""Inicia um worker RQ. Linux/Docker: `python -m app.workers.worker`. No Windows use o Docker ou JOBS_MODE=thread."""
from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()


def main() -> None:
    from redis import Redis
    from rq import Queue, Worker

    connection = Redis.from_url(os.environ["REDIS_URL"])
    Worker([Queue("fabrica", connection=connection)], connection=connection).work()


if __name__ == "__main__":
    main()
