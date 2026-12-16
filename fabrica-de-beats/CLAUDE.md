# Fábrica de Beats — instruções do projeto

Plataforma de criação de beats: cada geração produz **exatamente quatro Beat Boxes independentes**, editáveis, combináveis de forma não destrutiva e exportáveis (WAV, MP3, MIDI, stems).

Leia as skills em `.claude/skills/` antes de trabalhar:
- `fabrica-de-beats-engineering` — regras inegociáveis, mapa do repositório, formato de relatório.
- `beat-engine-verification` — como provar que o áudio e a geração funcionam.
- `studio-ui-design` — identidade visual e regras de interface.
- `windows-delivery` — como documentar e entregar para o proprietário (Windows + VS Code).
- `audio-dsp-engineering` — como escrever código de áudio (síntese, efeitos, render, exportação) dentro do orçamento de memória de 4 GB.
- `reference-analysis` — separação de fontes, análise musical e MIDI da referência, com a precisão medida e como mudar sem regredir.
- `reference-beat-generation` — como a referência vira quatro caixas, os limites de originalidade e licença e como provar a influência.

Documentos: `docs/PROJECT_AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/TECHNICAL_DECISIONS.md`, `docs/KNOWN_ISSUES.md`, `docs/SECURITY.md`, `docs/REFERENCE_ENGINE.md`, `docs/PIPELINE_AUDIT.md`.

Nunca invente resultados de teste, nunca simule geração musical, nunca coloque segredos no código.


## Regras acrescentadas na etapa de planos, assistente e proprietário
- **Limites de plano só valem no servidor** (`BillingService`). Nunca esconder botão como se fosse controle. Tudo que consome (gerações, novas versões de caixa, exportações, stems, comandos de IA) usa `consume`/`refund`.
- **Proprietário = UM e-mail** (`OWNER_EMAIL`), verificado e ativo, decidido a cada requisição em `app/security/owner.py`. O papel `admin` gravado no banco NÃO vale para ninguém mais. Não criar rota, flag ou parâmetro que conceda isso.
- **Assistente de IA propõe; o usuário autoriza.** Nenhuma ferramenta executa sem `POST /assistant/actions/<id>/approve`. Ids vindos do modelo são desconfiados (dono + projeto da conversa) e todo argumento passa pelos validadores de sempre.
- Chaves (IA, pagamentos) só por variável de ambiente. Provedor de IA e de pagamento são trocáveis por adaptadores.
