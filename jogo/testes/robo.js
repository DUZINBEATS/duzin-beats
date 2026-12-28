// Robô que joga dentro da página, usando as mesmas entradas do jogador.
// Roda com o relógio nas mãos do teste: um minuto de jogo passa em um ou dois segundos.
window.robo = {
  roda(seg, antes) {
    // avança a lógica sem desenhar
    for (let i = 0; i < seg * 60; i++) {
      if (antes?.(i / 60) === false) return i / 60;
      jogo.passo(1 / 60);
      entrada.fimDoQuadro();
    }
    return seg;
  },
  solta() {
    entrada.solta();
    entrada._toques.clear();
  },
  segura(...a) {
    entrada._toques.clear();
    a.forEach((n) => entrada._toques.add(n));
  },
  aperta(n) {
    entrada.aperta(n);
    this.roda(1 / 60);
  },
  /** Passa todas as falas. escolha: número da opção, ou { marca: valor } para escolher pelo nome. */
  conversa(escolha = 0) {
    let n = 0;
    for (let i = 0; i < 160 && jogo.dialogo.aberto; i++) {
      const f = jogo.dialogo.fala;
      if (f?.opcoes) {
        const q = f.opcoes.filter((o) => !o.se || o.se());
        const o =
          typeof escolha === 'object'
            ? (q.find((o) => o.valor === escolha[f.marca]) ?? q[0])
            : q[Math.min(escolha, q.length - 1)];
        jogo.dialogo.escolhe(o);
      } else jogo.dialogo.avanca();
      n++;
    }
    this.roda(0.1);
    return n;
  },
  /** Botão amarelo: usa o que estiver oferecido. Devolve o rótulo. */
  usa() {
    this.roda(1 / 30);
    const r = jogo.contexto?.rotulo ?? null;
    this.aperta('interagir');
    this.roda(0.1);
    if (jogo.jogador.acao?.veiculo) this.roda(4, () => (jogo.jogador.acao ? undefined : false));
    return r;
  },
  /** A pé pelo caminho do GPS (contorna quarteirão), depois reto até o ponto. */
  vai(x, z, r = 1.6, max = 200) {
    let t = 0;
    for (const p of jogo.rotaAPe(x, z)) t += this.anda(p.x, p.z, 2.2, max);
    return t + this.anda(x, z, r, 40);
  },
  cartao(i = 0) {
    document.querySelectorAll('#cartao-botoes button')[i]?.click();
    this.roda(0.1);
  },
  dif(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  },
  /** A pé: anda até o ponto, olhando para ele. */
  anda(x, z, r = 1.5, max = 60) {
    const j = jogo.jogador;
    const t = this.roda(max, () => {
      if (Math.hypot(x - j.x, z - j.z) < r) return false;
      jogo.camera.yaw = Math.atan2(x - j.x, z - j.z);
      entrada._alav.x = 0;
      entrada._alav.y = 1;
    });
    this.solta();
    this.roda(0.4);
    return t;
  },
  /** Dirige seguindo uma lista de pontos (no meio da rua: ele vai pela direita), ou as setas do GPS, que já vêm na faixa certa. vmax em m/s; cautela freia em lombada e buraco. */
  dirige({ pontos, vmax = 12, curva = 6, max = 200, ate, cautela = 0, folga = 5, aCada } = {}) {
    const j = jogo.jogador;
    let i = 0;
    const log = { vmax: 0, tombos: 0, preso: 0, t: 0, res: 0 };
    let parado = 0;
    let re = 0;
    let volta = 0;
    log.t = this.roda(max, (t) => {
      if (!j.veiculo) {
        log.tombos++;
        return false;
      }
      if (ate()) return false;
      if (re > 0) {
        re -= 1 / 60;
        volta = 1.7;
        entrada._alav.x = log.res % 2 ? 0.9 : -0.9;
        this.segura('freio');
        return;
      } // encostou em alguma coisa: dá ré, como gente
      const v = j.veiculo;
      const p = pontos ?? jogo.trilho?.slice(1) ?? [jogo.alvo];
      const mao = pontos ? 2.9 : 0;
      if (pontos) while (i < p.length - 1 && Math.hypot(p[i].x - v.x, p[i].z - v.z) < folga) i++;
      let k = pontos ? i : 0;
      if (!pontos) while (k < p.length - 1 && Math.hypot(p[k].x - v.x, p[k].z - v.z) < 5.5) k++;
      const fim = p[k];
      const prox = p[k + 1];
      const ant = k ? p[k - 1] : pontos ? null : jogo.trilho?.[0];
      let a = fim;
      if (ant && mundo.tipoEm(v.x, v.z) === mundo.T.ASFALTO) {
        const L = Math.hypot(fim.x - ant.x, fim.z - ant.z);
        if (L > 9) {
          const ux = (fim.x - ant.x) / L;
          const uz = (fim.z - ant.z) / L;
          const q = Math.max(0, Math.min(L, (v.x - ant.x) * ux + (v.z - ant.z) * uz + 7));
          a = { x: ant.x + ux * q - uz * mao, z: ant.z + uz * q + ux * mao };
        }
      }
      const d = Math.hypot(fim.x - v.x, fim.z - v.z);
      const e = this.dif(v.yaw, Math.atan2(a.x - v.x, a.z - v.z));
      let lim = Math.abs(e) > 0.5 ? 4 : vmax;
      if (volta > 0) {
        volta -= 1 / 60;
        entrada._alav.x = log.res % 2 ? 0.55 : -0.55;
        this.segura(...(v.v < 3 ? ['acel'] : []));
        return;
      } // e contorna o que estava na frente
      if (d < 16) lim = Math.min(lim, prox ? curva + d * 0.35 : 1.5 + d * 0.55);
      if (cautela)
        for (const l of robo.lombadas) if (Math.hypot(l.x - v.x, l.z - v.z) < 7) lim = Math.min(lim, cautela);
      // olha para os lados antes de cruzar
      let espera = false;
      const sn = Math.sin(v.yaw);
      const cs = Math.cos(v.yaw);
      const vb = Math.max(v.v, 3);
      for (const c of jogo.transito.carros)
        for (const q of [0.3, 0.8, 1.4]) {
          const cx = c.x + Math.sin(c.yaw) * c.vel * q;
          const cz = c.z + Math.cos(c.yaw) * c.vel * q;
          const f = (cx - v.x) * sn + (cz - v.z) * cs;
          if (f > 0.5 && Math.hypot(cx - v.x - sn * vb * q, cz - v.z - cs * vb * q) < c.tam + 1.6) espera = true;
        }
      if (espera) lim = 0;
      entrada._alav.x = Math.max(-1, Math.min(1, -e * 2.2));
      this.segura(...(v.v < lim - 0.3 ? ['acel'] : v.v > lim + 0.8 ? ['freio'] : []));
      log.vmax = Math.max(log.vmax, v.v);
      parado = v.v < 0.3 && t > 2 ? parado + 1 / 60 : 0;
      if (parado > (espera ? 7 : 1.5)) {
        parado = 0;
        re = 1.1;
        if (++log.res > 8) {
          log.preso++;
          return false;
        }
      }
      aCada?.(t, v);
    });
    this.solta();
    return log;
  },
  get lombadas() {
    return jogo.lombadas;
  },
};
