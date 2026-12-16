"""Execução de tarefas demoradas (geração/renderização) fora da requisição HTTP.

`JobRunner.submit(nome, *args)` é a única interface. Implementações:
- InlineRunner: executa na hora (testes);
- ThreadRunner: segundo plano no próprio servidor (desenvolvimento / instalação de 1 servidor);
- RqRunner: fila Redis (RQ) com workers separados (produção). NÃO testado neste ambiente (sem Redis).
O ESTADO do trabalho fica sempre no banco (GenerationJob): a fila só transporta o pedido.
"""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Protocol

logger = logging.getLogger(__name__)
TaskTable = dict[str, Callable[..., None]]


class JobRunner(Protocol):
    def submit(self, task: str, *args: Any) -> None: ...


class InlineRunner:
    def __init__(self, tasks: TaskTable) -> None:
        self._tasks = tasks

    def submit(self, task: str, *args: Any) -> None:
        self._tasks[task](*args)


class ThreadRunner:
    def __init__(self, tasks: TaskTable, app: Any, workers: int = 2) -> None:
        self._tasks, self._app = tasks, app
        self._pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="fb-jobs")

    def submit(self, task: str, *args: Any) -> None:
        self._pool.submit(self._run, task, args)

    def _run(self, task: str, args: tuple) -> None:
        try:
            with self._app.app_context():
                self._tasks[task](*args)
        except Exception:  # noqa: BLE001
            logger.exception("job_crashed", extra={"task": task})


class RqRunner:
    """Enfileira no Redis; o worker (`python -m app.workers.worker`) executa `app.workers.tasks.run_task`."""

    def __init__(self, redis_client: Any, queue: str = "fabrica", timeout_s: int = 900, retries: int = 2) -> None:
        from rq import Queue, Retry

        self._queue, self._timeout, self._retry = Queue(queue, connection=redis_client), timeout_s, Retry(max=retries, interval=[10, 60])

    def submit(self, task: str, *args: Any) -> None:
        self._queue.enqueue("app.workers.tasks.run_task", task, *args, job_timeout=self._timeout, retry=self._retry)
