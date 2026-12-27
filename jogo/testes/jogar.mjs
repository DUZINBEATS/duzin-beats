// Teste de ponta a ponta no Chromium: joga a missão, testa física, câmera, toque e salvamento.
// Uso: npm run teste            roda as quatro partes ao mesmo tempo
//      node testes/jogar.mjs fisica   roda uma só: historia | fisica | deitado | em-pe | peso
//      PW=/caminho/do/playwright se ele não estiver instalado aqui
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const aqui = dirname(fileURLToPath(import.meta.url)), parte = process.argv[2];
if (!parte) {
  const r = await Promise.all(['historia', 'fisica', 'deitado', 'em-pe', 'peso'].map((n) => new Promise((ok) => {
    let s = ''; const f = spawn(process.execPath, [fileURLToPath(import.meta.url), n]); f.stdout.on('data', (d) => (s += d)); f.stderr.on('data', (d) => (s += d));
    f.on('close', (c) => { console.log(`== ${n}\n${s}`); ok(c); });
  })));
  process.exit(r.some(Boolean) ? 1 : 0);
}
let pw; for (const base of [process.env.PW, import.meta.url, '/']) { if (pw || !base) continue; try { pw = createRequire(base)('playwright'); } catch { /* tenta o próximo */ } }
const fotos = join(aqui, 'saida'); mkdirSync(fotos, { recursive: true });
const URL_JOGO = 'file://' + join(aqui, '../../public/jogo.html');
const robo = readFileSync(join(aqui, 'robo.js'), 'utf8');

let falhas = 0;
const confere = (nome, ok, info = '') => { console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}${info !== '' ? '  → ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); if (!ok) falhas++; };

const nav = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const erros = [];
async function abre(op = { viewport: { width: 960, height: 540 } }, ctx) {
  ctx ??= await nav.newContext(op); const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.stack)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) erros.push(m.text()); });
  await p.goto(URL_JOGO); await p.waitForFunction('window.jogo && !document.getElementById("joga").disabled', null, { timeout: 90000 });
  await p.evaluate(robo);
  return p;
}
const foto = async (p, nome) => { await p.evaluate('for(let i=0;i<40;i++) jogo.desenha(1/60)'); await p.screenshot({ path: join(fotos, nome + '.png') }); };
const relogioMeu = (p) => p.evaluate('jogo.manual = true');

