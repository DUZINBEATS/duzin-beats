"""Modelo de custo e margem por plano. Edite as PREMISSAS (marcadas) com cotações reais e rode:  python scripts/pricing_model.py

Medido neste projeto (CPU de 1 núcleo, motor real): ver docs/PRICING_ANALYSIS.md.
NÃO é consultoria financeira nem tributária: impostos e custos de infraestrutura abaixo são PLACEHOLDERS a validar.
"""
from __future__ import annotations

# ---------------------------------------------------------------- MEDIDO (backend/scripts + docs/PRICING_ANALYSIS.md)
CPU_S_PER_GENERATION = 5.7      # 8 compassos, 4 caixas renderizadas (medido); 16 compassos = 12,1 s
CPU_S_PER_EXPORT = 2.0          # WAV/MP3/MIDI com nova renderização (estimativa conservadora; o medido sem render é ~0,1 s)
CPU_S_PER_STEMS = 3.0           # render por faixa + ZIP, 8 compassos (medido 5,0 s para 16 compassos)
CPU_S_PER_REGEN = 1.5           # nova versão de UMA caixa: só a composição é gerada; o render acontece quando a pessoa ouve (~1,4 s por caixa)
MB_PER_GENERATION = 9.0         # WAV 16 bits estéreo das 4 caixas (medido)
MB_EGRESS_PER_GENERATION = 18.0 # cada caixa baixada ~2x (premissa de uso)

# ---------------------------------------------------------------- PUBLICADO pelo Mercado Pago (páginas oficiais, consultadas em dez/2026; confirme na SUA conta)
FEE_PIX = 0.0099
FEE_CARD_WORST = 0.0498         # cartão de crédito recebido na hora; 3,98%-4,49% se esperar 14/30 dias
SHARE_PIX = 0.60                # PREMISSA: proporção de pagamentos por Pix

# ---------------------------------------------------------------- PREMISSAS A SUBSTITUIR POR COTAÇÃO REAL
VCPU_HOUR_BRL = 0.25            # preço de 1 vCPU-hora (placeholder)
UTILIZATION = 0.40              # fração útil da CPU contratada (sobra para picos)
STORAGE_GB_MONTH_BRL = 0.12     # armazenamento de objetos
EGRESS_GB_BRL = 0.50            # saída de dados (pode ser 0 em alguns provedores/CDN)
TAX_SCENARIOS = (0.06, 0.12)    # PLACEHOLDER: imposto sobre a receita (depende do regime; veja com contador)
FIXED_MONTHLY_BRL = (600, 1500) # PLACEHOLDER: app + banco + Redis + e-mail + monitoramento + domínio
AI_COMMAND_BRL = 0.0            # PREENCHA com o custo real do SEU provedor de IA por comando (veja docs/AI_ASSISTANT.md); 0 = ainda não sei

PLANS = {  # price R$, gerações, novas versões de caixa, exportações, stems, comandos de IA (cotas definidas pelo proprietário; veja DEFAULT_PLANS em app/billing/plans.py)
    "starter": (0.0, 3, 3, 0, 0, 0), "pro": (29.90, 5, 10, 30, 5, 50), "studio": (59.90, 10, 20, 80, 15, 100),
}


def model(name: str, tax: float) -> dict:
    price, gens, regens, exports, stems, ai = PLANS[name]
    cpu_s = gens * CPU_S_PER_GENERATION + regens * CPU_S_PER_REGEN + exports * CPU_S_PER_EXPORT + stems * CPU_S_PER_STEMS
    compute = cpu_s / 3600 / UTILIZATION * VCPU_HOUR_BRL
    storage = (gens + regens / 4) * MB_PER_GENERATION / 1024 * STORAGE_GB_MONTH_BRL  # primeiro mês; acumula enquanto o usuário não apaga
    egress = (gens + regens / 4) * MB_EGRESS_PER_GENERATION / 1024 * EGRESS_GB_BRL
    fee = price * (SHARE_PIX * FEE_PIX + (1 - SHARE_PIX) * FEE_CARD_WORST)
    ai_cost = ai * AI_COMMAND_BRL
    taxes = price * tax
    variable = compute + storage + egress + fee + ai_cost + taxes
    return {"plano": name, "preço": price, "cpu_s_mês": round(cpu_s), "computação": round(compute, 2), "armazenamento": round(storage, 2), "saída_de_dados": round(egress, 2),
            "taxa_pagamento": round(fee, 2), "imposto": round(taxes, 2), "IA": round(ai_cost, 2), "custo_variável": round(variable, 2), "margem_contribuição": round(price - variable, 2),
            "margem_%": round(100 * (price - variable) / price, 1) if price else None}


if __name__ == "__main__":
    for tax in TAX_SCENARIOS:
        print(f"\n== Cenário de imposto {tax:.0%} (quota 100% consumida: pior caso) ==")
        for name in PLANS:
            print(model(name, tax))
        for fixed in FIXED_MONTHLY_BRL:
            for name in ("pro", "studio"):
                m = model(name, tax)["margem_contribuição"]
                print(f"   ponto de equilíbrio com custo fixo R$ {fixed}/mês só com {name}: {-(-fixed // m):.0f} assinantes")
    _, g, r, e, st, _ai = PLANS["pro"]
    cpu_per_pro = g * CPU_S_PER_GENERATION + r * CPU_S_PER_REGEN + e * CPU_S_PER_EXPORT + st * CPU_S_PER_STEMS
    for tax in TAX_SCENARIOS[:1]:
        for name in ("pro", "studio"):
            m = model(name, tax)
            print(f"Orçamento de IA que ainda deixa 70% de margem no {name} (imposto {tax:.0%}): R$ {max(0.0, m['margem_contribuição'] - 0.7 * PLANS[name][0]):.2f}/mês = R$ {max(0.0, m['margem_contribuição'] - 0.7 * PLANS[name][0]) / PLANS[name][5]:.3f} por comando")
    per_vcpu_month = 730 * 3600 * 0.6
    print(f"\nCapacidade: 1 vCPU a 60% de uso suporta ~{per_vcpu_month / cpu_per_pro:.0f} assinantes Pro com a quota TODA consumida (média; o pico concentra).")
    print(f"Fila: 1 worker de 2 vCPU renderiza ~{2 * 3600 * 0.6 / CPU_S_PER_GENERATION:.0f} gerações/hora; cada uma ocupa ~0,6-1 GB de RAM no pico.")
