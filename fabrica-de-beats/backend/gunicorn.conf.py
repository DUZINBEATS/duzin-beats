"""Configuração do Gunicorn (Linux). Ajuste workers/threads após medir o custo do Argon2id."""
import multiprocessing
import os

bind = os.getenv("GUNICORN_BIND", "0.0.0.0:8000")
workers = int(os.getenv("GUNICORN_WORKERS", str(min(multiprocessing.cpu_count() * 2 + 1, 9))))
worker_class = "gthread"
threads = int(os.getenv("GUNICORN_THREADS", "4"))
timeout = 30
graceful_timeout = 30
keepalive = 5
max_requests = 2000
max_requests_jitter = 200
limit_request_line = 4094
limit_request_fields = 50
# O ProxyFix do app cuida dos cabeçalhos X-Forwarded-*; só aceite-os do proxy confiável.
forwarded_allow_ips = os.getenv("FORWARDED_ALLOW_IPS", "127.0.0.1")
accesslog = None  # o app já gera log de acesso em JSON
errorlog = "-"
