# Fábrica de Beats

Plataforma de criação de beats. Cada geração produz **exatamente quatro Beat Boxes independentes** (Funk, Trap, Drill, Pagode ou Sertanejo). Você ouve, edita (Piano Roll, Mixer, efeitos), refaz caixas ou grupos, combina partes das quatro caixas na **Bancada de Combinação** (sem alterar as originais), envia uma **música de referência** (com autorização) para o sistema analisar a música inteira e montar as quatro caixas a partir dela, e exporta em **WAV, MP3, MIDI e stems**. Há **planos** (Starter 3 · Pro 5 · Studio 10 gerações por mês) com limites verificados no servidor, um **assistente de IA** que propõe alterações e só as aplica com a sua autorização, e um **modo proprietário** (um único e-mail) com Premium ilimitado para testes.

> **Estado real:** funcional e testado no que o ambiente permitiu — **não está 100% finalizado**. Leia `docs/KNOWN_ISSUES.md` (o que está bloqueado, o que depende das suas credenciais e o que não existe) antes de colocar no ar. Os instrumentos embutidos são **sintetizados**; ninguém ouviu os beats ainda (`evidence/audio`).

## O que você precisa instalar (Windows)

| Ferramenta | Para quê | Como conferir |
|---|---|---|
| Python 3.12 | backend | `python --version` |
| Node.js 22 LTS | frontend | `node --version` |
| Docker Desktop (aberto) | PostgreSQL e Redis | `docker --version` |
| ffmpeg (recomendado) | MP3 e referências MP3/M4A/OGG/FLAC | `ffmpeg -version` |

## Instalação rápida (PowerShell, dentro da pasta do projeto)

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned   # só na primeira vez
.\scripts\setup.ps1     # instala tudo, gera segredos, cria as tabelas e (opcional) a sua conta de proprietário
.\scripts\dev.ps1       # abre backend e frontend; acesse http://localhost:5173
```
Se a pasta de destino já existir, extraia o ZIP em outra pasta; nunca sobrescreva a existente. Os scripts `.ps1` **não foram executados** no ambiente de construção: se algo falhar, copie a mensagem.

## Sua conta de proprietário (acesso Premium ilimitado de testes)
1. No `backend\.env`: `OWNER_EMAIL=seu@email.com` (o `setup.ps1` pergunta).
2. `cd backend; .\.venv\Scripts\flask.exe --app run create-admin` (pede usuário e senha forte; só aceita o e-mail de `OWNER_EMAIL`).
3. Entre pela tela de login. Em **Conta** aparece "Modo proprietário" e o link **Admin** na barra. Detalhes e riscos: `docs/OWNER_MODE.md`.

## Assistente de IA
Defina `AI_PROVIDER` (`anthropic` ou `openai`), `AI_API_KEY` e `AI_MODEL` no `.env` e reinicie: aba **Assistente** no estúdio. Sem isso ele diz "não configurado". Pro: texto (50 comandos/mês); Studio: texto e voz (100); proprietário: ilimitado. Ele **propõe**; você toca em **Aplicar**. Veja `docs/AI_ASSISTANT.md`.

## Passo a passo manual

```powershell
docker compose up -d db redis
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env                              # preencha SECRET_KEY, JWT_SECRET_KEY, CSRF_SECRET (python -c "import secrets; print(secrets.token_urlsafe(64))" x3)
flask --app run db upgrade                          # cria as tabelas (migrações 0001 a 0006)
python run.py                                       # backend em http://127.0.0.1:5000

# em OUTRO terminal:
cd frontend; npm install; npm run dev               # http://localhost:5173
```
Em desenvolvimento os e-mails (confirmação, recuperação) **aparecem no terminal do backend**. Todas as variáveis: `docs/ENVIRONMENT.md`.

## Referência → quatro caixas (motor de referência)
No estúdio, aba **Referência**: marque "Confirmo que tenho autorização…", envie WAV/MP3/OGG/FLAC/M4A e espere a barra de progresso (é real, por etapa). O sistema analisa a música **inteira** (andamento, compasso, groove, bateria, baixo, melodia, acordes, instrumentação e seções) e mostra o resumo. Toque em **Gerar quatro caixas desta referência**: as caixas saem no mesmo andamento, tom, groove e arranjo, com **melodia nova** (modo "Inspirado", o padrão). O modo "Reconstrução fiel" só libera com a declaração de direitos sobre a música. Como funciona, licenças e limites: `docs/REFERENCE_ENGINE.md`.

**PC de 4 GB de RAM:** não instale nada extra. O `setup.ps1` já instala a transcrição (Basic Pitch) e baixa uma vez o modelo de **separação de voz** (Spleeter 4 stems, Deezer, licença MIT, 146 MB; roda em NumPy, sem TensorFlow nem PyTorch). Medido (Linux, com as 2 threads padrão do app): separar uma música de 3 min leva ~40 s; analisar uma de 10 min leva ~2 min 41 s, com pico de 1,27 GB (o método leve, que não separa a voz: ~1 min e 1,11 GB). Gerar as quatro caixas de 4 min continua no pico de ~1,5 GB, num trabalho separado. Num Windows de 4 GB com navegador aberto isso fica no limite: feche outros programas. Para conferir: `flask --app run prepare-models` deve dizer "Spleeter 4 stems: já instalado" e "Basic Pitch (ONNX): disponível".

**Opcional, com 8 GB ou mais** (separação Demucs: voz ~3 dB mais limpa que a do Spleeter nos testes, mas ~2,5× mais lenta e mais pesada; leia antes a seção de licenças do `docs/REFERENCE_ENGINE.md`, porque os pesos do Demucs não têm licença clara):
```powershell
cd backend; .\.venv\Scripts\Activate.ps1
pip install torch==2.15.0 torchaudio==2.11.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-ml.txt
flask --app run prepare-models        # baixa os pesos uma vez
# no backend\.env: SEPARATION_BACKEND=demucs   (e reinicie o backend)
```

**Testar com músicas reais** (Creative Commons, só para teste; o áudio não vem no ZIP):
```powershell
cd backend; .\.venv\Scripts\Activate.ps1
python scripts\fetch_test_references.py ..\referencias-teste
python scripts\verify_reference.py --out ..\evidence\minha-verificacao --separator dsp `
  --ref "..\referencias-teste\Kevin_MacLeod_-_Vibe_Ace.hq.ogg:auto" `
  --ref "..\referencias-teste\spleeter_audio_example.mp3:auto"
