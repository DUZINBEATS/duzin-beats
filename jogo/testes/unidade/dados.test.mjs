// Missão, pessoa, roupa e veículo são só dados: aqui se confere que nenhum dado aponta para o nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { HONESTA } from '../../src/missoes/honesta.js';
import { REPRESA } from '../../src/missoes/represa/index.js';
import { TIPOS, tipoDe } from '../../src/missoes/tipos.js';
import { PERSONAGENS } from '../../src/gente/personagens.js';
import { MODELOS } from '../../src/veiculos/modelos.js';
import { CORTES, PARTES, ROUPAS, TINTAS_CABELO, montaVisual } from '../../src/vida/visual.js';
import { VENDEDORES } from '../../src/lojas/vendedores.js';
import { simula, VEZES } from '../../src/lojas/carne.js';
import { estado } from '../../src/nucleo/estado.js';
import { FALAS } from '../../src/gente/falas.js';

const ETAPAS = ['falar', 'montar', 'levar', 'ir', 'fazer', 'esperar', 'cena', 'passar'];
const jogoDeMentira = { jogador: { x: 0, z: 0 }, veiculo: () => null };
const etapas = (m) => (typeof m.etapas === 'function' ? m.etapas(jogoDeMentira, {}) : m.etapas);

test('toda missão tem dono, etapas conhecidas e fala de gente que existe', () => {
  const ids = new Set();
  for (const m of [...HONESTA, ...REPRESA]) {
    assert.ok(!ids.has(m.id), 'missão repetida ' + m.id);
    ids.add(m.id);
    assert.ok(PERSONAGENS[m.quem], `${m.id}: ${m.quem} não existe`);
    assert.ok(tipoDe(m) in TIPOS, `${m.id}: tipo`);
    let l;
    try {
      l = etapas(m);
    } catch {
      continue; // missão sorteada precisa do jogo aberto: quem confere é o roteiro
    }
    for (const e of l) {
      assert.ok(ETAPAS.includes(e.tipo), `${m.id}: etapa ${e.tipo}`);
      for (const f of Array.isArray(e.falas) ? e.falas : [])
        if (f.quem) assert.ok(PERSONAGENS[f.quem], `${m.id}: fala de ${f.quem}`);
    }
  }
});

test('todo mundo tem nome, apresentação, lugar e fala solta', () => {
  for (const [id, p] of Object.entries(PERSONAGENS)) {
    assert.ok(p.nome, id);
    if (p.x === undefined) continue; // o protagonista não tem ponto fixo
    assert.ok(p.quem?.length > 10, `${id} sem apresentação`);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), `${id} sem lugar`);
    assert.ok(p.solta?.length >= 2, `${id} fala pouco`);
  }
  for (const [grupo, l] of Object.entries(FALAS)) assert.ok(l.length > 2, `grupo ${grupo} com pouca fala`);
});

test('todo vendedor é uma pessoa da vila e nunca fica sem o que falar', () => {
  for (const [id, v] of Object.entries(VENDEDORES)) {
    assert.ok(PERSONAGENS[id], id);
    const l = v.oi();
    assert.ok(l.length && l.every((t) => typeof t === 'string' && t.length > 3), `${id} mudo`);
  }
});

test('preço e força de veículo fazem sentido', () => {
  for (const [id, M] of Object.entries(MODELOS)) {
    assert.ok(M.nome && M.artigo && M.malha, id);
    if (M.preco !== undefined) assert.ok(Number.isInteger(M.preco) && M.preco >= 0, `${id} preço`);
    if (M.preco > 0) assert.ok(M.nota?.length > 5, `${id} sem a piada da ficha`);
  }
});

test('o carnê fecha a conta: juro à vista, parcela redonda e entrada de 20%', () => {
  for (const M of Object.values(MODELOS)) {
    if (!(M.preco > 0)) continue;
    const s = simula(M.preco);
    assert.equal(s.total, s.entrada + s.parcela * VEZES);
    assert.equal(s.parcela % 100, 0);
    assert.ok(s.entrada / M.preco >= 0.2 && s.entrada / M.preco < 0.202, M.nome);
    assert.ok(s.total > M.preco * 1.15 && s.total < M.preco * 1.21, `${M.nome}: ${s.total / M.preco}`);
  }
});

test('roupa: toda peça entra em uma parte do corpo e veste sem erro', () => {
  for (const [id, r] of Object.entries(ROUPAS)) {
    assert.ok(r.nome && r.parte in PARTES, `${id}: parte ${r.parte}`);
    assert.ok(Number.isInteger(r.preco ?? 0), `${id}: preço`);
    assert.ok(montaVisual({ [r.parte]: id }), id);
  }
  for (const corte of Object.keys(CORTES))
    for (const tinta of Object.keys(TINTAS_CABELO)) assert.ok(montaVisual({ corte, tinta }));
  for (const k of ['camisa', 'calca', 'pe']) assert.ok(ROUPAS[estado.visual[k]], `roupa de começo ${k}`);
});

test('nome que não pode aparecer no jogo não aparece', () => {
  const SRC = new URL('../../src/', import.meta.url);
  const texto = readdirSync(SRC, { recursive: true })
    .filter((f) => /\.(js|html)$/.test(f))
    .map((f) => readFileSync(new URL(f, SRC), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')) // comentário pode citar
    .join('\n');
  for (const nome of [
    'Nando',
    'Doni',
    'Rita',
    'Biel',
    'Honda',
    'BMW',
    'Yamaha',
    'Coca-Cola',
    'Pepsi',
    'iFood',
    'WhatsApp',
    'Instagram',
    'iPhone',
    'Lacoste',
    'Nike',
    'Hugo Boss',
    'Oakley',
  ])
    assert.ok(!new RegExp(`\\b${nome}\\b`, 'i').test(texto), nome);
});