// 1. história completa pela feira ------------------------------------------------
if (parte === 'historia') {
  const p = await abre(); await relogioMeu(p); await p.click('#joga');
  await p.evaluate('robo.roda(1)'); await foto(p, '01-mae');
  confere('abertura com a mãe', await p.evaluate('jogo.dialogo.aberto'));
  await p.evaluate('robo.conversa()'); await foto(p, '02-a-pe');
  confere('andou até a padaria', await p.evaluate('robo.anda(22.6, 26, 1.2, 40)') < 39);
  confere('botão de falar aparece', (await p.evaluate('jogo.contexto?.rotulo')) === 'FALAR COM DONA CIDA', await p.evaluate('jogo.contexto?.rotulo ?? "nada"'));
  await p.evaluate("robo.aperta('interagir')"); await p.evaluate('robo.roda(1)'); await foto(p, '03-cida'); await p.evaluate('robo.conversa()');
  await p.evaluate('robo.anda(28.2, 25.6, 0.9, 20)'); await p.evaluate("robo.aperta('interagir')");
  confere('subiu na moto', await p.evaluate("jogo.jogador.veiculo?.id === 'baguete'")); await p.evaluate('robo.roda(.2)'); await foto(p, '04-moto');
  confere('entrega começou', await p.evaluate("jogo.missoes.etapa.tipo === 'levar'"));
  const feira = [{ x: 12, z: 21 }, { x: 3, z: 20.5 }, { x: 0, z: 17 }, { x: 0, z: 13 }, { x: 0, z: 8 }, { x: 0, z: 0 }, { x: 0, z: -20 }, { x: 0, z: -41 }, { x: 0, z: -60 }, { x: 0, z: -80 }];
  const l1 = await p.evaluate((pts) => robo.dirige({ pontos: pts, vmax: 6.5, curva: 3.5, folga: 2.2, ate: () => jogo.jogador.z < -20 }), feira); await foto(p, '05-feira');
  const l2 = await p.evaluate((pts) => robo.dirige({ pontos: pts, vmax: 9, ate: () => jogo.jogador.z < -76 }), feira.slice(7)); await foto(p, '06-ladeira');
  const l3 = await p.evaluate(() => robo.dirige({ vmax: 11, cautela: 5, ate: () => jogo.missoes.etapa?.tipo !== 'levar' }));
  confere('subiu o morro pelo GPS', await p.evaluate("jogo.missoes.etapa?.com === 'lurdes' || jogo.dialogo.aberto"), { feira: l1, ladeira: l2, morro: l3 });
  confere('sobrou tempo e bolo', await p.evaluate('jogo.missoes.dados.resta > 0 && jogo.missoes.dados.carga > 0'), await p.evaluate('({resta:+jogo.missoes.dados.resta.toFixed(1), bolo:+jogo.missoes.dados.carga.toFixed(1)})'));
  await p.evaluate('robo.roda(1.5)'); await foto(p, '07-lurdes'); await p.evaluate('robo.conversa()');
  await p.evaluate('robo.roda(.3)'); await p.evaluate("if (jogo.jogador.veiculo) robo.aperta('interagir')");
  confere('desceu da moto', await p.evaluate('!jogo.jogador.veiculo'));
  await p.evaluate('robo.anda(3.4, -165.2, 1, 25)'); await p.evaluate("robo.aperta('interagir')"); await p.evaluate('robo.roda(1)');
  for (let i = 0; i < 6; i++) await p.evaluate('if (!jogo.dialogo.fala?.opcoes) jogo.dialogo.avanca()');
  await foto(p, '08-zeca'); confere('escolha do Zeca na tela', (await p.locator('#opcoes button').count()) === 2);
  await p.locator('#opcoes button').first().click(); await p.evaluate('robo.conversa()');
  confere('escolha virou marca', await p.evaluate("jogo && JSON.parse(localStorage.getItem('vila-maracuja.v1')).marcas.zeca === 'recusou'"));
  await p.evaluate("jogo.reposiciona({x:22.6,z:26,yaw:1.5})"); await p.evaluate('robo.roda(.2)'); await p.evaluate("robo.aperta('interagir')"); await p.evaluate('robo.conversa()');
  await foto(p, '09-pagamento'); const total = await p.locator('#cartao-linhas div:last-child b').textContent();
  confere('cartão de pagamento', await p.locator('#cartao').isVisible(), total); await p.evaluate('robo.cartao()');
  confere('missão gravada', await p.evaluate("JSON.parse(localStorage.getItem('vila-maracuja.v1')).missoes['bolo-da-lurdes'].vezes === 1"));

  // bicos até pagar a conta de luz
  const bicos = await p.evaluate(() => {
    const l = [];
    for (let n = 0; n < 12 && !jogo.missoes.abertas().some((m) => m.id === 'conta-de-luz'); n++) {
      jogo.reposiciona({ x: 22.6, z: 26, yaw: 1.5 }); robo.roda(0.2); robo.aperta('interagir'); robo.conversa();
      robo.anda(28.2, 25.6, 0.9, 20); robo.aperta('interagir'); robo.roda(0.1); const nome = jogo.missoes.etapa.objetivo;
      const r = robo.dirige({ vmax: 12, cautela: 5, max: 120, ate: () => jogo.missoes.etapa?.tipo !== 'levar' || jogo.cartaoAberto });
      const d = jogo.missoes.dados; const item = { nome, t: +r.t.toFixed(0), resta: +d?.resta.toFixed(0), carga: +d?.carga.toFixed(0), tombos: r.tombos, preso: r.preso };
      if (jogo.cartaoAberto || r.tombos || r.preso) { item.falhou = true; if (jogo.cartaoAberto) robo.cartao(1); else jogo.missoes.atual = null; l.push(item); continue; }
      robo.roda(1); robo.conversa(); item.paga = document.querySelector('#cartao-linhas div:last-child b')?.textContent; robo.cartao(); l.push(item);
    } return l;
  });
  bicos.forEach((b) => console.log('      bico:', JSON.stringify(b)));
  confere('bicos rendem até a conta de luz', await p.evaluate("jogo.missoes.abertas().some((m) => m.id === 'conta-de-luz')"));
  await p.evaluate('jogo.reposiciona({x:-24.5,z:26,yaw:-1.5})'); await p.evaluate('robo.roda(.2)'); await p.evaluate("robo.aperta('interagir')"); await p.evaluate('robo.conversa()'); await foto(p, '10-fim');
  confere('capítulo 1 fecha', (await p.locator('#cartao-titulo').textContent()) === 'Fim do capítulo 1');
  await p.evaluate('robo.cartao()');
  // recarregar mantém o progresso
  const antes = await p.locator('#dinheiro').textContent(); await p.reload(); await p.waitForFunction('window.jogo && !document.getElementById("joga").disabled'); confere('progresso volta ao recarregar', (await p.locator('#joga').textContent()) === 'Continuar', antes);
  await p.context().close();
}