```
O script gera as quatro caixas de cada música em MP3 e um `report.json` com as medições. Atribuições: `evidence/reference/SOURCES.md`.

## Testes (números reais desta entrega)

```powershell
.\scripts\test.ps1                 # tudo (backend, lint, auditoria, frontend, build)
cd backend;  python -m pytest -q    # ou: python -m unittest discover -s tests -t .
cd frontend; npm test; npm run build; npm run e2e   # antes: npx playwright install chromium
```
| Suíte | Resultado aqui |
|---|---|
| Backend (Python) | **335 testes: 334 aprovados, 0 falhas, 1 pulado** (o pulado só roda com PostgreSQL real) |
| Frontend (unitários) | 14 aprovados |
| Ponta a ponta (Chromium real, app completo) | **85 verificações aprovadas** (cadastro, geração, áudio tocando, edição, bancada, planos e limites, compra com webhook assinado, referência → quatro caixas no tom da referência, caixa da referência no Piano Roll, celular sem rolagem lateral, assistente propor/autorizar, proprietário, admin, LGPD) |
Relatório completo: `docs/TEST_REPORT.md`.

## Evidências incluídas
`evidence/audio/` (20 beats: 5 estilos × 4 caixas, medidos em `evidence/REPORT.md`) e `evidence/screenshots/` (capturas reais do teste de ponta a ponta). **Ouça os beats**: a avaliação musical final é sua.

## Documentos
`docs/KNOWN_ISSUES.md` (leia primeiro) · `REFERENCE_ENGINE.md` · `IMPLEMENTATION_PLAN.md` · `ARCHITECTURE.md` · `SECURITY.md` · `ENVIRONMENT.md` · `PAYMENTS.md` · `AI_ASSISTANT.md` · `OWNER_MODE.md` · `PRICING_ANALYSIS.md` · `BUSINESS_DECISIONS.md` · `INSTALL_PRODUCTION.md` · `PROJECT_AUDIT.md` · `TECHNICAL_DECISIONS.md` · `TEST_REPORT.md` · `CHANGELOG.md` · `BRAND.md`.

## Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| `a execução de scripts foi desabilitada` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `porta 5173/5000 em uso` | feche o outro programa ou reinicie o terminal |
| `could not connect to server` | Docker Desktop fechado: abra e rode `docker compose up -d db redis` |
| `ffmpeg_missing` / MP3 falha | instale o ffmpeg e coloque no PATH (ou `FFMPEG_PATH`) |
| Assistente: "não configurado" | falta `AI_PROVIDER`/`AI_API_KEY`/`AI_MODEL` |
| Checkout: "pagamentos não configurados" | falta Mercado Pago (`docs/PAYMENTS.md`) |
| Referência MP3/OGG/FLAC/M4A falha com "precisa do ffmpeg" | instale o ffmpeg e coloque no PATH (sem ele só WAV funciona) |
| Referência demora ou o PC trava | `ANALYSIS_THREADS=2` no `.env`; em último caso `SEPARATION_BACKEND=dsp` (mais leve e rápido, mas **não separa a voz**). O Demucs é para máquinas com 8 GB+ |
| Aviso "O modelo de separação de voz (Spleeter) não está instalado" | `cd backend; .\.venv\Scripts\flask.exe --app run prepare-models` (baixa 146 MB uma vez) e reinicie o backend |
| Não vejo o link Admin | a conta precisa ser a de `OWNER_EMAIL`, criada com `create-admin`, com e-mail confirmado |

## Produção
`docs/INSTALL_PRODUCTION.md` (HTTPS, `APP_ENV=production`, PostgreSQL + Redis, `JOBS_MODE=rq`, Nginx, cron de `billing-reconcile`, backups). Dockerfiles, Nginx e CI **não foram executados** aqui.
