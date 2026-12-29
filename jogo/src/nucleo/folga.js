// Trabalho longo sem congelar a tela: quem está no meio dele chama `await folga()`,
// e só há parada de verdade quando já passou tempo de valer um quadro novo na barra de carregar.

const FATIA = 24; // ms de trabalho seguido
let desde = -FATIA;
const fila = [];
let porta = null;
/** O relógio comum (setTimeout) espera no mínimo 4 ms por parada: em cem paradas, meio segundo jogado fora. Só abre se alguém usar. */
function abre() {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    desde = performance.now();
    for (const segue of fila.splice(0)) segue();
  };
  return port2;
}

export const folga = () => {
  if (performance.now() - desde < FATIA) return null;
  return new Promise((segue) => {
    if (fila.push(segue) === 1) (porta ??= abre()).postMessage(0);
  });
};
