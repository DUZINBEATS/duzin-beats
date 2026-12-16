// Teste de ponta a ponta: navegador real (Chromium) + frontend real + API real (repositórios em memória) + motor de áudio real.
// Uso: npm run e2e   (precisa de `npm run build` antes e de `npx playwright install chromium`)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const backend = resolve(here, "..", "..", "backend");
const dist = resolve(here, "..", "dist");
const shots = resolve(process.env.E2E_SHOTS ?? join(here, "..", "..", "evidence", "screenshots"));
// page.waitForFunction avalia o predicado com eval/new Function DENTRO da página, e a CSP do app (sem
// 'unsafe-eval', de propósito) bloqueia. page.evaluate passa pelo protocolo do navegador e não é afetado.
async function waitFn(pg, fn, arg = null, { timeout = 30000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    if (await pg.evaluate(fn, arg)) return;
    if (Date.now() - t0 > timeout) throw new Error(`waitFn: tempo esgotado (${timeout} ms): ${fn}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

const PORT = Number(process.env.E2E_PORT ?? 5199);
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync(shots, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "OK   " : "FALHA"} ${name}${detail ? " — " + detail : ""}`); if (!ok) throw new Error(`Falhou: ${name} ${detail}`); };

const server = spawn(process.env.PYTHON ?? "python3", ["tests/e2e_server.py", String(PORT), dist], { cwd: backend, stdio: ["ignore", "pipe", "pipe"] });
process.on("exit", () => server.kill()); // também se o navegador nem abrir: um servidor órfão seguraria a porta e a próxima rodada testaria contra ele
let serverLog = "";
server.stderr.on("data", (d) => { serverLog += d; });
await new Promise((ok, fail) => { server.stdout.on("data", (d) => { if (String(d).includes("READY")) ok(); }); server.on("exit", (c) => fail(new Error(`servidor saiu (${c}): ${serverLog.slice(-500)}`))); setTimeout(() => fail(new Error("servidor não iniciou")), 30000); });
await new Promise((r) => setTimeout(r, 400));

// E2E_CHROMIUM: caminho de um Chromium já instalado (quando o baixado pelo `playwright install` não está disponível)
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"], ...(process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await context.addInitScript(() => {
  window.__audios = [];
  const Orig = window.Audio;
  window.Audio = function (...a) { const el = new Orig(...a); window.__audios.push(el); return el; };
  window.Audio.prototype = Orig.prototype;
  window.__csp = [];
  document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
});
const page = await context.newPage();
const problems = [];
let expected401 = 0;
page.on("console", (m) => {
  if (m.type() !== "error") return;
  // O Chrome registra todo 401 de rede. Os esperados: sondagem de sessão (refresh) ao abrir a página deslogado, login errado de propósito, logout.
  if (/status of (401|403)/.test(m.text())) { expected401 += 1; return; } // 401: sondagem de sessão/login errado; 403: exportação bloqueada pelo plano Starter (de propósito)
  problems.push(`console: ${m.text()}`);
});
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));

