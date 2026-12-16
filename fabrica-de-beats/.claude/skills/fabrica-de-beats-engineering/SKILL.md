---
name: fabrica-de-beats-engineering
description: Regras de arquitetura, qualidade e relatório da Fábrica de Beats (plataforma SaaS de criação de beats com quatro Beat Boxes independentes; backend Flask + SQLAlchemy, frontend React + Vite + TypeScript). Use SEMPRE que for criar, alterar, auditar ou testar qualquer parte deste repositório — geração musical, Beat Boxes, edição, bancada de combinação, instrumentos, kits, exportação, autenticação, segurança ou documentação — mesmo que o pedido não cite "Fábrica de Beats" pelo nome.
---

# Fábrica de Beats — engenharia

## Regras inegociáveis
1. **Cada geração produz EXATAMENTE quatro Beat Boxes independentes** (ids, sementes, faixas, instrumentos, notas, áudio e histórico próprios). Nunca uma caixa repetida quatro vezes. Se uma falhar, reporte a falha real.
2. **Nada simulado.** Sem áudio de demonstração, sem "IA" fingida, sem botão sem função, sem teste inventado. O que depende de serviço externo (GPU, API, licença, ffmpeg) é documentado como dependência.
3. **O backend é a autoridade** (geração, render, exportação, permissões, Premium). O navegador só apresenta e toca áudio.
4. **Edição não destrutiva**: documentos de Beat Box são imutáveis; toda edição cria uma versão nova (`app/music/ops.py` devolve cópias). A bancada referencia partes, nunca sobrescreve.
5. **Audite antes de alterar.** Leia o código existente, preserve o que funciona, registre decisões em `docs/TECHNICAL_DECISIONS.md`.
6. **Nunca declare pronto sem evidência.** Use só estes estados: IMPLEMENTADO E TESTADO · IMPLEMENTADO, MAS NÃO TESTADO · PARCIALMENTE IMPLEMENTADO · DEPENDENTE DE SERVIÇO EXTERNO · NÃO IMPLEMENTADO · BLOQUEADO.

## Mapa do repositório
- `backend/app/music/` — motor musical puro (NumPy/SciPy), sem Flask/banco: `theory`, `document` (formato `fb.beatbox/1`), `styles/` (5 estilos), `generation`, `ops`, `combine`, `instruments/`, `dsp/`, `render`, `export`, `analysis`.
- `backend/app/{models,repositories,services,routes,schemas,security}/` — camadas da API. Serviços não importam Flask nem SQLAlchemy (recebem repositórios por injeção).
- `backend/tests/unit` roda sem banco (dublês em `tests/fakes.py`); `tests/integration` usa SQLAlchemy/Argon2 reais.
- `frontend/` — React + Vite + TS; `docs/` — documentação; `.claude/skills/` — estas skills.

## Fluxo de trabalho
1. Ler os arquivos relevantes → 2. mudar o mínimo → 3. rodar os testes → 4. corrigir → 5. relatar.
Comandos: `cd backend; python -m unittest discover -s tests -t .` (ou `pytest`), `cd frontend; npm test`.

## Formato do relatório (sempre)
Implementado · Arquivos modificados · Testes executados (comando + resultado real) · Evidências · Não implementado · Dependências externas · Problemas encontrados · Próxima etapa.

## Segurança (resumo; detalhes em `docs/SECURITY.md`)
Argon2id, JWT de 15 min + refresh rotativo em cookie HttpOnly, CSRF assinado, CORS com lista explícita, rate limit com Redis, UUID v4 públicos **com** checagem de dono (404 para recurso alheio), consultas parametrizadas, uploads validados pelo conteúdo, segredos só em variáveis de ambiente, LGPD (minimização, retenção, exclusão).
