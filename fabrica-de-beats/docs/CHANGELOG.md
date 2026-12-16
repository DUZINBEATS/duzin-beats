# O que mudou nesta etapa

## Planos e cobrança
- Cotas novas: **Starter 3 · Pro 5 · Studio 10 gerações/mês** (cada uma = 4 Beat Boxes); exportações Pro 30/Studio 80, stems 5/15, **IA 50/100** comandos; IA por texto no Pro, texto e voz no Studio.
- Nova cota **"novas versões de caixa"** (3/10/20) para que regenerar a caixa inteira não burle as gerações (decisão minha, a confirmar).
- Preço, cotas e recursos editáveis em Admin → Planos.

## Modo proprietário
- Um único e-mail (`OWNER_EMAIL`): administrador + plano interno ilimitado, decidido no servidor; `create-admin` só aceita esse e-mail e assume contas pré-cadastradas.

## Assistente de IA "Parceiro de Estúdio"
- Conversa por texto e voz, 16 ferramentas reais, **propor → autorizar → aplicar → desfazer**, cota por plano, histórico, LGPD; adaptadores Anthropic e OpenAI-compatível.

## Também nesta rodada (etapa anterior, agora entregue junto)
- Qualidade do áudio (graves, humanização, swing, viradas, trava de qualidade), regeneração de grupo e de caixa inteira, medidores reais do Mixer, Bancada de Combinação nova, logotipo, referência por arquivo com análise real, planos/pagamentos/webhook/reconciliação, painel admin, LGPD (exportar/excluir), minutas de Termos e Privacidade, comandos `create-admin`/`billing-reconcile`/`recover-stale-jobs`.

## Correções encontradas pelos testes
- Origem dos limites de projeto/armazenamento (plano quando ativo, configuração caso contrário); colisão de ciclo de créditos entre assinaturas; estorno sem carência; `create-admin` com import errado; teste do assistente descobriu o corte de 6 propostas antes da validação (agora válidas não perdem vaga para inválidas).

## Investigação da captura de falha antiga
`falha.png` vinha de uma execução anterior do E2E que acusou "erro de console" por causa dos 401 esperados da autenticação. O teste passou a separar 401/403 esperados de erros reais; o arquivo foi removido do pacote.
