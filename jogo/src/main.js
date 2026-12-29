import * as mapa from './mundo/mapa/mapa.js';
import * as colisao from './mundo/mapa/colisao.js';
import { W } from './mundo/mapa/medida.js';
import { CORTE } from './grafico/horizonte.js';
import { Jogo } from './jogo/jogo.js';
import { entrada, ligaEntrada } from './nucleo/entrada.js';
import { estado, salva, noTeste } from './nucleo/estado.js';
import { eventos } from './nucleo/eventos.js';
import { som } from './nucleo/som.js';
import { $, troca, mostra, cria } from './tela/hud.js';
import { CFG } from './config.js';
import * as poses from './gente/poses/index.js';
import { pacote } from './nucleo/acervo.js';
import { acabou, confere, conta } from './nucleo/diario.js';

const TECLADO = [
  ['Andar ou dirigir', 'W A S D ou setas'],
  ['Olhar', 'arrastar o mouse'],
  ['Correr / grau na moto', 'segurar Shift'],
  ['Pular, escalar muro', 'Espaço'],
  ['Freio de mão', 'Espaço (no carro)'],
  ['RL na moto', 'Espaço correndo'],
  ['Borrachão', 'Espaço + acelerar, parado'],
  ['Falar, subir, usar', 'E'],
  ['Celular', 'T'],
  ['Mapa', 'M'],
  ['Trocar câmera (4 vistas)', 'C'],
  ['Buzina', 'H'],
  ['Capuz do moletom', 'K'],
  ['Foto sem tela', 'O'],
  ['Pausa', 'P'],
];
const TOQUE = [
  ['Andar ou virar', 'polegar esquerdo ou as setas'],
  ['Mapa grande', 'tocar no mapinha'],
  ['Olhar', 'arrastar do lado direito'],
  ['Correr', 'segurar o boneco correndo'],
  ['Escalar muro', 'pular de frente para ele'],
  ['Nadar', 'entrar no mar ou na lagoa'],
  ['Virar o carro', 'girar o volante da tela; na pausa dá para trocar por setas'],
  ['Trocar câmera', 'botão da máquina: perto, média, longe e primeira pessoa'],
  ['Grau', 'segurar o botão da moto empinada; lá em cima o acelerador segura e o freio desce'],
  ['RL', 'correndo, segurar o botão da traseira levantada'],
  ['Borrachão', 'parado, botão do RL + acelerador'],
  ['Ver a missão de novo', 'tocar na plaquinha dela'],
  ['Descer', 'parar e tocar em DESCER'],
];
const CREDITOS = [
  [
    'Moto Ligeira 160',
    'a partir de “CG 160”, de rafaazx1000 (sketchfab.com/rafaazx1000), licença CC BY 4.0. Marca e nome tirados, malha refeita em três níveis, cores novas.',
  ],
  [
    'Folhas das plantas',
    'recortadas de modelos do Sketchfab, licença CC BY 4.0, e remontadas: “Coconut Palm” e “Curly Palm”, de evolveduk; “Mango Tree”, de stealth86; “Chinese Banyan (Ficus Microcarpa)”, de Valery.Li; “Tropical plant”, de adam127; “Tropical Plant”, de alint; “Plant Bush”, de Batuhan13; “Photorealistic Bush”, de Adrian Sheremet; “Real Bush”, de Marbles studio.',
  ],
  ['Fotos do chão, das paredes e das nuvens', 'Poly Haven, domínio público (CC0). Obrigado.'],
  [
    'Corpo, rosto e roupa do povo da vila',
    'a partir da Microsoft Rocketbox Avatar Library, Copyright (c) 2020 Microsoft, licença MIT (texto no fim). Rostos misturados entre si, roupas repintadas, malha refeita.',
  ],
  ['Corpo do Ícaro', 'base MakeHuman, dados CC0. Rosto, roupa, cabelo e texturas feitos para o jogo.'],
  ['Motor 3D', 'Three.js, licença MIT.'],
  ['Letras', 'Permanent Marker (Apache 2.0), Barlow Condensed e Rubik (OFL).'],
  [
    'Marcas, lugares e pessoas',
    'são todos inventados. Empinar moto na rua é infração e derruba gente de verdade: grau só em pista.',
  ],
  [
    'MIT License (Microsoft Rocketbox, Three.js e fflate)',
    'Copyright (c) 2020 Microsoft. Copyright (c) 2010-2026 three.js authors. Copyright (c) 2023 Arjun Barrett. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
  ],
];

function controles() {
  const l = entrada.toque ? TOQUE : TECLADO;
  $('controles').replaceChildren(...l.map(([a, b]) => cria('div', [cria('span', a), cria('b', b)])));
  document.body.classList.toggle('toque', entrada.toque);
}
async function telaCheia() {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch {
    /* iPhone e páginas embutidas não deixam; segue o jogo */
  }
}
function arcosDoGrau() {
  const G = CFG.grau;
  const p = (v) => {
    const a = Math.PI * (1 - v / G.limite);
    return [60 + 52 * Math.cos(a), 60 - 52 * Math.sin(a)];
  };
  const arco = (a, b) => `M${p(a).join(' ')}A52 52 0 0 1 ${p(b).join(' ')}`;
  $('grau-zona').setAttribute('d', arco(...G.zona));
  $('grau-perigo').setAttribute('d', arco(G.zona[1], G.limite));
}

