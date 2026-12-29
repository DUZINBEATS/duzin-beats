# Vila Maracujá: regras de quem mexe aqui

O jogo mora em `jogo/`. O resto do repositório é um site Next.js ainda no modelo de fábrica; não faz parte do jogo.

## Antes de mexer

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): pastas, planta × mundo, quadro, memória, testes.
- [docs/COMO-FAZER.md](docs/COMO-FAZER.md): receita de missão, pessoa, loja, veículo, lugar e aplicativo.
- [docs/ARVORE.md](docs/ARVORE.md): tudo que foi pedido, o que está pronto e a ordem.
- [docs/HISTORIA.md](docs/HISTORIA.md): a história principal, a de cada lugar e qual missão abre cada sistema.

## Antes de mandar

1. `npm run verificar` (segundos) e `npm run teste` (minutos), dentro de `jogo/`.
2. `public/jogo.html` é gerado por `npm run build`. Nunca editar à mão.
3. Galho novo pronto: marcar em `docs/ARVORE.md` e escrever em `docs/MUDANCAS.md`.

## O que não muda

- Código, comentário e texto em português do Brasil. Texto para o jogador é curto, com humor, no jeito da pessoa que fala.
- Tudo inventado: marca, lugar, música, veículo, gente. Nada de marca real, logotipo, nem foto ou rosto de pessoa conhecida. O povo usa cabeças licenciadas (Rocketbox, MIT) misturadas entre si. Os créditos obrigatórios (moto e plantas CC BY 4.0, Rocketbox MIT) não podem sair do jogo nem do README.
- O Ícaro fica como o dono do jogo aprovou: rosto, cabelo e corpo não mudam sem ele pedir.
- Um HTML só, sem pedir nada da internet, para celular primeiro.
- Todo adulto de paquera, noite e trabalho tem 21 anos ou mais na ficha. Intimidade é porta fechada e tela escura.
- Crime, droga, bebida e arma têm consequência e não ensinam nada do mundo real. Pobreza, crime, enquadro e papel no romance nunca dependem de cor de pele.
- Chave de API e dado pessoal nunca entram no repositório nem no HTML.
