---
name: studio-ui-design
description: 'Identidade visual e regras de interface do estúdio da Fábrica de Beats (React + Vite + TS): as quatro caixas coloridas, waveform real, piano roll, mixer, bancada, estados de carregamento/erro, acessibilidade e mobile. Use sempre que criar ou alterar telas, componentes, CSS, textos de interface ou fluxos do frontend, mesmo que o pedido seja só "melhorar o visual" ou "arrumar o layout".'
---

# Interface do estúdio

Leia também a skill `frontend-design` antes de desenhar algo novo.

## Direção visual
- **Elemento memorável: as quatro caixas.** Cada Beat Box tem uma cor própria (caixa 1 cobalto `#2F5BFF`, 2 âmbar `#F2B705`, 3 magenta `#E5387A`, 4 jade `#13A37F`). A cor identifica a caixa na onda, nas faixas e na bancada — e em nenhum outro lugar. O restante da interface é neutro (tinta azul-marinho `#101A2E`, névoa `#EDEFF2`, branco, linha `#D5D9E0`).
- **Tipografia sem baixar fontes** (CSP restritivo): títulos em `Bahnschrift, "DIN Alternate", "Arial Narrow", system-ui` (condensada, estilo rótulo de máquina de bateria); texto em `"Segoe UI Variable Text", "Segoe UI", system-ui`.
- Evite os vícios de interface genérica: rótulos em CAIXA ALTA, "→" nos botões, metadados com pontos médios, "PALAVRA — fragmento", cartões idênticos com sombra igual, gradientes decorativos.
- Movimento só quando responde a uma ação (tocar, salvar, expandir). Respeite `prefers-reduced-motion`.

## Regras de produto na tela
- Todo número exibido é medido ou definido pelo usuário; estimativas dizem "estimado".
- Texto em português do Brasil, frase normal, verbos de ação: "Gerar quatro caixas", "Ouvir", "Editar", "Regenerar faixa", "Combinar na bancada", "Exportar WAV". A mesma ação mantém o mesmo nome no botão e na confirmação.
- Erros explicam o que houve e como resolver; nunca "algo deu errado". Estados vazios convidam à ação.
- Progresso de geração vem do servidor (percentual real); nunca barra falsa.
- O Mixer mostra **somente** as faixas que existem no beat selecionado.

## Qualidade mínima
Teclado: foco visível e ordem lógica. Contraste AA. Alvos de toque ≥ 44 px. Layout de 360 px a desktop (caixas em linha no desktop; rolagem com encaixe no celular). Nenhum `<script>` ou `<style>` inline nem atributo `style` no HTML (CSP `script-src 'self'; style-src 'self'`); estilos aplicados pelo React via CSSOM são permitidos. Tokens e componentes em `frontend/src/styles` e `frontend/src/components`.

## Teste
`frontend/e2e/` (Playwright) abre o app real contra a API em memória e percorre: cadastro → login → projeto → gerar → quatro caixas → tocar → editar → combinar → exportar.

## Bancada de Combinação (regra de produto)
Fica ABAIXO das quatro caixas, **fechada por padrão** (`<details>`), e só abre quando a pessoa clica. Deve permitir: ouvir cada parte antes de combinar, ajustar o volume da parte, trocar instrumentos, desfazer/refazer as escolhas e salvar como novo projeto. As caixas originais nunca mudam (o teste E2E confere isso).

## Logotipo
Arquivos em `docs/brand/` (SVG com texto em curvas + PNGs). O selo são quatro barras de equalizador com topo inclinado (telhado de fábrica) nas cores das quatro caixas. Use `logo-horizontal.svg` em fundo claro e `logo-horizontal-dark.svg` em fundo escuro; área de respiro mínima = largura de uma barra; tamanho mínimo do selo 16 px. Não recolorir, esticar nem trocar as cores das barras.
