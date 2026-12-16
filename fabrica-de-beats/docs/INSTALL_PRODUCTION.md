# Implantação em produção (Linux) — NÃO executada neste ambiente

Tudo abaixo foi escrito a partir dos arquivos do projeto, mas **nunca foi rodado em servidor real** (sem Docker, PostgreSQL, Redis ou rede onde o projeto foi construído). Faça primeiro em um ambiente de teste.

## 1. Infraestrutura mínima
Um servidor Linux (2 vCPU, 4 GB de RAM para começar; cada render usa até ~1 GB), PostgreSQL 16, Redis 7, disco privado (ou, no futuro, S3), domínio com **HTTPS** (Let's Encrypt/Caddy/balanceador), `ffmpeg` instalado, e-mail SMTP transacional.

## 2. Configuração
Defina `OWNER_EMAIL` (seu e-mail) e, para o assistente, `AI_PROVIDER`/`AI_API_KEY`/`AI_MODEL`. Copie `backend/.env.example` para o gerenciador de segredos e preencha tudo (`docs/ENVIRONMENT.md`). Em produção: `APP_ENV=production`, `JOBS_MODE=rq`, `MAIL_BACKEND=smtp`, `PLANS_ENFORCED=true`. O app **não inicia** com segredo fraco, CORS aberto, SQLite ou debug.

## 3. Banco e administrador
```bash
cd backend && pip install -r requirements.txt
flask --app run db upgrade            # migrações 0001..0005
flask --app run create-admin          # cria a conta do PROPRIETÁRIO: só aceita o e-mail de OWNER_EMAIL (e-mail já confirmado)
MODELS_DIR=/var/lib/fabrica/models flask --app run prepare-models   # separação de voz (Spleeter, MIT): baixa 146 MB uma vez, confere o SHA-256
```
`MODELS_DIR` precisa ser um diretório **persistente** (volume) visível para os workers de análise, com a mesma variável no ambiente deles. Sem os pesos, a análise continua funcionando, mas **sem separar a voz**: o perfil e a interface avisam isso.
Na imagem Docker (`backend/Dockerfile`, não testada neste ambiente), `MODELS_DIR` já vale `/srv/models`: monte um volume ali e rode uma vez `docker run --rm -v modelos:/srv/models <imagem> flask --app run prepare-models`.
Planos Starter/Pro/Studio são criados na primeira consulta (valores de lançamento, editáveis no painel admin).

## 4. Processos
```bash
gunicorn -c gunicorn.conf.py wsgi:app          # API (porta 8000)
python -m app.workers.worker                    # worker de geração (quantos precisar; 1 por vCPU)
```
Frontend: `docker build -f frontend/Dockerfile -t fabrica-web .` (contexto = raiz) servido pelo Nginx com `deploy/nginx.conf` (CSP, HSTS e proxy de `/api`). Atrás de proxy: `TRUSTED_PROXIES=1`.

## 5. Agendamentos (cron/systemd timers)
| Comando | Frequência | Para quê |
|---|---|---|
| `flask --app run billing-reconcile` | 10 min | confirma no provedor pagamentos cujo webhook se perdeu |
| `flask --app run recover-stale-jobs` | 5 min | marca gerações paradas e devolve o crédito |
| `flask --app run cleanup-data` | diário | retenção de sessões, tokens e auditoria |

## 6. Backups e recuperação (a configurar por você)
Banco: `pg_dump` diário + retenção (ex.: 14 dias) em local separado; teste a **restauração** pelo menos uma vez (`pg_restore` em banco vazio + `flask db upgrade` + abrir o app). Arquivos privados (`UPLOAD_DIR`): cópia diária (rsync/snapshot). Sem backup testado, não considere o serviço pronto.

## 7. Observabilidade
Logs em JSON no stdout (campo `request_id` em todas as respostas de erro). Saúde: `/health/live` e `/health/ready` (banco e Redis). **Monitoramento de erros (Sentry etc.) e alertas NÃO estão integrados**: configure no provedor ou adicione o SDK.

## 8. Pagamentos
Siga `docs/PAYMENTS.md` (sandbox primeiro). Cadastre a URL do webhook e agende `billing-reconcile`.

## 9. Lista de verificação antes de abrir ao público
`pip-audit` e `npm audit` sem críticos · HTTPS e HSTS ativos · `.env` fora do Git · usuário admin criado e senha guardada · backup restaurado com sucesso · termos e privacidade revisados por advogado · checkout validado no sandbox · limites de plano conferidos com uma conta de teste · assistente testado com a chave real (propor, aplicar, desfazer) · acesso ao /admin restrito por IP no Nginx (não há 2FA) · alguém ouviu os beats de cada estilo.
