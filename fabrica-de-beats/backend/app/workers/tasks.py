"""Ponto de entrada das tarefas executadas pelos workers RQ."""
from __future__ import annotations


def run_task(task: str, *args) -> None:  # noqa: ANN002
    from app import create_app
    from app.services.container import get_services

    app = create_app()
    with app.app_context():
        get_services().tasks[task](*args)