// 2. física ---------------------------------------------------------------------
if (parte === 'fisica') {
  const p = await abre(); await relogioMeu(p); await p.click('#joga'); await p.evaluate('robo.conversa()');
  // física sem ninguém no caminho; o trânsito volta no último teste
  await p.evaluate('window.frota = jogo.transito.carros; jogo.transito.carros = []');
  const poe = (id, x, z, yaw) => p.evaluate(([id, x, z, yaw]) => { const j = jogo.jogador, v = jogo.veiculo(id); j.veiculo = null; j.caidoPor = 0; v.leva(x, z, yaw); j.monta(v); robo.solta(); jogo.camera.yaw = yaw; }, [id, x, z, yaw]);
  // lombada devagar x correndo
  const dano = async (v0, x, z, yaw, seg) => { await poe('baguete', x, z, yaw); return p.evaluate(([v0, seg]) => { let soma = 0; const solta = jogo.missoes._machuca; jogo.missoes._machuca = (n) => (soma += n); const v = jogo.jogador.veiculo; v.v = v0; robo.roda(seg, () => { v.v = Math.max(v.v, v0); }); jogo.missoes._machuca = solta; return +soma.toFixed(1); }, [v0, seg]); };
  const d = { lombada4: await dano(4, 38 - 6, -52, Math.PI / 2, 3), lombada8: await dano(8, 38 - 6, -52, Math.PI / 2, 1.5), lombada15: await dano(15, 38 - 8, -52, Math.PI / 2, 1), buraco5: await dano(5, 71.5, -10, Math.PI, 2), buraco12: await dano(12, 71.5, -10, Math.PI, 1), escadao6: await dano(6, -30, -59, Math.PI, 5), ladeira10: await dano(10, 2.6, -57, Math.PI, 3.2), rua15: await dano(15, 90, 92, Math.PI / 2, 2) };
  confere('lombada: devagar poupa, correndo castiga', d.lombada4 < 3 && d.lombada15 > d.lombada4 + 4, d);
  // grau: segurar direto cai; dosar equilibra
  await poe('baguete', -120, 86, Math.PI / 2);
  const cai = await p.evaluate(() => { const v = jogo.jogador.veiculo; v.v = 7; const t = robo.roda(6, () => { robo.segura('turbo'); if (!jogo.jogador.veiculo) return false; }); robo.solta(); return t; });
  confere('segurar o GRAU direto derruba', cai > 0.7 && cai < 3, cai.toFixed(2) + ' s');
  await p.evaluate('robo.roda(2.5)'); confere('levanta depois do tombo', await p.evaluate('jogo.jogador.caidoPor <= 0 && !jogo.jogador.veiculo'));
  await poe('baguete', -120, 86, Math.PI / 2);
  const equ = await p.evaluate(() => { const v = jogo.jogador.veiculo; v.v = 7; let m = 0; robo.roda(9, () => { if (!jogo.jogador.veiculo) return false; const alvo = v.grau + v.vGrau * 0.22; robo.segura(...(alvo < 0.88 ? ['turbo'] : [])); m = Math.max(m, v.tempoGrau); }); return { segundos: +m.toFixed(1), v: +v.v.toFixed(1) }; });
  confere('dosando, o grau se sustenta', equ.segundos > 5, equ); await foto(p, '11-grau');
  await p.evaluate("robo.aperta('camera')"); await p.evaluate(() => { const v = jogo.jogador.veiculo; if (v) robo.roda(0.5, () => { robo.segura(...(v.grau + v.vGrau * 0.22 < 0.6 ? ['turbo'] : [])); }); }); await foto(p, '12-grau-primeira');
  await poe('baguete', -30, 88, Math.PI / 2); await p.evaluate('robo.roda(.3)'); await foto(p, '13-moto-primeira');
  // batida forte derruba
  await poe('baguete', 40, 18, 0); const tomb = await p.evaluate(() => { const v = jogo.jogador.veiculo; v.v = 16; robo.roda(1.2, () => { if (jogo.jogador.veiculo) v.v = Math.max(v.v, 14); }); return !jogo.jogador.veiculo; }); confere('bater de frente na parede derruba', tomb); await foto(p, '14-tombo');
  // carro
  await p.evaluate('robo.roda(3)'); await poe('caramujo', -40, 88, Math.PI / 2); await p.evaluate('robo.roda(.3)'); await foto(p, '15-carro-primeira'); await p.evaluate("robo.aperta('camera')");
  const carro = await p.evaluate(() => { const v = jogo.jogador.veiculo, x = v.x; robo.segura('acel'); robo.roda(4); const r = { andou: +(v.x - x).toFixed(0), kmh: +(v.v * 3.6).toFixed(0) }; robo.segura('freio'); const t = robo.roda(5, () => v.v > 0.1); robo.solta(); return { ...r, paraEm: +t.toFixed(1) }; }); confere('carro acelera e freia', carro.andou > 25 && carro.paraEm < 3, carro); await foto(p, '16-carro');
  // carro não passa na feira
  await poe('caramujo', 0, 18, Math.PI); confere('cavalete barra carro na feira', await p.evaluate(() => { robo.segura('acel'); robo.roda(4); robo.solta(); return jogo.jogador.veiculo.z > 8; }));
  // enchente segura
  await poe('caramujo', 4, -52.5, -Math.PI / 2); const agua = await p.evaluate(() => { const v = jogo.jogador.veiculo; const mede = () => { v.v = 15; robo.segura('acel'); robo.roda(2.5); robo.solta(); return +v.v.toFixed(1); }; const molhado = mede(); v.leva(-60, 88, Math.PI / 2); const seco = mede(); v.leva(-30, -52.5, -Math.PI / 2); robo.roda(0.1); return { molhado, seco }; }); confere('rua alagada segura o carro', agua.molhado < agua.seco * 0.6, agua); await foto(p, '17-enchente');
  // rampa da praia
  await poe('mare', 20, 118, Math.PI / 2); const salto = await p.evaluate(() => { const v = jogo.jogador.veiculo; v.v = 15; let ar = 0; robo.roda(2.5, () => { if (jogo.jogador.veiculo) { robo.segura('acel'); if (v.noAr) ar += 1 / 60; } }); robo.solta(); return +ar.toFixed(2); }); confere('rampa da praia faz voar', salto > 0.35, salto + ' s no ar');
  // atropelar derruba a pessoa e freia a moto
  const atrop = await p.evaluate(() => { const v = jogo.veiculo('baguete'), g = jogo.pedestres.gente.find((q) => q.tipo === 'anda' && !q.para); g.x = -100; g.z = 99.5; g.alvo = 0; jogo.jogador.veiculo?.leva(); jogo.jogador.veiculo = null; jogo.jogador.caidoPor = 0; v.leva(-106, 99.5, Math.PI / 2); jogo.jogador.monta(v); v.v = 12; g.foge = 0; g.rota = [[-100, 99.5], [-100, 99.5]]; jogo.pedestres.gente.forEach((q) => q !== g && q.tipo === 'anda' && Math.abs(q.x + 100) < 12 && (q.x += 60)); let c = false; robo.roda(0.7, () => { g.foge = 0.5; g.fx = g.fz = 0; if (g.caido > 0) c = true; }); return c; }); confere('atropelamento tem reação', atrop);

  // ninguém fica preso dentro de parede: solta o jogador em 400 pontos andáveis
  const preso = await p.evaluate(() => { const j = jogo.jogador; j.veiculo = null; let ruins = 0; for (let k = 0; k < 400; k++) { const x = -145 + ((k * 73.7) % 290), z = -185 + ((k * 41.3) % 325); j.poe(x, z, 0); robo.roda(0.1); if (!isFinite(j.x + j.y + j.z) || j.y < -4 || j.y > 40) ruins++; } return ruins; }); confere('nenhuma posição inválida no mapa', preso === 0, preso);
  // nenhum poste, barraca ou parede no eixo das ruas
  const tapado = await p.evaluate(() => { const r = []; for (const l of jogo.grafo.arestas) { const a = jogo.grafo.nos[l[0]], b = jogo.grafo.nos[l[1]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)); for (let k = 0; k <= n; k++) { const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n, y = jogo.alt(x, z); if (jogo.caixas.some((c) => c.topo > y + 0.35 && c.base < y + 1.6 && x > c.x0 - 0.42 && x < c.x1 + 0.42 && z > c.z0 - 0.42 && z < c.z1 + 0.42)) r.push(`${x.toFixed(0)},${z.toFixed(0)}`); } } return r; }); confere("rotas do GPS livres de obstáculo", tapado.length === 0, tapado.slice(0, 12));
  // trânsito roda 5 minutos sem travar, mesmo com um carro largado na pista (o guincho resolve)
  const tr = await p.evaluate(() => { jogo.transito.carros = frota; jogo.veiculo('caramujo').leva(-60, -52.5, 0); jogo.jogador.poe(0, 140, 0); const s0 = jogo.transito.carros.map((c) => ({ s: c.s, a: 0 })); let maxPreso = 0; for (let i = 0; i < 300 * 20; i++) { jogo.transito.atualiza(1 / 20, i / 20, jogo.jogador, jogo.veiculos); jogo.transito.carros.forEach((c, k) => { let d = c.s - s0[k].s; if (d < -50) d += c.volta.total; s0[k].a += d; s0[k].s = c.s; }); } return s0.map((o) => Math.round(o.a)); }); confere('trânsito não engarrafa em 5 min', Math.min(...tr) > 900, tr);
  await p.context().close();
}

