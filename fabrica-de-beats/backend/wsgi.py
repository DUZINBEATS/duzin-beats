"""Ponto de entrada de PRODUÇÃO: `gunicorn -c gunicorn.conf.py wsgi:app`.

As variáveis de ambiente devem vir do orquestrador/serviço (não de um arquivo .env na imagem).
"""
from app import create_app

app = create_app("production")
