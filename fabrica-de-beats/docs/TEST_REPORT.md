# Relatório de testes (execução real, neste ambiente)

| Suíte | Arquivos | Resultado |
|---|---|---|
| Motor, qualidade de áudio e exportação | `test_music_engine`, `test_music_quality`, `test_music_export` | 53 aprovados (120 s) |
| API (autenticação + estúdio, pilha em memória) | `test_api_fake_stack` | 41 aprovados (119 s) |
| Cobrança, proprietário, LGPD, CLI, referência, assistente | `test_billing`, `test_reference`, `test_assistant` | 57 aprovados (204 s) |
| Segurança, autenticação, tokens, CSRF, limites, validação, auditoria, senhas | 8 arquivos | 121 executados, 4 pulados (Argon2) |
| Integração com banco real | `tests/integration` | 48 **pulados** (sem PostgreSQL/SQLAlchemy) |
| **Backend total** | | **320 testes: 268 aprovados, 0 falhas, 52 pulados** |
| Frontend (cliente HTTP, utilitários, paridade de efeitos com o servidor, varredura de código proibido) | `npm test` | 14 aprovados |
| **Ponta a ponta em Chromium** | `frontend/e2e/studio.e2e.mjs` | **79 verificações aprovadas**, sem violação de CSP e sem erro de console além dos 401/403 esperados |

## O que cada grupo cobre
- **Qualidade musical objetiva**: nenhum clipping/silêncio, duração correta, equilíbrio de frequências (energia < 150 Hz: mín. 46,7%, média 72,6%, máx. 84,5%; antes ~90%), humanização sutil, swing por perfil e viradas. O detector é testado contra defeitos sintéticos.
- **Referência**: BPM medido correto em 20/20 beats de teste; tom exato 10/20 (13/20 com a relativa); seções detectadas na emenda de dois trechos distintos.
- **Planos**: cotas Starter 3/Pro 5/Studio 10, nova versão de caixa, exportações, stems, IA; consumo atômico (12 threads, nunca 4 de 3); estorno em falha; créditos renovam sem acumular; carência.
- **Pagamentos** (provedor simulado): sem confirmação do provedor o plano não muda; webhook sem assinatura = 401; duplicado não soma dias; valor divergente não ativa; estorno revoga; reconciliação; sem cobrança duplicada.
- **Proprietário**: ilimitado em tudo (gerações, caixas, versões, importação, exportação, IA, taxa); e-mail exato/verificado/ativo; papel `admin` do banco não vale para outros; sem rota de promoção; pré-cadastro do e-mail do dono não dá poder e `create-admin` retoma a conta.
- **Assistente**: propor ≠ executar; as 16 ferramentas executam a operação real após aprovação; ids alheios/inventados/de outro projeto descartados; proposta velha falha sem alterar; histórico informa cada decisão ao provedor; cota 50/100; falha do provedor estorna; voz só no Studio; privacidade; adaptadores Anthropic/OpenAI-compatível contra servidor HTTP local.
- **LGPD**: exportação completa sem segredos; exclusão com senha, arquivos apagados, pagamentos sem vínculo.

## Não rodou aqui
PostgreSQL/Redis/RQ/Alembic/Argon2 reais, build do Vite, `tsc`, ESLint, PowerShell, Docker, Nginx, Mercado Pago real, provedor de IA real, voz no navegador, celular real. Veja `KNOWN_ISSUES.md`.