// 3. celular de verdade: toque, deitado e em pé ------------------------------------
for (const [nome, larg, alt] of [['deitado', 844, 390], ['em-pe', 390, 844]]) {
  if (parte !== nome) continue;
  const ctx = await nav.newContext({ viewport: { width: larg, height: alt }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await abre(null, ctx);
  await p.screenshot({ path: join(fotos, `20-capa-${nome}.png`) });
  await p.tap('#joga'); await p.waitForTimeout(400); await relogioMeu(p); await p.evaluate('robo.roda(1)'); await foto(p, `21-conversa-${nome}`);
  await p.evaluate('jogo.manual = false'); for (let i = 0; i < 12 && (await p.evaluate('jogo.dialogo.aberto')); i++) { await p.tap('#dialogo'); await p.waitForTimeout(120); }
  confere(`${nome}: toque passa a conversa`, !(await p.evaluate('jogo.dialogo.aberto')));
  const cdp = await ctx.newCDPSession(p), toca = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await relogioMeu(p); const ax = 90, ay = alt - 110, a0 = await p.evaluate('[jogo.jogador.x, jogo.jogador.z, jogo.camera.yaw]');
  await toca('touchStart', [{ x: ax, y: ay, id: 1 }]); await toca('touchMove', [{ x: ax, y: ay - 60, id: 1 }]); await p.evaluate('robo.roda(1)');
  await toca('touchStart', [{ x: ax, y: ay - 60, id: 1 }, { x: larg - 120, y: alt * 0.45, id: 2 }]); await toca('touchMove', [{ x: ax, y: ay - 60, id: 1 }, { x: larg - 40, y: alt * 0.45, id: 2 }]);
  const olhou = await p.evaluate('entrada.olharX'); await p.evaluate('robo.roda(.05)'); await foto(p, `22-a-pe-${nome}`); await toca('touchEnd', []);
  const a1 = await p.evaluate('[jogo.jogador.x, jogo.jogador.z]'); confere(`${nome}: alavanca anda e outro dedo olha`, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 1.5 && olhou > 40, { andou: +Math.hypot(a1[0] - a0[0], a1[1] - a0[1]).toFixed(1), olhou });
  await p.evaluate(() => { const v = jogo.veiculo('baguete'); v.leva(-120, 86, Math.PI / 2); jogo.jogador.monta(v); jogo.camera.yaw = Math.PI / 2; robo.roda(0.1); }); await foto(p, `23-moto-${nome}`);
  const meio = async (s) => { const b = await p.locator(s).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, ac = await meio('#b-acel');
  await toca('touchStart', [{ ...ac, id: 3 }]); await p.evaluate('robo.roda(2)'); const vv = await p.evaluate('jogo.jogador.veiculo.v'); await toca('touchEnd', []); await p.evaluate('robo.roda(.1)');
  confere(`${nome}: botão ACELERA`, vv > 7, vv.toFixed(1) + ' m/s'); confere(`${nome}: soltar para de acelerar`, await p.evaluate('entrada.acel === 0'));
  const gr = await meio('#b-grau'); await toca('touchStart', [{ ...gr, id: 4 }]); await p.evaluate('robo.roda(.75)'); const g = await p.evaluate('jogo.jogador.veiculo?.grau ?? 9'); await foto(p, `24-grau-${nome}`); await toca('touchEnd', []); confere(`${nome}: botão GRAU empina`, g > 0.3, g.toFixed(2) + ' rad');
  // botões não podem se sobrepor nem sair da tela
  const caixas = await p.evaluate(() => [...document.querySelectorAll('#botoes button,#menuzinho button,#canto,#alavanca,#contexto,#objetivo,#velocidade')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'absolute').map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.acao, x: r.x, y: r.y, w: r.width, h: r.height }; }).filter((r) => r.w));
  const bate = []; caixas.forEach((a, i) => { if (a.x < -1 || a.y < -1 || a.x + a.w > larg + 1 || a.y + a.h > alt + 1) bate.push(a.id + ' fora'); caixas.slice(i + 1).forEach((b) => { const mx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), my = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (mx > 6 && my > 6 && !(a.id.startsWith('b-') && b.id.startsWith('b-') && Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) >= (a.w + b.w) / 2 - 2)) bate.push(a.id + '×' + b.id); }); });
  confere(`${nome}: nada sobreposto na tela`, bate.length === 0, bate.join(', '));
  await p.evaluate('jogo.jogador.veiculo && (jogo.jogador.veiculo.v = 0); jogo.estadoJogo="jogo"; jogo.pausa(true)'); await p.screenshot({ path: join(fotos, `25-pausa-${nome}.png`) }); await ctx.close();
}

