# Variáveis de ambiente

Nunca coloque valores reais em arquivos versionados. Em desenvolvimento use `backend/.env` (ignorado pelo Git); em produção use o gerenciador de segredos do provedor. Em `APP_ENV=production` o app **recusa iniciar** se um valor for fraco ou inseguro.

| Variável | Padrão | Obrigatória em produção | Para quê |
|---|---|---|---|
| `APP_ENV` | `development` | sim (`production`) | ambiente |
| `SECRET_KEY`, `JWT_SECRET_KEY`, `CSRF_SECRET` | — | sim (≥ 32 bytes aleatórios cada, diferentes entre si) | assinatura de sessão, JWT e CSRF. Gere: `python -c "import secrets; print(secrets.token_urlsafe(64))"` |
| `DATABASE_URL` | SQLite só em dev | sim (PostgreSQL) | `postgresql+psycopg://usuario:senha@host:5432/banco` |
| `REDIS_URL` | — | sim | limites de requisição e fila RQ |
| `CORS_ORIGINS` | `http://localhost:5173` | sim (lista explícita, https) | origens permitidas do frontend |
| `FRONTEND_BASE_URL` | `http://localhost:5173` | sim | links dos e-mails e retorno do checkout |
| `JOBS_MODE` | `thread` | sim (`rq`) | `thread` (1 servidor), `rq` (workers) ou `inline` (só testes) |
| `UPLOAD_DIR` | `storage/private` | sim (disco privado) | arquivos privados (renders, samples, referências) |
| `FFMPEG_PATH` | `ffmpeg` | para MP3 e referências MP3/M4A/OGG/FLAC | caminho do ffmpeg |
| `MAIL_BACKEND` | `console` | sim (`smtp`) | e-mails (confirmação e recuperação de senha) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_STARTTLS` | — | com `smtp` | servidor de e-mail |
| `PLANS_ENFORCED` | `true` (`false` só em testes) | **sempre `true`** | limites de plano |
| `PAYMENTS_PROVIDER` | `none` | sim, para vender | `none` ou `mercadopago` |
| `MP_ACCESS_TOKEN` | — | com Mercado Pago | credencial (em produção não pode começar com `TEST-`) |
| `MP_WEBHOOK_SECRET` | — | com Mercado Pago | verifica a assinatura das notificações |
| `API_PUBLIC_URL` | — | com Mercado Pago (https) | endereço público que o provedor chama |
| `BILLING_GRACE_DAYS` | `3` | não | carência após vencer o período pago |
| `OWNER_EMAIL` | vazio | **sim** (seu e-mail) | ÚNICO administrador + Premium ilimitado (`docs/OWNER_MODE.md`). Vazio = ninguém administra |
| `AI_PROVIDER` | `none` | para o assistente | `none`, `anthropic` ou `openai` (compatível) |
| `AI_API_KEY` | — | com provedor | chave do provedor de IA |
| `AI_MODEL` | — | com provedor | modelo (com suporte a chamadas de ferramenta) |
| `AI_BASE_URL` | — | opcional | endereço do provedor OpenAI-compatível (https; http só em localhost) |
| `AI_TIMEOUT_S`, `AI_MAX_OUTPUT_TOKENS`, `AI_HISTORY_MESSAGES` | `40`, `1200`, `16` | não | tempo limite, tamanho da resposta e quantas mensagens anteriores vão ao modelo |
| `TRUSTED_PROXIES` | `0` | atrás de proxy | quantos proxies confiar no `X-Forwarded-For` |
| `SEPARATION_BACKEND` | `auto` | não | separação da referência: `auto` (Spleeter 4 stems, licença MIT, se os pesos estiverem instalados; senão `dsp` com aviso), `spleeter` (exige os pesos), `dsp` (leve, sem modelo, **não separa a voz**) ou `demucs` (IA, ~1,5 GB de RAM; **licença dos pesos incerta**, decisão jurídica sua; nunca escolhido pelo `auto`). Ver `docs/REFERENCE_ENGINE.md` |
| `MODELS_DIR` | `storage/models` | não | onde ficam os pesos baixados por `flask --app run prepare-models` (Spleeter: 157 MB). Em produção, um volume persistente visto pelos workers |
| `DEMUCS_MODEL`, `DEMUCS_DEVICE` | `htdemucs`, `auto` | não | modelo e dispositivo (`cpu`/`cuda`) do Demucs |
| `TRANSCRIPTION_BACKEND` | `auto` | não | notas de baixo/melodia: `auto` (Basic Pitch ONNX, instalado por padrão; se não carregar, registra o motivo no log e usa pYIN), `basic_pitch` ou `pyin` (bem mais fraco no baixo: veja `docs/REFERENCE_ENGINE.md`) |
| `ANALYSIS_THREADS` | `2` | não | threads de CPU por análise de referência |
| `REFERENCE_JOB_TIMEOUT`, `STALE_REFERENCE_SECONDS` | `1800`, `2400` | não | tempo máximo de uma análise e quando uma análise sem sinal de vida vira falha recuperável |

Limites de taxa (`RATE_*`), tamanhos máximos e retenção têm padrões seguros em `backend/app/config/settings.py`.
