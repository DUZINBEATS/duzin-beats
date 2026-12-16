# Produção (Linux). NÃO testado neste ambiente. Segredos entram por variáveis de ambiente, nunca na imagem.
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 APP_ENV=production MODELS_DIR=/srv/models
# Pesos de modelos (separação de voz Spleeter, 157 MB) ficam FORA da imagem: monte um volume em /srv/models e rode uma vez
#   docker run --rm -v modelos:/srv/models <imagem> flask --app run prepare-models
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 10001 app && mkdir -p /srv/models && chown app /srv/models
WORKDIR /srv/app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
 && pip install --no-cache-dir --no-deps basic-pitch==0.4.0
COPY . .
USER app
EXPOSE 8000
CMD ["gunicorn", "-c", "gunicorn.conf.py", "wsgi:app"]