async function monta() {
  // as placas e as estampas usam as fontes: espera antes de pintar
  await Promise.all(
    [
      '40px "Permanent Marker"',
      '700 20px Rubik',
      '600 20px "Barlow Condensed"',
      '800 20px "Barlow Condensed"',
      'italic 900 20px "Barlow Condensed"',
    ].map((f) => document.fonts.load(f, 'ÃÇÉ')),
  ).catch(() => {});
  const b = $('joga');
  const rot = $('joga-texto');
  const barra = $('carregando');
  await new Promise((r) => setTimeout(r, 30));
  let jogo;
  try {
    jogo = await Jogo.cria($('palco'), (f) => {
      barra.style.width = Math.round(f * 100) + '%';
      troca(
        rot,
        f < 0.55 ? 'Montando o bairro…' : f < 0.83 ? 'Chamando o pessoal…' : f < 1 ? 'Lavando os carros…' : 'Quase lá…',
      );
    });
  } catch (e) {
    console.error(e);
    troca(rot, 'Este navegador não abriu o 3D (precisa de WebGL 2)');
    return;
  }
  window.jogo = jogo;
  window.entrada = entrada;
  window.estado = estado;
  window.eventos = eventos;
  window.mundo = { ...mapa, ...colisao, W, CORTE, pacote };
  window.CFG = CFG;
  window.poses = poses; // console e testes
  entrada.toque = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  controles();
  arcosDoGrau();
  ligaEntrada({
    palco: $('palco'),
    alavanca: $('alavanca'),
    pino: $('pino'),
    volante: $('volante'),
    botoes: document.querySelectorAll('#hud [data-acao]'),
    aoTocar: controles,
  });
  troca(
    $('teclas'),
    'WASD anda · mouse olha · Shift corre / grau\nEspaço pula · E usa · T celular · M mapa · C câmera · P pausa',
  );
  setTimeout(() => mostra($('teclas'), false), 90000);

  barra.style.width = '0';
  b.disabled = false;
  troca(rot, estado.marcas.acordou ? 'Continuar a história' : 'Jogar a história');
  mostra($('testa'), true);
  const entra = (faz) => {
    jogo.ritmo.toque();
    som.liga();
    som.clique();
    if (entrada.toque) telaCheia();
    faz();
  };
  for (const [e, faz] of [
    [b, () => jogo.comeca()],
    [$('testa'), () => jogo.troca('teste')],
  ]) {
    e.addEventListener('click', () => entra(faz));
    e.addEventListener('pointerup', (ev) => {
      if (ev.pointerType === 'touch') {
        entrada.toque = true;
        controles();
      }
    });
  }
  const rotSom = () => troca($('p-som'), 'Som: ' + (estado.opcoes.som ? 'ligado' : 'desligado'));
  const NOMES = { auto: 'automático', bonito: 'bonito', leve: 'leve' };
  const rotGraf = () => troca($('p-grafico'), 'Gráfico: ' + NOMES[estado.opcoes.grafico]);
  rotSom();
  rotGraf();
  $('p-continua').onclick = () => jogo.pausa(false);
  $('p-moto').onclick = () => {
    jogo.pausa(false);
    jogo.hud.aviso(jogo.chama(), 3);
  };
  $('p-som').onclick = () => {
    som.alterna();
    salva();
    rotSom();
  };
  $('p-grafico').onclick = () => {
    const l = Object.keys(NOMES);
    estado.opcoes.grafico = l[(l.indexOf(estado.opcoes.grafico) + 1) % 3];
    salva();
    rotGraf();
    jogo.ritmo.prende(estado.opcoes.grafico);
    jogo.desenha(0);
  };
  const rotQps = () => {
    troca($('p-qps'), 'Mostrar FPS: ' + (estado.opcoes.qps ? 'sim' : 'não'));
    mostra($('qps'), estado.opcoes.qps);
  };
  rotQps();
  $('p-qps').onclick = () => {
    estado.opcoes.qps = !estado.opcoes.qps;
    salva();
    rotQps();
  };
  // o que a lente faz com a imagem (grafico/lente.js), cada coisa com o seu botão
  const LENTE = { granulado: 'Granulado de filme', borrao: 'Borrão de velocidade', tontura: 'Tela torta de tonto' };
  for (const [id, nome] of Object.entries(LENTE)) {
    const rot = () => troca($('p-' + id), `${nome}: ${estado.opcoes[id] ? 'sim' : 'não'}`);
    rot();
    $('p-' + id).onclick = () => {
      estado.opcoes[id] = !estado.opcoes[id];
      salva();
      rot();
      jogo.desenha(0);
    };
  }
  $('p-tela').onclick = telaCheia;
  $('p-sens').value = estado.opcoes.sensibilidade;
  $('p-sens').oninput = (e) => {
    estado.opcoes.sensibilidade = +e.target.value;
    salva();
  };
  const rotVirar = () => troca($('p-virar'), 'Carro: ' + (estado.opcoes.volante ? 'volante' : 'setas'));
  rotVirar();
  $('p-virar').onclick = () => {
    estado.opcoes.volante = !estado.opcoes.volante;
    salva();
    rotVirar();
  };
  $('p-painel').onclick = () => {
    jogo.pausa(false);
    jogo.celular.abre('teste');
  };
  const ocupado = () =>
    (jogo.dialogo.aberto || jogo.semTela || jogo.travas > 0) && (jogo.hud.aviso('Espera essa cena acabar.', 2), true);
  $('p-teste').onclick = () => {
    jogo.pausa(false);
    if (!ocupado()) jogo.troca(noTeste() ? 'historia' : 'teste');
  };
  $('p-credito').onclick = () => {
    jogo.pausa(false);
    jogo.folha(
      'Créditos',
      CREDITOS.map(([a, t]) => cria('section', [cria('h3', a), cria('p', t)])),
    );
  };
  let certeza = 0;
  $('p-zera').onclick = (e) => {
    if (Date.now() - certeza < 4000) {
      if (noTeste()) {
        jogo.pausa(false);
        if (ocupado()) return;
      }
      jogo.zera();
    } else {
      certeza = Date.now();
      troca(e.target, 'Toque de novo para apagar o progresso');
      setTimeout(() => troca(e.target, rotZera()), 4000);
    }
  };
  const rotZera = () => (noTeste() ? 'Começar o teste do zero' : 'Recomeçar a história');
  jogo.aoPausar = () => {
    mostra($('p-painel'), noTeste());
    troca($('p-teste'), noTeste() ? 'Voltar para a história' : 'Ir para o modo teste');
    troca($('p-zera'), rotZera());
    rotVirar();
    rotSom();
    rotGraf();
  };

  addEventListener('resize', () => jogo.redimensiona());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && jogo.estadoJogo === 'jogo') jogo.pausa(true);
  });
  addEventListener('pagehide', () => jogo.estadoJogo !== 'capa' && jogo.lembra());
  $('palco').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    jogo.semPlaca = true;
    jogo.pausa(true);
  });
  $('palco').addEventListener('webglcontextrestored', () => jogo.recupera());

  const R = jogo.ritmo;
  const sinal = $('qps');
  let ultimo = 0; // hora do último quadro desenhado; 0 = acabou de voltar de uma pausa
  let queixa = '';
  let some = 0;
  let pior = 0;
  R.aoTravar = (sim) => {
    if (jogo.estadoJogo !== 'jogo' || !sim || R.avisou) return;
    R.avisou = true;
    jogo.hud.aviso(
      'Seu celular está segurando o jogo em 30 quadros. Costuma ser economia de bateria: desligue o Modo Pouca Energia em Ajustes > Bateria.',
      8,
    );
  };
  jogo.r.setAnimationLoop((agora) => {
    if (jogo.manual) {
      R.ult = ultimo = 0;
      return;
    } // os testes assumem o relógio
    if (jogo.mapao.aberto) {
      ultimo = 0;
      jogo.passo(0);
      R.escuta(agora);
      entrada.fimDoQuadro();
      return;
    }
    if (entrada.pulso('pausa')) jogo.pausa();
    if (jogo.estadoJogo === 'pausa' || jogo.semPlaca) {
      ultimo = 0;
      R.escuta(agora);
      entrada.fimDoQuadro();
      return;
    }
    R.situa(jogo.jogador.veiculo ? 'roda' : 'pe');
    if (jogo.travas) R.sossego(agora);
    const dt = R.bate(agora);
    if (!dt) return;
    const travou = ultimo && confere(agora - ultimo, R.n * R.T, agora, jogo.lugar);
    ultimo = agora;
    if (agora > some) {
      queixa = '';
      pior = 0;
    }
    if (travou && travou.ms >= pior) {
      queixa = '\n' + conta(travou); // travadinha logo depois não apaga a travada grande
      pior = travou.ms;
      some = agora + 8000;
    }
    const t0 = performance.now();
    if (jogo.estadoJogo === 'jogo') jogo.passo(dt);
    else jogo.vitrine(dt);
    const t1 = performance.now();
    jogo.desenha(dt);
    const js = performance.now() - t0;
    R.custou(js);
    acabou(js, t1 - t0);
    if (estado.opcoes.qps) {
      if (travou || R.quadros % 20 === 0) troca(sinal, R.rotulo + queixa);
      if (R.quadros === 9) R.mira(jogo.r.getContext());
    }
  });
}
monta();