try {
  // ---------------------------------------------------------------- cadastro, confirmação e login reais
  await context.route("https://pagamento.exemplo/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Checkout do provedor (simulado no teste)</h1>" }));
  await page.goto(BASE + "/");
  await page.waitForURL(/\/login\?next=/);
  check("visitante é levado ao login", true);
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.getByLabel("Nome de usuário").fill("produtor");
  await page.getByLabel("E-mail", { exact: true }).fill("produtor@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("Senha-Muito-Forte-91");
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByText("Verifique seu e-mail").waitFor();
  check("cadastro real (resposta neutra)", true);
  const mail = await (await page.request.get(BASE + "/__e2e__/mail")).json();
  const token = /#token=([\w-]+)/.exec(mail.body)?.[1];
  check("e-mail de confirmação com token no fragmento da URL", !!token && !mail.body.includes("?token="));
  await page.goto(`${BASE}/verify-email#token=${token}`);
  await page.getByText("E-mail confirmado").waitFor();
  check("e-mail confirmado", !page.url().includes("token="), "token removido da barra de endereço");
  await page.goto(BASE + "/login");
  await page.getByLabel("E-mail", { exact: true }).fill("produtor@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("errada-errada-1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("E-mail ou senha incorretos.").waitFor();
  check("login com senha errada mostra mensagem genérica", true);
  await page.getByLabel("Senha", { exact: true }).fill("Senha-Muito-Forte-91");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("heading", { name: "Seus projetos" }).waitFor();
  check("login real", true);

  // ---------------------------------------------------------------- projeto e geração das quatro caixas
  await page.getByLabel("Nome do novo projeto").fill("Funk da quebrada");
  await page.getByLabel(/Link de referência/).fill("https://youtu.be/dQw4w9WgXcQ");
  await page.getByRole("button", { name: "Criar projeto" }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { name: "Gerar quatro caixas" }).waitFor();
  const projectUrl = page.url();
  await page.getByText(/Plano Starter: 3 de 3 gerações restantes/).waitFor({ timeout: 15000 });
  check("saldo de gerações do plano aparece ao gerar", true);
  const frame = await page.locator("iframe[title='Referência no YouTube']").getAttribute("src");
  check("referência do YouTube usa o player oficial (nocookie)", frame === "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", frame);
  check("projeto sem caixas mostra estado vazio claro", await page.getByText("Ainda não há caixas neste projeto").isVisible());
  await page.getByLabel("Duração").selectOption("4");
  await page.getByRole("button", { name: "Gerar quatro caixas", exact: true }).click();
  await page.locator("article.box").nth(3).waitFor({ timeout: 180000 });
  const boxes = page.locator("article.box");
  check("geração cria EXATAMENTE quatro caixas", (await boxes.count()) === 4, `${await boxes.count()} caixas`);
  const labels = await boxes.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  check("caixas 1 a 4 com nomes próprios", labels.every((l, i) => l.startsWith(`Caixa ${i + 1}:`)) && new Set(labels).size === 4, labels.join(" | "));
  const bpms = await boxes.evaluateAll((els) => els.map((e) => e.querySelector(".chips").textContent));
  check("cada caixa mostra BPM, tom e instrumentos próprios", bpms.every((t) => /BPM/.test(t)), bpms[0]);
  const drawn = await page.locator("canvas.wave").evaluateAll((cs) => cs.map((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; }));
  check("waveforms reais desenhadas nas quatro caixas", drawn.length === 4 && drawn.every((n) => n > 500), drawn.join(","));
  await page.screenshot({ path: join(shots, "01-quatro-caixas-desktop.png") });

  // ---------------------------------------------------------------- áudio real tocando
  await boxes.nth(0).getByRole("button", { name: "Ouvir" }).click();
  await waitFn(page, () => window.__audios[0] && !window.__audios[0].paused && window.__audios[0].currentTime > 0.4, null, { timeout: 30000 });
  const a = await page.evaluate(() => ({ src: window.__audios[0].src.slice(0, 5), duration: window.__audios[0].duration, rate: window.__audios[0].currentTime }));
  check("áudio da caixa 1 toca de verdade (blob WAV)", a.src === "blob:" && a.duration > 3, `duração ${a.duration.toFixed(2)} s`);
  await boxes.nth(1).getByRole("button", { name: "Ouvir" }).click();
  await waitFn(page, () => window.__audios[0].src && !window.__audios[0].paused, null, { timeout: 30000 });
  check("tocar outra caixa troca o áudio (só uma toca por vez)", (await page.evaluate(() => window.__audios.length)) === 1);
  await boxes.nth(1).getByRole("button", { name: "Parar" }).click();

  // ---------------------------------------------------------------- edição independente + versões
  await boxes.nth(1).getByRole("button", { name: "Editar" }).click();
  await page.locator("section.editor").waitFor();
  await page.getByRole("tab", { name: "Mixer" }).click();
  const strips = await page.locator("section.strip[data-group]").count();
  check("Mixer mostra só as faixas do beat (uma faixa por canal)", strips >= 4, `${strips} canais`);
  await page.getByRole("button", { name: "Mudo" }).first().click();
  await page.locator(".save-status", { hasText: "Salvo — versão 2" }).waitFor();
  check("edição na caixa 2 cria a versão 2", true);
  await page.getByRole("tab", { name: "Histórico" }).click();
  check("histórico da caixa 2 tem v1 e v2", (await page.locator("ol.versions li").count()) === 2);
  await boxes.nth(0).getByRole("button", { name: "Editar" }).click();
  await page.locator("section.editor h2").filter({ hasText: /./ }).first().waitFor();
  await page.getByRole("tab", { name: "Histórico" }).click();
  await waitFn(page, () => document.querySelectorAll("ol.versions li").length === 1);
  check("a caixa 1 NÃO foi alterada pela edição da caixa 2", true);
  await boxes.nth(1).getByRole("button", { name: "Editar" }).click();
  await page.getByRole("tab", { name: "Histórico" }).click();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await page.locator(".save-status", { hasText: "Versão atual: 1" }).waitFor();
  check("desfazer volta à versão 1 sem apagar a 2", (await page.locator("ol.versions li").count()) === 2);

  // ---------------------------------------------------------------- Piano Roll
  await boxes.nth(0).getByRole("button", { name: "Editar" }).click();
  await page.getByRole("tab", { name: "Sessão" }).click();
  const roll = page.locator("canvas.roll");
  await roll.waitFor();
  const box = await roll.boundingBox();
  await roll.click({ position: { x: Math.min(box.width - 40, 400), y: 4 } });
  await page.getByRole("button", { name: "Salvar notas" }).click();
  await page.locator(".save-status", { hasText: "Salvo — versão 2" }).waitFor();
  check("Piano Roll: nota criada com o mouse vira versão nova", true);

  // ---------------------------------------------------------------- Bancada de Combinação (fechada por padrão, abaixo das caixas)
  const bench = page.locator("details.bench-section");
  await bench.waitFor();
  check("Bancada de Combinação aparece depois das quatro caixas e começa FECHADA", (await bench.getAttribute("open")) === null);
  const consoleBox = await page.locator("section[aria-label='Beat Boxes'] .console").boundingBox();
  const benchBox = await bench.boundingBox();
  check("a bancada fica ABAIXO das quatro caixas (não atrapalha a visualização)", benchBox.y >= consoleBox.y + consoleBox.height - 1, `caixas até y=${Math.round(consoleBox.y + consoleBox.height)}, bancada em y=${Math.round(benchBox.y)}`);
  await page.screenshot({ path: join(shots, "02-bancada-fechada.png") });
  await bench.locator("summary").click();
  check("a bancada abre quando o usuário clica nela", (await bench.getAttribute("open")) !== null);
  await page.getByLabel("Bateria da Caixa 1 (Referência)", { exact: true }).check();
  await page.getByLabel("Melodia da Caixa 2 (Comercial)", { exact: true }).check();
  await page.getByLabel("Baixo da Caixa 3 (Criativa)", { exact: true }).check();
  await page.getByLabel("Percussão da Caixa 4 (Experimental)", { exact: true }).check();
  await page.getByRole("button", { name: "Ouvir Bateria da Caixa 1 (Referência)" }).first().click();
  await waitFn(page, () => window.__audios[0] && !window.__audios[0].paused && window.__audios[0].src.startsWith("blob:") && window.__audios[0].currentTime > 0.3, null, { timeout: 30000 });
  check("dá para OUVIR uma parte (só a bateria da caixa 1) antes de combinar", true);
  await page.getByRole("button", { name: "Parar" }).first().click().catch(() => {});
  const card = page.locator(".part-card").first();
  const slider = card.locator("input[type=range]");
  await slider.focus();
  await slider.press("ArrowLeft");
  check("ajuste de volume da parte", (await card.locator("output").textContent()).includes("-0.5"));
  await bench.getByRole("button", { name: "Desfazer" }).click();
  check("Desfazer volta o volume ajustado na bancada", (await card.locator("output").textContent()).trim() === "0.0");
  await bench.getByRole("button", { name: "Refazer" }).click();
  check("Refazer reaplica o ajuste", (await card.locator("output").textContent()).includes("-0.5"));
  await card.locator("details summary").click();
  const swapSelect = card.locator("details select").first();
  const before = await swapSelect.inputValue();
  const options = await swapSelect.locator("option").evaluateAll((o) => o.map((x) => x.value));
  await swapSelect.selectOption(options.find((v) => v !== before));
  check("troca de instrumento de uma faixa dentro da bancada", (await swapSelect.inputValue()) !== before);
  await page.screenshot({ path: join(shots, "03-bancada-aberta.png"), fullPage: true });
  await bench.getByRole("button", { name: "Criar combinação" }).click();
  await page.locator("article.box[aria-label^='Combinação']").waitFor({ timeout: 60000 });
  check("a combinação vira um beat NOVO abaixo das caixas (5 cartões)", (await page.locator("article.box").count()) === 5);
  check("as quatro caixas originais continuam como estavam", (await page.locator("article.box[data-slot]").evaluateAll((e) => e.filter((x) => ["1", "2", "3", "4"].includes(x.getAttribute("data-slot"))).length)) === 4);
  await page.locator("article.box[aria-label^='Caixa 3']").getByRole("button", { name: "Editar" }).click();
  await page.getByRole("tab", { name: "Histórico" }).click();
  await waitFn(page, () => document.querySelectorAll("ol.versions li").length === 1);
  check("a caixa 3 NÃO foi alterada pela combinação (continua só na v1)", true);
  await bench.getByRole("button", { name: "Salvar como novo projeto" }).click();
  await bench.getByLabel("Nome do novo projeto").fill("Funk remixado");
  await bench.getByRole("button", { name: "Criar projeto com a combinação" }).click();
  await bench.getByRole("link", { name: "Abrir o novo projeto" }).waitFor({ timeout: 60000 });
  check("a bancada salva o resultado como NOVO projeto", true);
  check("o projeto original continua com as 4 caixas + 1 combinação", (await page.locator("article.box").count()) === 5);
  await bench.getByRole("link", { name: "Abrir o novo projeto" }).click();
  await page.getByRole("heading", { name: "Gerar quatro caixas" }).waitFor();
  await page.locator("article.box").first().waitFor();
  check("o novo projeto contém a combinação salva", (await page.locator("article.box").count()) === 1 && (await page.locator(".crumbs").textContent()).includes("Funk remixado"));
  await page.getByRole("link", { name: "Projetos" }).first().click();
  await page.getByRole("link", { name: "Funk da quebrada" }).click();
  await page.locator("article.box").nth(4).waitFor({ timeout: 60000 });
  check("voltando ao projeto original, os dados estão todos lá", (await page.locator("article.box").count()) === 5);

  // ---------------------------------------------------------------- limites do plano no SERVIDOR e compra real (provedor simulado só no teste)
  await page.locator("article.box[aria-label^='Caixa 1']").getByRole("button", { name: "Editar" }).click();
  await page.getByRole("tab", { name: "Exportar" }).click();
  await page.getByRole("button", { name: "Exportar WAV" }).click();
  await page.getByText(/não estão incluídas no plano Starter/).first().waitFor();
  check("plano Starter NÃO exporta (o servidor recusa e explica)", true);
  await page.getByRole("tab", { name: "Assistente" }).click();
  await page.getByText(/planos Pro \(texto\) e Studio/).waitFor();
  check("assistente de IA bloqueado no Starter (mensagem do plano) e a caixa de texto desabilitada", await page.locator("#assistant-text").isDisabled());
  await page.getByRole("link", { name: "Planos" }).first().click();
  await page.getByRole("heading", { name: "Planos" }).waitFor();
  const planText = await page.locator(".plans").textContent();
  check("tela de planos mostra Starter, Pro e Studio com os preços propostos", /Grátis/.test(planText) && /R\$\s?29,90/.test(planText) && /R\$\s?59,90/.test(planText) && /5 gerações por mês/.test(planText) && /10 gerações por mês/.test(planText) && /50 comandos por mês/.test(planText) && /100 comandos por mês/.test(planText) && /texto e voz/.test(planText), "");
  check("recursos que ainda não existem são marcados como 'em breve'", /em breve/.test(planText));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(shots, "04-planos-celular.png"), fullPage: true });
  check("planos no celular sem rolagem horizontal", (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: join(shots, "05-planos-desktop.png"), fullPage: true });
  await page.locator("section[aria-label='Plano Pro']").getByRole("button", { name: "Assinar com Pix" }).click();
  await page.waitForURL(/pagamento\.exemplo\/checkout\//);
  const reference = page.url().split("/").pop();
  check("checkout criado no provedor com link próprio", reference.length >= 20, page.url());
  await page.goto(BASE + "/account");
  await page.getByText(/Aguardando confirmação/).first().waitFor();
  check("sem confirmação do provedor o plano continua Starter", await page.getByText("Plano Starter").first().isVisible());
  const approved = await (await page.request.get(`${BASE}/__e2e__/approve?reference=${reference}`)).json();
  check("webhook ASSINADO do provedor aceito", approved.status === 200 && approved.result.result === "approved", JSON.stringify(approved.result));
  await page.goto(approved.return_url);
  await page.getByText(/Pagamento confirmado pelo provedor/).waitFor({ timeout: 30000 });
  await page.getByText("Plano Pro").first().waitFor();
  check("depois da confirmação do servidor o plano vira Pro", true);
  await page.screenshot({ path: join(shots, "06-conta-assinatura.png"), fullPage: true });
  await page.goto(projectUrl);
  await page.locator("article.box").nth(4).waitFor({ timeout: 60000 });

  // ---------------------------------------------------------------- assistente de IA: propõe, o usuário autoriza
  await page.getByRole("tab", { name: "Assistente" }).click();
  await page.locator("#assistant-text").waitFor();
  check("assistente liberado no Pro (texto) e SEM voz", (await page.locator("#assistant-text").isEnabled()) && (await page.getByRole("button", { name: /Falar/ }).count()) === 0 && (await page.getByText("Voz: disponível no plano Studio.").isVisible()));
  const chipsBefore = (await page.locator("article.box[aria-label^='Caixa 1'] .chips").textContent());
  await page.request.get(`${BASE}/__e2e__/ai-propose?email=produtor@exemplo.com&project=${encodeURIComponent("Funk da quebrada")}&bpm=141`);
  await page.locator("#assistant-text").fill("deixa o beat mais enérgico");
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.locator("li.proposal").nth(1).waitFor({ timeout: 30000 });
  check("o assistente PROPÕE (duas propostas pendentes com botão Aplicar)", (await page.locator("li.proposal").count()) === 2 && (await page.getByRole("button", { name: "Aplicar" }).count()) === 2);
  check("nada foi alterado antes da autorização", (await page.locator("article.box[aria-label^='Caixa 1'] .chips").textContent()) === chipsBefore && /141 BPM/.test(chipsBefore) === false);
  await page.screenshot({ path: join(shots, "09-assistente-propostas.png") });
  await page.locator("li.proposal").first().getByRole("button", { name: "Aplicar" }).click();
  await page.locator("li.proposal").first().getByText("Aplicada").waitFor();
  await page.locator("article.box[aria-label^='Caixa 1'] .chips", { hasText: "141 BPM" }).waitFor();
  check("depois de Aplicar, a alteração real aparece na Caixa 1 (141 BPM)", true);
  await page.locator("li.proposal").nth(1).getByRole("button", { name: "Recusar" }).click();
  await page.locator("li.proposal").nth(1).getByText("Recusada").waitFor();
  check("proposta recusada não altera nada (nome da caixa continua)", (await page.locator("article.box[aria-label^='Caixa 1']").getAttribute("aria-label")).includes("Funk referência"));
  await page.getByText(/Comandos neste ciclo: 1 de 50/).waitFor();
  check("o plano Pro conta 1 de 50 comandos de IA", true);
  await page.getByRole("tab", { name: "Gerar" }).click();

  // ---------------------------------------------------------------- exportações reais
  await page.locator("article.box[aria-label^='Caixa 1']").getByRole("button", { name: /^Edit/ }).click();
  await page.getByRole("tab", { name: "Exportar" }).click();
  const grab = async (button) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]); const p = await d.path(); return { name: d.suggestedFilename(), data: readFileSync(p), size: statSync(p).size }; };
  await page.getByLabel("Profundidade").selectOption("16");
  const wav = await grab("Exportar WAV");
  check("WAV baixado é um arquivo RIFF/WAVE real", wav.data.subarray(0, 4).toString() === "RIFF" && wav.data.subarray(8, 12).toString() === "WAVE" && wav.size > 200000, `${wav.name}, ${(wav.size / 1024).toFixed(0)} KB`);
  await page.getByText("MIDI", { exact: true }).click();
  const mid = await grab("Exportar MIDI");
  check("MIDI baixado começa com MThd", mid.data.subarray(0, 4).toString() === "MThd", mid.name);
  await page.getByText("Stems (ZIP)", { exact: true }).click();
  const zip = await grab("Exportar STEMS");
  check("stems baixados são um ZIP", zip.data.subarray(0, 2).toString() === "PK", zip.name);
  await page.getByText("MP3", { exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), page.getByRole("button", { name: "Exportar MP3" }).click()]);
  if (dl) { const d = readFileSync(await dl.path()); check("MP3 baixado é decodificável (cabeçalho ID3/MPEG)", d.subarray(0, 3).toString() === "ID3" || d[0] === 0xff, dl.suggestedFilename()); }
  else check("MP3 sem ffmpeg mostra erro claro (não finge sucesso)", await page.getByText(/ffmpeg/).first().isVisible());

  // ---------------------------------------------------------------- referência por arquivo: análise REAL
  await page.locator("details.reference summary", { hasText: "Referência por arquivo" }).click();
  check("envio de referência exige confirmar a autorização", await page.locator("details.reference input[type=file]").isDisabled());
  await page.getByLabel(/Confirmo que tenho autorização/).check();
  await page.setInputFiles("details.reference input[type=file]", { name: "minha-referencia.wav", mimeType: "audio/wav", buffer: wav.data });
  await page.locator("li.ref .chips").first().waitFor({ timeout: 240000 }); // análise em segundo plano: o painel acompanha o progresso real
  const refText = await page.locator("li.ref").first().textContent();
  const refChip = await page.locator("li.ref .chips li").first().textContent();
  const refChipKey = await page.locator("li.ref .chips li").nth(1).textContent();
  const refBpm = Number(/(\d+(?:\.\d+)?) BPM/.exec(refChip)?.[1]);
  const trueBpm = Number(/(\d+(?:\.\d+)?) BPM/.exec(await page.locator("article.box[aria-label^='Caixa 1'] .chips").textContent())?.[1]); // a Caixa 1 foi alterada pelo assistente: vale o BPM ATUAL
  check("análise real do arquivo: BPM medido bate com o do beat exportado", Math.abs(refBpm - trueBpm) / trueBpm < 0.03, `medido ${refBpm}, real ${trueBpm}`);
  check("análise mostra tom, seções e confiança (não só 'arquivo carregado')", /confiança/.test(refText) && (await page.locator("li.ref .section").count()) >= 1);
  await page.locator("li.ref").first().getByRole("button", { name: "Ouvir" }).click();
  await waitFn(page, () => window.__audios.some((a) => !a.paused && a.src.startsWith("blob:")), null, { timeout: 30000 });
  check("dá para ouvir a referência enviada", true);
  await page.getByRole("button", { name: "Parar" }).first().click().catch(() => {});
  await page.locator("li.ref").first().getByRole("button", { name: "Usar BPM e tom na geração" }).click();
  await page.getByText(/BPM e tom da referência aplicados/).waitFor();
  check("a sugestão da referência preenche BPM e tom da geração", !(await page.getByLabel("BPM automático").isChecked()));
  await page.screenshot({ path: join(shots, "07-referencia-analise.png") });
  // geração A PARTIR do perfil completo da música: quatro caixas novas, mesma identidade
  await page.locator("li.ref").first().getByRole("button", { name: "Gerar quatro caixas desta referência" }).click();
  await page.getByText(/vinculada: as quatro caixas seguem o perfil da música inteira/).waitFor();
  await page.getByLabel(/Reconstrução fiel/).check();
  check("modo fiel exige declarar direitos antes de gerar", await page.getByRole("button", { name: "Gerar quatro caixas", exact: true }).isDisabled());
  await page.getByLabel(/Inspirado \(padrão\)/).check();
  await page.getByRole("button", { name: "Gerar quatro caixas", exact: true }).click();
  await page.locator("article.box").nth(8).waitFor({ timeout: 240000 });
  const refBoxes = await page.locator("article.box").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  check("o painel mostra o método de separação em português (sem nome técnico)", (await page.locator("li.ref .chips li").allTextContents()).some((t) => t.startsWith("separação")) && !(await page.locator("li.ref .chips").first().textContent()).includes("dsp_"));
  check("a referência gera exatamente quatro caixas novas (fiel, timbres, bateria/baixo, arranjo)", refBoxes.length === 9 && ["Fiel à referência", "Timbres e instrumentação", "Bateria e baixo", "Arranjo e produção"].every((n) => refBoxes.some((l) => l.includes(n))), refBoxes.join(" | "));
  {
    const refKey = /([A-G]#?) (maior|menor)/.exec(refChipKey ?? "")?.slice(1, 3).join(" ");
    const refBoxKeys = await page.locator("article.box").evaluateAll((els) => els.filter((e) => (e.getAttribute("aria-label") ?? "").includes("·")).map((e) => /([A-G]#?) (maior|menor)/.exec(e.querySelector(".chips")?.textContent ?? "")?.slice(1, 3).join(" ")));
    check("as quatro caixas da referência saem no tom da referência", refBoxKeys.length === 4 && refBoxKeys.every((k) => k === refKey), `referência ${refKey}; caixas ${refBoxKeys.join(", ")}`);
  }
  await page.locator("article.box").nth(5).scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, "08-caixas-da-referencia.png") });
  // a caixa gerada pela referência abre no Piano Roll como qualquer outra (mesmo documento editável)
  await page.locator("article.box", { hasText: "Fiel à referência" }).getByRole("button", { name: /^Edit(ar|ando)$/ }).click(); // a caixa nova pode já vir selecionada ("Editando")
  await page.getByRole("tab", { name: "Sessão" }).click();
  await page.locator("canvas.roll").waitFor();
  await page.waitForTimeout(300);
  const rollInk = await page.locator("canvas.roll").evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && (d[i] !== d[i + 1] || d[i + 1] !== d[i + 2])) n++; return { w: c.width, h: c.height, colored: n }; });
  check("caixa da referência abre no Piano Roll com as notas desenhadas", rollInk.w > 0 && rollInk.colored > 200, `canvas ${rollInk.w}×${rollInk.h}, ${rollInk.colored} pixels coloridos`);

  // ---------------------------------------------------------------- celular, recarga, sessão e saída
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.close();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(shots, "03-celular.png") });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("layout de 390 px sem rolagem horizontal da página", overflow <= 1, `excesso ${overflow}px`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await page.locator("article.box").nth(8).waitFor({ timeout: 60000 });
  check("recarregar a página mantém a sessão (refresh por cookie HttpOnly) e os dados", (await page.locator("article.box").count()) === 9);
  const cookies = await context.cookies();
  const refresh = cookies.find((c) => c.name === "fb_rt");
  check("cookie de refresh é HttpOnly + SameSite=Strict e restrito a /api/v1/auth", refresh?.httpOnly === true && refresh.sameSite === "Strict" && refresh.path === "/api/v1/auth");
  const storage = await page.evaluate(() => JSON.stringify([Object.keys(localStorage), Object.keys(sessionStorage)]));
  check("nada em localStorage/sessionStorage", storage === "[[],[]]", storage);
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL(/\/login/);
  check("logout leva ao login", true);
  await page.goto(BASE + "/");
  await page.waitForURL(/\/login\?next=/);
  check("depois do logout a sessão não volta sozinha", true);
  // ---------------------------------------------------------------- modo proprietário, painel administrativo e LGPD
  const loginAs = async (email) => {
    await page.goto(BASE + "/login");
    await page.getByLabel("E-mail", { exact: true }).fill(email);
    await page.getByLabel("Senha", { exact: true }).fill("Senha-Muito-Forte-91");
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByRole("heading", { name: "Seus projetos" }).waitFor();
  };
  const logout = async () => { await page.getByRole("button", { name: "Sair" }).click(); await page.waitForURL(/\/login/); };
  await loginAs("produtor@exemplo.com");
  await page.goto(BASE + "/admin");
  await page.getByRole("heading", { name: "Página não encontrada" }).waitFor({ timeout: 15000 });
  check("cliente comum NÃO acessa o painel administrativo", true);
  await page.goto(BASE + "/");
  check("cliente comum não vê o link Admin", (await page.getByRole("link", { name: "Admin" }).count()) === 0);
  await page.goto(BASE + "/account");
  const [dataDownload] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar meus dados (JSON)" }).click()]);
  const exported = JSON.parse(readFileSync(await dataDownload.path(), "utf8"));
  check("LGPD: exportação traz conta, projetos, caixas e conversas do assistente, sem senha", exported.account.email === "produtor@exemplo.com" && exported.projects.length >= 2 && exported.assistant_conversations.length >= 1 && !JSON.stringify(exported).includes("password"), `${exported.projects.length} projetos`);
  await logout();
  const owner = await (await page.request.get(`${BASE}/__e2e__/provision-owner`)).json();
  check("o proprietário é criado SÓ pelo comando do servidor (e-mail de OWNER_EMAIL)", owner.ok === true, owner.output.trim());
  await loginAs("dono@exemplo.com");
  await page.getByRole("link", { name: "Admin" }).click();
  await page.getByRole("heading", { name: "Painel administrativo" }).waitFor();
  await page.getByText("Receita confirmada no mês").waitFor();
  check("proprietário vê a visão geral (usuários, receita, pagamentos)", /R\$\s?29,90/.test(await page.locator(".kpis").textContent()));
  await page.getByRole("tab", { name: "Usuários" }).click();
  await page.getByRole("row", { name: /produtor@exemplo.com/ }).getByRole("button", { name: "Abrir" }).click();
  await page.getByText(/Plano:/).first().waitFor();
  await page.getByLabel(/Motivo/).fill("teste de ponta a ponta");
  await page.getByRole("button", { name: "Ajustar" }).click();
  await page.getByText("Créditos ajustados.").waitFor();
  check("administrador ajusta créditos com motivo obrigatório (vai para a auditoria)", true);
  await page.getByRole("tab", { name: "Auditoria" }).click();
  await page.getByText("admin.credits.adjust").first().waitFor();
  check("ação administrativa aparece na auditoria", true);
  await page.screenshot({ path: join(shots, "08-painel-admin.png"), fullPage: true });
  await page.goto(BASE + "/account");
  await page.getByText("Conta do proprietário").first().waitFor();
  await page.getByText(/Modo proprietário: todos os recursos Premium liberados/).waitFor();
  check("conta do proprietário mostra acesso Premium completo e uso ilimitado", (await page.locator("section[aria-label='Uso neste ciclo']").textContent()).includes("ilimitado"));
  await page.screenshot({ path: join(shots, "10-conta-proprietario.png"), fullPage: true });
  await page.goto(BASE + "/plans");
  await page.getByText(/Esta é a conta do proprietário/).waitFor();
  check("o proprietário não compra plano (botões desabilitados)", await page.locator("section[aria-label='Plano Pro']").getByRole("button", { name: "Assinar com Pix" }).isDisabled());
  await page.goto(BASE + "/");
  await page.getByLabel("Nome do novo projeto").fill("Teste do proprietário");
  await page.getByRole("button", { name: "Criar projeto" }).click();
  await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);
  await page.getByText("Modo proprietário: gerações ilimitadas.").waitFor();
  await page.getByRole("tab", { name: "Assistente" }).click();
  await page.getByText("Modo proprietário: comandos ilimitados.").waitFor();
  check("proprietário: gerações e comandos de IA ilimitados, com voz liberada", await page.getByText(/reconhecimento de voz|Falar/).first().isVisible());
  await logout();
  await loginAs("produtor@exemplo.com");
  await page.goto(BASE + "/account");
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  await page.getByLabel("Sua senha").fill("Senha-Muito-Forte-91");
  await page.getByLabel(/Digite EXCLUIR/).fill("EXCLUIR");
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await page.waitForURL(/\/login/);
  await page.getByLabel("E-mail", { exact: true }).fill("produtor@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("Senha-Muito-Forte-91");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("E-mail ou senha incorretos.").waitFor();
  check("LGPD: a conta do cliente foi mesmo excluída (o login deixou de funcionar)", true);
  await page.goto(BASE + "/privacy");
  await page.getByRole("heading", { name: /Política de privacidade/ }).waitFor({ timeout: 15000 });
  check("política de privacidade (minuta) acessível sem login", true);

  const csp = await page.evaluate(() => window.__csp);
  check("nenhuma violação da Content-Security-Policy", csp.length === 0, csp.join(" | "));
  check("nenhum erro de console/página (além dos 401 esperados da autenticação)", problems.length === 0 && expected401 <= 20, `${expected401} respostas 401 esperadas; ${problems.join(" | ")}`);
  console.log(`\n${results.length} verificações de ponta a ponta passaram.`);
} catch (error) {
  console.error("\nE2E FALHOU:", error.message);
  if (problems.length) console.error("Problemas do navegador:", problems.join("\n"));
  try { await page.screenshot({ path: join(shots, "falha.png"), fullPage: true }); } catch { /* ignora */ }
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
