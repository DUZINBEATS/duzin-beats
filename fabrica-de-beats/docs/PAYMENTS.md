# Pagamentos e assinatura

**Estado: lógica do servidor IMPLEMENTADA E TESTADA com um provedor simulado nos testes. O adaptador do Mercado Pago está ESCRITO mas NÃO foi executado contra o sandbox nem a produção do Mercado Pago (sem rede e sem credenciais neste ambiente). Valide no sandbox antes de vender.**

## Modelo
Assinatura **pré-paga por período de 30 dias**, paga por **Pix ou cartão** (Checkout Pro do Mercado Pago). Cada pagamento aprovado soma 30 dias. **Não há renovação automática** (isso exigiria a assinatura recorrente de cartão do provedor: NÃO implementado). Os créditos renovam a cada ciclo de 30 dias e **não acumulam**. Sem linha de assinatura = plano Starter (créditos por mês-calendário).

## Fluxo seguro
1. `POST /billing/checkout {plan, method}`: grava o pedido (`pending`) **antes** de falar com o provedor, cria a preferência de pagamento com `external_reference` = id do pedido e devolve o link. Reenvio/clique duplo devolve o mesmo pedido aberto (30 min): **sem cobrança duplicada**.
2. O navegador vai ao checkout do provedor e volta para `/account?payment=<id>`. **O retorno não ativa nada.** A tela consulta `GET /billing/payments/<id>`, e o servidor confirma **no provedor**.
3. O provedor chama `POST /api/v1/billing/webhooks/mercadopago`. O servidor: verifica a **assinatura HMAC** (`x-signature`, `x-request-id`, `data.id`) → registra o evento (único) → **consulta o pagamento na API do provedor** (nunca confia no corpo recebido) → confere **valor e moeda** contra o pedido → só então aprova e ativa o plano. Tudo idempotente (webhook repetido não soma dias de novo).
4. Valor divergente → pedido `mismatch`, nada é ativado, evento auditado. Estorno/chargeback → plano revogado na hora.
5. Webhook perdido: `flask billing-reconcile` (agende a cada 10 min) ou botão no painel admin consulta os pendentes no provedor; pedidos não pagos há 24 h viram `expired`.

## Regras comerciais implementadas
- **Upgrade**: paga o preço do novo plano menos o valor proporcional do que sobrou do atual; novo ciclo de créditos começa na confirmação.
- **Downgrade**: não se paga um plano mais barato durante um período ativo; agenda-se a troca para o fim do período (`/billing/downgrade`).
- **Renovação antecipada** soma 30 dias ao fim atual. **Vencimento**: carência de `BILLING_GRACE_DAYS` (mantém o plano, sem créditos novos); depois volta ao Starter (dados preservados).
- **Cancelar** marca "não renovar" (não há cobrança automática a interromper). Reembolso: política **não definida** (veja BUSINESS_DECISIONS.md).
- Créditos: gerações, exportações, stems e comandos de IA. Consumo atômico no banco (linha travada); falha de geração/exportação **devolve** o crédito (uma vez só).

## Ligar o Mercado Pago (passo a passo)
1. Crie uma aplicação em *Mercado Pago Developers* → obtenha as **credenciais de teste** (`TEST-...`) e a **assinatura secreta** do webhook.
2. No `.env`: `PAYMENTS_PROVIDER=mercadopago`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `API_PUBLIC_URL` (URL pública, ex.: túnel https em desenvolvimento).
3. No painel do Mercado Pago, cadastre a URL de notificação `https://SUA-API/api/v1/billing/webhooks/mercadopago` (evento *Pagamentos*).
4. Rode o roteiro de validação no **sandbox**: pagar com Pix de teste e com cartões de teste aprovado/recusado; conferir `payments.status`, ativação do plano, webhook duplicado, valor divergente, `flask billing-reconcile`. Só depois troque para a credencial real.
5. Tarifas (publicadas pelo Mercado Pago, consultadas em dez/2026; **confirme na sua conta**): Pix 0,99%; cartão de crédito 3,98% a 4,98% conforme o prazo de recebimento; sem mensalidade.

## Não implementado (pagamentos)
Cartão recorrente automático · cupons e pacotes de créditos (a estrutura de consumo aceita créditos extras via painel admin) · notas fiscais · conciliação financeira contábil · reembolso pela interface (faça no painel do provedor; o estorno chega por webhook e revoga o plano).
