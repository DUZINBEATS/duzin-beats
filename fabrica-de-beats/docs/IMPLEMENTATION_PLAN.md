# Plano de implementação e estado por área

Estados: IMPLEMENTADO E TESTADO · IMPLEMENTADO, MAS NÃO TESTADO · PARCIALMENTE IMPLEMENTADO · DEPENDENTE DE SERVIÇO EXTERNO · NÃO IMPLEMENTADO · BLOQUEADO. "Testado" = nos testes deste ambiente (Python/Chromium); veja `KNOWN_ISSUES.md` para o que exige PostgreSQL, Redis, Docker, Mercado Pago ou chave de IA.

| Área | Item | Estado |
|---|---|---|
| Motor | 5 estilos × 4 caixas independentes, render real, graves corrigidos, humanização, swing por perfil, dinâmica por seção, viradas, trava de qualidade (nan/silêncio/clipping/duração) | IMPLEMENTADO E TESTADO |
| Motor | padrões musicalmente convincentes | PARCIALMENTE IMPLEMENTADO (precisa de ouvido de produtor) |
| Edição | versões, desfazer/refazer, regenerar faixa / **grupo** / **caixa inteira**, duplicar | IMPLEMENTADO E TESTADO |
| Bancada | pré-escuta por parte, volume, troca de instrumento, desfazer, salvar como projeto novo; originais nunca mudam | IMPLEMENTADO E TESTADO |
| Mixer | canais, efeitos, master, **medidores reais** (por versão) | IMPLEMENTADO E TESTADO · medidor ao vivo: NÃO IMPLEMENTADO |
| Sessão | Piano Roll básico, transporte, BPM | PARCIALMENTE IMPLEMENTADO · timeline de clipes, loop/seleção, snap, copiar/colar, autosave: NÃO IMPLEMENTADO |
| Biblioteca | 33 instrumentos, 5 kits, importar WAV, favoritos, pré-escuta, kits do usuário | IMPLEMENTADO E TESTADO · busca/tags/presets/pacotes/admin de conteúdo: NÃO IMPLEMENTADO |
| Referências | arquivo de áudio com análise real (BPM, tom, seções, ritmo, loudness) | IMPLEMENTADO E TESTADO (precisão em KNOWN_ISSUES) |
| Referências | YouTube pelo player oficial | IMPLEMENTADO E TESTADO (sem análise do áudio) |
| Exportação | WAV 16/24/32f, MP3 (ffmpeg), MIDI, stems | IMPLEMENTADO E TESTADO · escolha de taxa de amostragem: NÃO IMPLEMENTADO |
| **Planos** | Starter 3 / Pro 5 / Studio 10 gerações; novas versões de caixa; exportações, stems e IA com cotas menores; créditos que renovam e não acumulam; estorno; consumo atômico | IMPLEMENTADO E TESTADO |
| **Pagamentos** | checkout Pix/cartão, webhook assinado e idempotente, valor conferido, reconciliação, upgrade/downgrade/cancelar, carência | IMPLEMENTADO E TESTADO (provedor simulado) · adaptador Mercado Pago: DEPENDENTE DE SERVIÇO EXTERNO / NÃO TESTADO |
| **Assistente de IA** | conversa, 16 ferramentas reais, propor→autorizar→aplicar→desfazer, cota por plano, voz (Studio), histórico, LGPD, adaptadores Anthropic e OpenAI-compatível | IMPLEMENTADO E TESTADO (provedor simulado) · chave real e voz no navegador: DEPENDENTE DE SERVIÇO EXTERNO / NÃO TESTADO |
| **Proprietário** | um único e-mail, Premium ilimitado, admin, validado no servidor a cada requisição | IMPLEMENTADO E TESTADO |
| Admin | usuários, planos/limites, créditos, suspender, pagamentos, gerações, auditoria | IMPLEMENTADO E TESTADO · 2FA, gestão de instrumentos/kits: NÃO IMPLEMENTADO |
| LGPD | exportar dados, excluir conta (pagamentos ficam sem vínculo), minutas de Termos e Privacidade | IMPLEMENTADO E TESTADO · minutas: PARCIALMENTE IMPLEMENTADO (advogado) |
| Infra | Docker/Nginx/CI/PowerShell, PostgreSQL/Redis/RQ/Alembic/Argon2 reais, S3 | BLOQUEADO neste ambiente / NÃO IMPLEMENTADO (S3) |
| Marketplace | — | NÃO IMPLEMENTADO (decisões do dono pendentes) |

## Próximas prioridades sugeridas
1. **Você**: `.\scripts\setup.ps1` e `.\scripts\test.ps1` no Windows → me enviar qualquer erro (rodam os 52 testes pulados contra PostgreSQL/Redis reais).
2. **Você**: configurar `OWNER_EMAIL`, `AI_*` e o sandbox do Mercado Pago; ouvir `evidence/audio`.
3. Sessão: Piano Roll avançado (snap, velocidade, copiar/colar, atalhos, autosave) e timeline com seleção/loop/zoom.
4. Biblioteca: busca, tags, presets e pacotes de instrumentos; S3; retenção de render.
5. Cartão recorrente, 2FA do admin, fila prioritária, captcha no cadastro.
