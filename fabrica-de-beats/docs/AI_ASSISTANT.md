# Assistente de IA — "Parceiro de Estúdio"

**Estado:** orquestração, segurança, cotas, interface e adaptadores **IMPLEMENTADOS E TESTADOS** com um provedor roteirizado e um servidor HTTP local que imita as APIs. **NÃO testado com um provedor real nem com voz num navegador real** (precisa da sua chave e de um navegador com microfone). Sem `AI_PROVIDER`/`AI_API_KEY` o assistente responde "não configurado" — nada é simulado.

## O que ele é
Um parceiro de produção em português do Brasil que entende funk, trap, drill, pagode e sertanejo (BPM típicos, padrões, timbres, harmonia, estrutura, mixagem), conversa por **texto** (Pro e Studio) e **voz** (Studio), e **propõe alterações reais** na sessão. Original: o comportamento vem do prompt do projeto (`backend/app/assistant/prompt.py`), não de um produto de terceiros. A qualidade da conversa depende do modelo que você configurar.

## Regra central: propor ≠ executar
O modelo só devolve **propostas** (chamadas de ferramenta). Cada uma vira um cartão com texto claro e botões **Aplicar / Recusar** (as que substituem conteúdo pedem "Aplicar mesmo assim"). **Nada roda sem `POST /assistant/actions/<id>/approve`.** Ao aprovar, o servidor executa pelos serviços normais (mesmos validadores, dono, plano, versão nova, desfazer no Histórico). Seguir a conversa sem decidir marca a proposta como ignorada e informa o modelo.

## Ferramentas (16) = operações reais
`set_bpm`, `set_swing`, `transpose`, `swap_instrument`, `set_mixer`, `set_effects`, `set_master`, `set_notes`, `add_track`, `remove_track`, `rename_box`, `regenerate_group`, `regenerate_box` (gasta 1 crédito de nova versão), `combine_parts`, `undo`, `redo`.

## Proteções (testadas)
- Ids inventados, de outro usuário ou de **outro projeto** são descartados; argumentos extras/inválidos também (ensaio sem gravar). No máximo 6 propostas por resposta.
- O contexto enviado ao modelo tem **só** o projeto da conversa do próprio usuário (nomes higienizados contra injeção de instruções), a lista de instrumentos/efeitos e as regras. **Nunca áudio.**
- Cota por plano: **Pro 50** e **Studio 100** comandos/mês (1 por mensagem); falha do provedor devolve o comando e não grava a mensagem. Starter: sem assistente. Voz: só Studio. Proprietário: ilimitado.
- Conversas ficam no banco, são exportadas e apagadas junto com a conta (LGPD). A auditoria registra metadados (ferramentas, tamanho), **não o texto**.

## Voz
Entrada por `SpeechRecognition` e saída por `speechSynthesis` **do navegador** (pt-BR; Chrome/Edge/Safari; exige microfone permitido). Custo zero para o servidor; o servidor recusa mensagens marcadas como voz para planos sem voz. Não há STT/TTS de provedor.

## Como ligar
```
AI_PROVIDER=anthropic          # ou openai (qualquer servidor compatível com a API de chat da OpenAI, via AI_BASE_URL)
AI_API_KEY=...                 # só no .env/gerenciador de segredos
AI_MODEL=...                   # um modelo com suporte a chamadas de ferramenta
```
Trocar de provedor = mudar essas variáveis (adaptadores em `app/assistant/provider.py`). Valide com **uma conta de teste**: peça "muda o BPM para 130", confira a proposta, aplique e desfaça.

## O que depende de você
Provedor e chave de IA, **custo real por comando** (preencha `AI_COMMAND_BRL` em `backend/scripts/pricing_model.py`; o orçamento que mantém ~70% de margem é ≈ R$ 0,126 por comando), política de privacidade do provedor escolhido (o contexto do projeto vai para ele) e teste manual da voz.
