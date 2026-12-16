# Auditoria do ZIP recebido (`instaloop-checkpoint.zip`)

Auditoria feita ANTES de qualquer alteração, com os testes reexecutados.

## O que o ZIP continha de verdade
Um **backend de autenticação e segurança** (Flask + SQLAlchemy) chamado InstaLoop. **Não havia nenhuma funcionalidade musical nem frontend.** O nome "InstaLoop" não é a identidade do produto.

| Módulo | Estado na auditoria | Evidência |
|---|---|---|
| Configuração com validação de produção (segredos fracos impedem a inicialização) | IMPLEMENTADO E TESTADO | testes de configuração |
| Hash Argon2id, JWT HS256 (algoritmo fixo), refresh token rotativo com detecção de reutilização | IMPLEMENTADO E TESTADO (lógica); Argon2 real NÃO TESTADO aqui | 53 testes de serviço/tokens, teste de mutação |
| CSRF assinado, CORS com lista explícita, cabeçalhos de segurança, limite de requisições (progressivo) | IMPLEMENTADO E TESTADO | testes HTTP com app Flask real |
| Cadastro/login/recuperação de senha sem enumeração de e-mails; sessões revogáveis; auditoria sem segredos | IMPLEMENTADO E TESTADO | cenários HTTP de autenticação |
| Persistência SQLAlchemy, migração Alembic, Redis, Gunicorn | IMPLEMENTADO, MAS NÃO TESTADO (sem PostgreSQL/Redis/SQLAlchemy no ambiente) | 32 testes pulados |
| Upload e processamento de imagens, rotas de mídia | Funcionava, mas **não serve à Fábrica de Beats** | removido (ver abaixo) |
| Frontend, documentação, scripts | NÃO EXISTIAM | — |

Execução da auditoria: `python -m unittest discover -s tests -t .` → **186 testes, OK, 32 pulados**.

## Decisões de reaproveitamento
- **Mantido sem mudança de lógica:** autenticação, sessões, CSRF, CORS, cabeçalhos, rate limit, auditoria, validadores, logging JSON, tratamento de erros, fábrica da aplicação, padrão de repositórios + serviços + testes com dublês.
- **Renomeado:** identidade (emissor/audiência do JWT, nomes de cookies `fb_rt`/`fb_csrf`, prefixos, e-mails, Docker Compose).
- **Removido (com justificativa):** módulo de imagens (`uploads.py`, rotas e modelo `media`, dependência Pillow). Não há imagens no produto; menos código e menos superfície de ataque. A migração 0001 foi editada (nunca havia sido aplicada em lugar algum); o esquema da Fábrica de Beats entra na 0002.
- **Substituído:** armazenamento de imagens → armazenamento privado genérico (renders e samples).

## Problemas encontrados durante o trabalho (todos corrigidos e cobertos por teste)
1. `clean_text` juntava palavras quando havia quebra de linha.
2. Roll de hi-hat podia ultrapassar o fim do compasso (documento inválido na geração).
3. Resumo de uma versão antiga mostrava BPM/faixas da versão atual.
4. Nota raiz de sample chegava como texto no formulário (multipart).
5. Colisão de parâmetro nos testes de upload (teste falhava por motivo errado).

## Riscos que permanecem
Veja `KNOWN_ISSUES.md`.
