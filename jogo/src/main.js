import { Jogo } from './jogo.js';
import { entrada, ligaEntrada } from './nucleo/entrada.js';
import { estado, salva } from './nucleo/estado.js';
import { som } from './nucleo/som.js';
import { $, troca, mostra } from './ui/hud.js';
import { CFG } from './config.js';

const TECLADO = [['Andar ou dirigir', 'W A S D ou setas'], ['Olhar', 'arrastar o mouse'], ['Correr', 'Shift'], ['Pular / frear', 'Espaço'], ['Falar, subir, descer', 'E'], ['Grau (na moto)', 'segurar Shift'], ['Trocar câmera', 'C'], ['Buzina', 'H'], ['Pausa', 'P']];
const TOQUE = [['Andar ou virar', 'polegar esquerdo'], ['Olhar', 'arrastar do lado direito'], ['Correr', 'alavanca até o fim'], ['Grau (na moto)', 'segurar GRAU, soltar para equilibrar'], ['Descer da moto', 'parar e tocar em DESCER']];

function controles() {
  const l = entrada.toque ? TOQUE : TECLADO;
  $('controles').replaceChildren(...l.map(([a, b]) => { const d = document.createElement('div'), s = document.createElement('span'), k = document.createElement('b'); s.textContent = a; k.textContent = b; d.append(s, k); return d; }));
  document.body.classList.toggle('toque', entrada.toque);
}
async function telaCheia() {
  try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* iPhone e páginas embutidas não deixam; segue o jogo */ }
}
function arcosDoGrau() {
  const G = CFG.grau, p = (v) => { const a = Math.PI * (1 - v / G.limite); return [60 + 52 * Math.cos(a), 60 - 52 * Math.sin(a)]; };
  const arco = (a, b) => `M${p(a).join(' ')}A52 52 0 0 1 ${p(b).join(' ')}`;
  $('grau-zona').setAttribute('d', arco(...G.zona)); $('grau-perigo').setAttribute('d', arco(G.zona[1], G.limite));
}

async function monta() {
  // as placas usam as fontes: espera antes de pintar
  await Promise.all(['40px "Lilita One"', '700 20px Rubik'].map((f) => document.fonts.load(f, 'ÃÇÉ'))).catch(() => {});
  await new Promise((r) => setTimeout(r, 30));
  let jogo;
  try { jogo = new Jogo($('palco')); } catch (e) {
    console.error(e); troca($('joga'), 'Este navegador não abriu o 3D (WebGL 2)'); return;
  }
  window.jogo = jogo; window.entrada = entrada; // console e testes

  entrada.toque = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  controles(); arcosDoGrau();
  ligaEntrada({ palco: $('palco'), alavanca: $('alavanca'), pino: $('pino'), botoes: document.querySelectorAll('#hud [data-acao]'), aoTocar: controles });
  troca($('teclas'), 'WASD anda  ·  mouse olha  ·  Shift corre / grau\nEspaço pula / freia  ·  C câmera  ·  P pausa');
  setTimeout(() => mostra($('teclas'), false), 60000);

  const b = $('joga'); b.disabled = false; troca(b, estado.missoes['bolo-da-lurdes'] ? 'Continuar' : 'Jogar');
  b.addEventListener('click', () => { som.liga(); som.clique(); if (entrada.toque) telaCheia(); jogo.comeca(); });
  b.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') { entrada.toque = true; controles(); } });

  const rotSom = () => troca($('p-som'), 'Som: ' + (estado.opcoes.som ? 'ligado' : 'desligado')); rotSom();
  $('p-continua').onclick = () => jogo.pausa(false);
  $('p-moto').onclick = () => { jogo.pausa(false); if (jogo.jogador.veiculo) jogo.hud.aviso('Você já está dirigindo.'); else jogo.hud.aviso(jogo.trazMoto() ? 'O Neco trouxe a Baguete.' : 'Sem espaço aqui: a Baguete está na padaria.'); };
  $('p-som').onclick = () => { som.alterna(); salva(); rotSom(); };
  const NOMES = { auto: 'automático', bonito: 'bonito', leve: 'leve' }, rotGraf = () => troca($('p-grafico'), 'Gráfico: ' + NOMES[estado.opcoes.grafico]); rotGraf();
  $('p-grafico').onclick = () => { const l = Object.keys(NOMES); estado.opcoes.grafico = l[(l.indexOf(estado.opcoes.grafico) + 1) % 3]; salva(); rotGraf(); jogo.ajustaGrafico(); jogo.desenha(0); };
  $('p-tela').onclick = telaCheia;
  $('p-sens').value = estado.opcoes.sensibilidade;
  $('p-sens').oninput = (e) => { estado.opcoes.sensibilidade = +e.target.value; salva(); };
  let certeza = 0;
  $('p-zera').onclick = (e) => { if (Date.now() - certeza < 4000) jogo.zera(); else { certeza = Date.now(); troca(e.target, 'Toque de novo para apagar o progresso'); setTimeout(() => troca(e.target, 'Recomeçar a história'), 4000); } };

  addEventListener('resize', () => jogo.redimensiona());
  document.addEventListener('visibilitychange', () => { if (document.hidden && jogo.estadoJogo === 'jogo') jogo.pausa(true); });
  $('palco').addEventListener('webglcontextlost', (e) => { e.preventDefault(); jogo.pausa(true); });
  $('palco').addEventListener('webglcontextrestored', () => { jogo.r.shadowMap.needsUpdate = true; });

  let ant = performance.now();
  jogo.r.setAnimationLoop((agora) => {
    const ms = agora - ant; ant = agora;
    if (jogo.manual) return; // os testes assumem o relógio
    if (entrada.pulso('pausa')) jogo.pausa();
    const dt = Math.min(0.1, ms / 1000);
    jogo._ritmo(ms);
    if (jogo.estadoJogo === 'pausa') { entrada.fimDoQuadro(); return; }
    if (jogo.estadoJogo === 'jogo') jogo.passo(dt); else { jogo.t += dt; jogo.transito.atualiza(dt, jogo.t, jogo.jogador, jogo.veiculos); jogo.pedestres.atualiza(dt, jogo.t, jogo.jogador, jogo.veiculos); }
    jogo.desenha(dt);
  });
}
monta();
