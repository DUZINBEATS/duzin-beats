// O progresso do jogador não pode sumir: salvamento estragado, navegador sem espaço, versão antiga.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const FONTE = new URL('../../src/nucleo/estado.js', import.meta.url).href;
const CHAVE = 'vila-maracuja.v2';
let vez = 0;
let gravacoes = [];
/** Um navegador de mentira: cabe(chave, texto) diz se ele deixa gravar. */
function navegador(inicio = {}, cabe = () => true) {
  const m = new Map(Object.entries(inicio));
  gravacoes = [];
  globalThis.localStorage = {
    getItem: (k) => m.get(k) ?? null,
    removeItem: (k) => m.delete(k),
    setItem(k, v) {
      if (!cabe(k, v, m)) throw new Error('QuotaExceededError');
      gravacoes.push(k);
      m.set(k, v);
    },
  };
  return m;
}
/** Abre o jogo do zero, como quem recarrega a página: os módulos nascem de novo. */
async function abreJogo() {
  const { registerHooks } = await import('node:module');
  const marca = `?vez=${++vez}`;
  const gancho = registerHooks({
    resolve(nome, ctx, segue) {
      const r = segue(nome, ctx);
      return ctx.parentURL?.includes('?vez=') && r.url.includes('/src/nucleo/') ? { ...r, url: r.url + marca } : r;
    },
  });
  const m = await import(FONTE + marca);
  const { eventos } = await import(new URL('../../src/nucleo/eventos.js', import.meta.url).href + marca);
  gancho.deregister();
  return { ...m, eventos };
}

beforeEach(() => navegador());

test('guarda e volta igual', async () => {
  const a = await abreJogo();
  a.estado.dinheiro = 7750;
  a.estado.marcas.zeca = 'recusou';
  a.salva();
  const b = await abreJogo();
  assert.equal(b.estado.dinheiro, 7750);
  assert.equal(b.estado.marcas.zeca, 'recusou');
});

test('gravação principal estragada: abre a reserva em vez de começar do zero', async () => {
  const m = navegador();
  const a = await abreJogo();
  a.estado.dinheiro = 5000;
  a.salva();
  a.estado.dinheiro = 9000; // mesmo dia do jogo: a reserva continua sendo a de 5000
  a.salva();
  m.set(CHAVE, m.get(CHAVE).slice(0, 200));
  const b = await abreJogo();
  assert.equal(b.estado.dinheiro, 5000);
});

test('a reserva renova a cada dia do jogo', async () => {
  const m = navegador();
  const a = await abreJogo();
  a.salva();
  a.estado.tempo.dia = 2;
  a.estado.dinheiro = 123;
  a.salva();
  assert.equal(JSON.parse(m.get(CHAVE + '.reserva')).dinheiro, 123);
});

test('foto só é regravada quando muda', async () => {
  navegador();
  const a = await abreJogo();
  a.estado.celular.fotos.unshift('data:image/jpeg;base64,AAAA');
  a.salva();
  gravacoes = [];
  a.estado.dinheiro = 1;
  a.salva();
  assert.deepEqual(gravacoes, [CHAVE]);
  const b = await abreJogo();
  assert.equal(b.estado.celular.fotos.length, 1);
});

test('foto que estava dentro do salvamento antigo não se perde', async () => {
  navegador({ [CHAVE]: JSON.stringify({ versao: 1, mapa: 2, celular: { fotos: ['x', 'y'], papel: 2 } }) });
  const a = await abreJogo();
  assert.deepEqual(a.estado.celular.fotos, ['x', 'y']);
  a.salva();
  const b = await abreJogo();
  assert.deepEqual(b.estado.celular.fotos, ['x', 'y']);
  assert.equal(b.estado.celular.papel, 2);
});

test('número que virou NaN volta para o valor de fábrica', async () => {
  const a = await abreJogo();
  a.estado.dinheiro = NaN;
  a.estado.corpo.fome = NaN;
  a.estado.carnes = null;
  a.salva();
  const b = await abreJogo();
  assert.equal(b.estado.dinheiro, 0);
  assert.equal(b.estado.corpo.fome, 46);
  assert.deepEqual(b.estado.carnes, []);
});

test('foto postada no Biscoito volta grudada no post certo', async () => {
  const guardado = navegador();
  const a = await abreJogo();
  a.estado.rede.posts = [
    { id: 2, lugar: 'poco', texto: 'nova', foto: 'data:nova' },
    { id: 1, lugar: 'canion', texto: 'antiga', foto: undefined },
  ];
  a.estado.rede.seguidores = 61;
  a.salva();
  assert.ok(!guardado.get(CHAVE).includes('data:nova'), 'a foto não pesa no salvamento principal');
  const b = await abreJogo();
  assert.equal(b.estado.rede.seguidores, 61);
  assert.equal(b.estado.rede.posts[0].foto, 'data:nova');
  assert.equal(b.estado.rede.posts[1].foto, undefined);
  assert.equal(b.estado.rede.posts[1].texto, 'antiga');
});

test('sem espaço: joga as fotos fora, mas o progresso fica', async () => {
  const cabe = (k, v, m) => [...m].reduce((s, [q, t]) => s + (q === k ? 0 : t.length), v.length) < 6000;
  navegador({ [CHAVE + '.gaveta']: JSON.stringify(['f'.repeat(4500)]) }, cabe);
  const a = await abreJogo();
  a.estado.celular.fotos = [];
  a.estado.dinheiro = 42;
  a.salva();
  const b = await abreJogo();
  assert.equal(b.estado.dinheiro, 42);
});

test('navegador que não deixa guardar: avisa uma vez só e o jogo segue', async () => {
  navegador({}, () => false);
  const a = await abreJogo();
  let avisos = 0;
  a.eventos.em('naoguardou', () => avisos++);
  a.salva();
  a.salva();
  assert.equal(avisos, 1);
  a.estado.dinheiro = 10;
  a.trocaVida('teste');
  a.trocaVida('historia'); // enquanto a página está aberta, nada se perde
  assert.equal(a.estado.dinheiro, 10);
});

test('história e modo teste não se misturam, e as opções valem para os dois', async () => {
  const a = await abreJogo();
  a.estado.dinheiro = 77;
  assert.equal(a.trocaVida('teste'), true);
  a.estado.dinheiro = 1e8;
  a.estado.opcoes.som = false;
  a.trocaVida('historia');
  assert.equal(a.estado.dinheiro, 77);
  assert.equal(a.estado.opcoes.som, false);
  const b = await abreJogo();
  assert.equal(b.estado.dinheiro, 77);
  assert.equal(b.estado.opcoes.som, false);
});

test('salvamento da rua estreita leva a bicicleta para a rua larga', async () => {
  navegador({
    [CHAVE]: JSON.stringify({ versao: 1, garagem: { magrela: { x: 60, z: 15 } }, onde: { x: 60, z: 90, yaw: 0 } }),
  });
  const a = await abreJogo();
  const { W } = await import('../../src/mundo/mapa/medida.js');
  assert.deepEqual({ x: a.estado.garagem.magrela.x, z: a.estado.garagem.magrela.z }, { ...W(60, 15) });
  assert.equal(a.estado.mapa, 2);
});

test('apagar o progresso apaga a reserva também', async () => {
  const m = navegador();
  const a = await abreJogo();
  a.estado.dinheiro = 5;
  a.salva();
  a.apagaProgresso();
  assert.equal(JSON.parse(m.get(CHAVE)).dinheiro, 0);
  assert.equal(JSON.parse(m.get(CHAVE + '.reserva') ?? '{"dinheiro":0}').dinheiro, 0);
});