// 4. peso ---------------------------------------------------------------------------
if (parte === 'peso') {
  const p = await abre(); await relogioMeu(p); await p.click('#joga'); await p.evaluate('robo.conversa()');
  const peso = await p.evaluate(() => { const l = []; for (const [n, x, z, y] of [['rua da feira', 5, 24, -2.6], ['subindo o morro', 0, -50, Math.PI], ['mirante', 0, -172, 0], ['orla', -60, 100, 1.2]]) { jogo.jogador.poe(x, z, y); jogo.camera.yaw = y; robo.roda(0.3); jogo.desenha(1 / 60); jogo.desenha(1 / 60); const i = jogo.r.info.render; let t = performance.now(); for (let k = 0; k < 240; k++) { jogo.passo(1 / 60); entrada.fimDoQuadro(); } const ms = (performance.now() - t) / 240; l.push({ n, chamadas: i.calls, triangulos: i.triangles, logicaMs: +ms.toFixed(2) }); } return l; });
  peso.forEach((q) => console.log('      peso:', JSON.stringify(q))); confere('cabe no orçamento de celular (<130 chamadas, <360 mil triângulos)', peso.every((q) => q.chamadas < 130 && q.triangulos < 360000));
  await p.context().close();
}
confere('nenhum erro no console', erros.length === 0, erros.slice(0, 3).join(' | '));
await nav.close(); console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo'); process.exit(falhas ? 1 : 0);
