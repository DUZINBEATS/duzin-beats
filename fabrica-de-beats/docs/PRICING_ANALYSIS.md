# Análise de preços, custo e margem

**Não é consultoria financeira nem tributária.** O que foi **medido** vem do motor real; o que depende de cotação, de tributos ou do custo da IA está marcado como **premissa** e fica em `backend/scripts/pricing_model.py` para você ajustar (`python scripts/pricing_model.py`).

## Planos aplicados (definidos por você nesta etapa)
| | Starter | Pro | Studio |
|---|---|---|---|
| Preço | grátis | R$ 29,90 / 30 dias | R$ 59,90 / 30 dias |
| Gerações (cada uma = 4 Beat Boxes) | 3 | 5 | 10 |
| Novas versões de caixa* | 3 | 10 | 20 |
| Exportações (WAV/MP3/MIDI)** | 0 | 30 | 80 |
| Stems** | 0 | 5 | 15 |
| Comandos do assistente de IA | 0 | 50 | 100 |
| IA por texto / por voz | não / não | sim / não | sim / sim |
| Armazenamento de samples · projetos | 200 MB · 5 | 3 GB · 50 | 15 GB · 200 |

\* **Decisão minha, a confirmar**: sem esta cota, "regenerar a caixa inteira" seria um jeito de gerar música sem gastar as 5 gerações do Pro. Ela custa pouco (a composição é leve; o render só ocorre ao ouvir). \*\* Valores que escolhi como "menores e equilibrados" (≈ 1,5 exportação por caixa no Pro e 2 no Studio). Todos são editáveis no painel Admin → Planos.

## Medido neste projeto (1 núcleo de CPU, motor real)
| Operação | CPU | Armazenamento |
|---|---|---|
| Geração de 4 caixas, 4 / **8** / 16 compassos | 3,4 s / **5,7 s** / 12,1 s | 4,5 / **9** / 18 MB |
| Exportar WAV 24 bits / MP3 192 kbps (16 compassos, áudio já renderizado) | 0,05 s / 0,06 s | 6,9 MB / 0,63 MB |
| Stems (render por faixa + ZIP, 16 compassos) | 5,0 s | 22 MB |
| Pico de memória do processo de render | 588 MB | — |

## Tarifas publicadas do Mercado Pago (páginas oficiais, dez/2026; confirme na sua conta)
Pix 0,99% · cartão de crédito 3,98%–4,98% (conforme prazo de recebimento) · sem mensalidade. O modelo usa 60% Pix / 40% cartão a 4,98%: **taxa média ≈ 2,6%**.

## Resultado do modelo (pior caso: cota 100% consumida; R$ 0,25/vCPU-hora a 40% de uso; R$ 0,12/GB-mês; R$ 0,50/GB de saída)
| Plano | Preço | Custo variável (imposto 6% / 12%) | Margem de contribuição | Margem |
|---|---|---|---|---|
| Starter | R$ 0 | R$ 0,04 | −R$ 0,04 (aquisição) | — |
| Pro | R$ 29,90 | R$ 2,66 / R$ 4,46 | R$ 27,24 / R$ 25,44 | 91,1% / 85,1% |
| Studio | R$ 59,90 | R$ 5,34 / R$ 8,94 | R$ 54,56 / R$ 50,96 | 91,1% / 85,1% |

**Ponto de equilíbrio** com custo fixo premissa de R$ 600–1.500/mês: Pro 23–56 assinantes (24–59 com imposto de 12%); Studio 11–28 (12–30). **Capacidade**: 1 vCPU a 60% de uso suporta, na média, ~13 mil assinantes Pro com a cota inteira consumida; o gargalo real é o **pico** (1 worker de 2 vCPU renderiza ~758 gerações/hora; cada geração ocupa ~0,6–1 GB de RAM).

## Orçamento da IA (o único custo ainda desconhecido)
O modelo põe `AI_COMMAND_BRL = 0` porque **não medi o custo do seu provedor**. Para manter ~70% de margem no Pro e no Studio sobra **≈ R$ 0,126 por comando**. Cada mensagem envia ~2–3 mil tokens de contexto (prompt + projeto + histórico) e recebe até 1.200 tokens: confira o preço do modelo escolhido antes de liberar. Voz usa o navegador (custo zero de servidor).

## Crítica direta do desenho (para decidir, não para agradar)
1. **A margem é alta demais para cotas tão baixas.** O custo medido de infraestrutura de um Pro no limite é ~R$ 2,66/mês, mas ele recebe 5 gerações (R$ 5,98 por geração). Esse limite é decisão de **produto**, não de custo. Risco: sensação de "pouco" e cancelamento. Se o objetivo é aprender a demanda, comece generoso e aperte depois; se é proteger a IA, aperte só o que usa IA.
2. **Starter com 3 gerações custa ~R$ 0,04/usuário**, mas contas descartáveis multiplicam isso: hoje há confirmação de e-mail e limite por IP, **sem captcha**. Reavalie antes de divulgar.
3. **Studio = 2× o preço do Pro** para 2× as gerações e voz. A voz não foi testada num navegador real e a "fila prioritária" ainda **não existe** (a tela marca "em breve"): enquanto isso, o Studio vende pouco além de cota. Considere lançar só Pro, ou preço de lançamento menor no Studio.
4. **Armazenamento**: cada geração de 8 compassos guarda ~9 MB e **nada expira**. 5 gerações/mês é pouco, mas o acúmulo em um ano ainda é pequeno; mesmo assim implemente retenção do cache de render.
5. **Receita**: sem renovação automática de cartão, a assinatura depende de a pessoa voltar para pagar. Isso derruba retenção; cartão recorrente é a próxima melhoria comercial.
6. Impostos, nota fiscal, estornos/chargebacks e suporte **não estão no modelo**; confirme com contador.
