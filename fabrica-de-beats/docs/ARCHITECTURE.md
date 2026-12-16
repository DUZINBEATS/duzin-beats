# Arquitetura

```
Navegador (React + Vite + TS)  ──HTTPS──▶  Nginx ──▶ Flask API (Gunicorn)
   │ toca o áudio (blob), desenha waveform                │
   │ edita notas / mixer / bancada                         ├─ PostgreSQL  (usuários, projetos, caixas, versões, jobs)
   └ token de acesso só em memória                         ├─ Redis       (limites de requisição; fila RQ em produção)
                                                           ├─ Armazenamento privado (WAV renderizados, samples)
                                                           └─ Motor musical (NumPy/SciPy) ── ffmpeg (só MP3)
```

## Motor musical (`backend/app/music`) — puro Python, sem Flask nem banco
`theory` → `styles` (5 estilos: padrões, progressões, papéis, mixagem inicial) → `generation` (4 caixas) → `document` (formato `fb.beatbox/1`, validado) → `ops` (edições puras) / `combine` (bancada) → `render` (sequenciador + instrumentos + efeitos + mixer + master) → `export` (WAV, MP3, MIDI, stems) · `instruments` (33 sintetizados + samples do usuário) · `dsp` (EQ, compressor, reverb, delay, saturação, filtro, estéreo) · `analysis` (medições).

**Quatro caixas:** uma geração = um trabalho com quatro resultados. Cada caixa recebe semente derivada própria, perfil (referência, comercial, criativa, experimental), faixas, instrumentos e notas próprios; o gerador recusa duas caixas com conteúdo igual. As quatro são persistidas juntas ou nenhuma é (falha vira erro real, sem resultado parcial).

**Documento versionado:** cada Beat Box tem identidade (`beat_boxes`) e versões imutáveis (`beat_box_versions`: documento JSON validado + hash + operação). Editar cria versão nova; desfazer/refazer move o ponteiro; restaurar cria versão nova. A combinação cria uma caixa nova cujas faixas guardam a origem (`source`).

## Camadas da API
`routes` (finas) → `services` (regras; sem Flask/SQLAlchemy) → `repositories` (SQLAlchemy). Tudo é checado por dono no servidor (recurso alheio = 404).

## Processamento assíncrono
`JobRunner` único: `thread` (1 servidor), `rq` (produção, Redis) ou `inline` (testes). O estado do trabalho (`generation_jobs`: status, progresso real, tentativas, erro) fica no banco. Trabalhos "em execução" sem sinal de vida são marcados como interrompidos (`recover_stale`).

## API (prefixo `/api/v1`)
`auth/*` · `projects` · `projects/{id}/generations` · `generations/{id}` · `projects/{id}/beat-boxes` · `beat-boxes/{id}` (+ `/ops`, `/undo`, `/redo`, `/restore`, `/duplicate`, `/regenerate-track`, `/versions`, `/render`, `/audio`, `/parts/{grupo}/audio`, `/export`) · `beat-bench/compatibility` · `beat-bench/combine` · `instruments` (+ `/preview`, `/import`, `/samples/{id}`) · `drum-kits` · `favorites`. Erros: `{"error": {"code", "message", "details", "request_id"}}`.

Estados de geração: `queued → running → succeeded | failed` (`cancelled` reservado).

## Esquema (migrações 0001 e 0002)
`users, sessions, refresh_tokens, email_tokens, audit_logs` · `projects, generation_jobs, beat_boxes, beat_box_versions, render_artifacts, sample_assets, drum_kits, favorites`. Entidades da especificação ainda sem tabela: `Subscription`, `UsageEvent`, `ExportJob`, `ReferenceAsset`.

## Frontend (`frontend/src`)
`services/http.ts` (cliente com renovação de sessão em "voo único" + Web Locks), `contexts` (autenticação), `hooks/usePlayer` (áudio), `features/{auth,projects,studio}`. Roteador próprio mínimo (sem dependência).


## Acréscimos desta etapa
- **Cobrança** (`app/billing`): `plans` (no banco, editáveis), `subscriptions` pré-pagas (30 dias), `usage_counters` (consumo atômico por ciclo), `usage_events` (extrato), `payments`, `webhook_events`. `BillingService` decide limites; o provedor entra pela porta `PaymentGateway` (adaptador Mercado Pago).
- **Proprietário** (`app/security/owner.py`): um e-mail (`OWNER_EMAIL`) vira administrador efetivo + plano interno ilimitado; calculado do banco a cada requisição (`Principal.is_owner`).
- **Assistente** (`app/assistant`, `app/services/assistant.py`): `LLMProvider` (adaptadores Anthropic e OpenAI-compatível) → proposta (`ToolRuntime.prepare`, ensaio sem gravar) → autorização (`/assistant/actions/<id>/approve`) → execução pelos serviços de sempre. Tabelas `assistant_conversations/messages/actions`.
- **Referências por arquivo** (`app/music/reference*.py`, `app/services/reference.py`): decodificação segura (conteúdo, sem shell), análise NumPy/SciPy, áudio privado.
- **LGPD** (`app/services/account.py`): exportação JSON e exclusão de conta com senha.
- **Painel admin** (`app/routes/admin.py`) e CLI (`create-admin`, `billing-reconcile`, `recover-stale-jobs`, `cleanup-data`).
- Migrações: 0003 (cobrança), 0004 (referências), 0005 (assistente).
- Rotas novas (prefixo `/api/v1`): `billing/*`, `admin/*`, `references/*`, `assistant/*`, `users/me/export`, `DELETE users/me`, `beat-boxes/{id}/regenerate`, `/regenerate-group`, `/levels`, `/parts/{grupo}/audio`.

## Motor de referência (etapa atual)
- `app/music/refengine/`:

  | Arquivo | O que faz |
  |---|---|
  | `audio.py` | decodificação e STFT em blocos |
  | `separation.py` | DSP / Demucs |
  | `rhythm.py` | grade rítmica |
  | `drums.py` | bateria |
  | `pitched.py` | baixo, melodia e voz |
  | `harmony.py` | acordes e tom |
  | `structure.py` | seções |
  | `timbre.py` | timbre |
  | `analyze.py` | perfil `fb.refprofile/1` |
  | `reconstruct.py` | quatro documentos `fb.beatbox/1` |
- `ReferenceService` (`app/services/reference.py`):
  - `upload` valida, guarda o original e a prévia, e enfileira `reference_analysis`;
  - `run` analisa com progresso real no banco;
  - `retry`, `recover_stale` e `for_generation`.
- `GenerationService` aceita `reference_id`/`reference_mode`/`rights_confirmed`. `_from_reference` gera; o resto (render, artefatos, créditos) é o caminho de sempre.
- Migração **0006**: colunas de estado, hash e autorização em `reference_assets`.
- Rotas novas: `POST /references/<id>/retry`. O `POST /projects/<id>/references` passa a exigir `authorized=true` e responde 202 enquanto analisa.
