"""O carro por dentro: forro, batente, painel, bancos e porta que abre. Nasce do mesmo campo de distância da lataria,
então cada carro tem o próprio interior, com janela no lugar da janela. Só existe no nível de perto."""

from molde import *

PORTA = 1000  # rótulo da lataria que é porta: material + PORTA
FUNDO = 0.05  # distância entre a lataria e o forro


def poligono_da_porta(c):
    v, P = c['linhas'][0]
    return curva(P) if v == 'lado' and c.get('cabl') else None


def separa_porta(c, V, N, T, L):
    """Marca o que é porta da frente: o que fica dentro da linha dela, na lateral. A linha em si fica no corpo."""
    P = poligono_da_porta(c)
    if P is None:
        return L
    g = sd(P, V[:, 2], V[:, 1])[T].mean(1)
    lado = np.abs(N[:, 0])[T].mean(1) > 0.3
    fora = np.abs(V[:, 0])[T].mean(1) > 0.3
    return np.where((g < -0.0042) & lado & fora & (L != M['CABO']), L + PORTA, L)


def medidas(c, olho):
    """Alturas e limites da cabine, tirados do desenho do carro e do olho do motorista (x, y, z)."""
    Lb = np.array([p[:2] for p in c['lado']])
    Cb = np.array([p[:2] for p in c['cabl']])
    P = poligono_da_porta(c)
    frente_vidro = c['cabl'][1][0]
    base = min(c['cabl'][1][1], olho[1] - 0.17)
    m = dict(
        piso=float(max(Lb[:, 1].min() + 0.055, P[:, 1].min() + 0.03)),
        cintura=float(base),
        frente=float(min(frente_vidro - 0.02, c['eixo'] - c['R'] * c['arco'] + 0.16)),
        pes=float(c['eixo'] - c['R'] * c['arco'] - 0.03),
        fundo=float(max(Cb[:, 0].min() + 0.12, -9)),
        teto=float(Cb[:, 1].max()),
        larg=float(max(p[0] for p in c['cima'])),
    )
    if c.get('dois'):  # esportivo e picape: parede logo atrás do banco
        m['fundo'] = m['tras'] = c['dois']
    else:
        m['tras'] = -(c['eixo'] - c['R'] * c['arco']) - 0.12
    return m


def parede(db, lo, hi, W, h=0.012):
    """x da lataria em cada (altura, comprimento): marcha de fora para dentro até encostar nela."""
    y, z = np.arange(lo[0], hi[0] + h, h), np.arange(lo[1], hi[1] + h, h)
    Y, Z = (q.ravel() for q in np.meshgrid(y, z, indexing='ij'))
    x = np.full(len(Y), W + 0.05)
    for _ in range(60):
        x = np.maximum(0, x - np.maximum(db(np.stack([x, Y, Z], 1)), 0) * 0.85)
    from scipy.interpolate import RegularGridInterpolator as R

    f = R((y, z), x.reshape(len(y), len(z)), bounds_error=False, fill_value=None)
    return lambda yy, zz: f(np.stack([np.clip(yy, y[0], y[-1]), np.clip(zz, z[0], z[-1])], 1))


def na_cabine(c, m, V, T):
    """Triângulos da lataria que ficam em volta dos vidros: teto e colunas."""
    P = curva(c['cabl'])
    q = V[T].mean(1)
    return (sd(P, q[:, 2], q[:, 1]) < 0.015) & (q[:, 1] > m['cintura'] + 0.012) & (q[:, 2] > m['fundo'] - 0.03)


def pano(V, N, T, k, mat, alvo):
    """Forro dos triângulos k da lataria: a própria chapa, dois dedos para dentro e virada, por isso casa com a borda do vidro."""
    from tela import reduz

    u, i = np.unique(T[k], return_inverse=True)
    i = i.reshape(-1, 3)
    v, n = V[u], N[u]
    dentro = v - n * (0.016 + 0.012 * np.clip(n[:, 1], 0, 1))[:, None]
    r = reduz(dentro, i, alvo, attr=n * 0.05, peso=np.ones(3), erro=0.004)
    # a beirada do vão: do forro até a lata
    ar = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]])
    _, inv, cont = np.unique(np.sort(ar, 1), axis=0, return_inverse=True, return_counts=True)
    solta = ar[cont[inv.reshape(-1)] == 1]
    w, j = np.unique(solta, return_inverse=True)
    j = j.reshape(-1, 2)
    bv = np.concatenate([dentro[w], v[w] + n[w] * -0.004])
    bn = -un(np.cross(v[solta[:, 1]] - v[solta[:, 0]], n[solta[:, 0]]))
    q = np.zeros((len(w), 3))
    np.add.at(q, j[:, 0], bn)
    np.add.at(q, j[:, 1], bn)
    q = np.tile(un(q), (2, 1))
    A, B, m0 = j[:, 0], j[:, 1], len(w)
    bt = np.concatenate([np.stack([A, B, B + m0], 1), np.stack([A, B + m0, A + m0], 1)])
    bt = reduz(bv, bt, alvo // 2, attr=q * 0.03, peso=np.ones(3), erro=0.004)
    u, i = np.unique(r, return_inverse=True)
    ub, ib = np.unique(bt, return_inverse=True)
    return [
        (M[mat], dentro[u], -n[u], i.reshape(-1, 3)[:, ::-1]),
        (M['CABO'], bv[ub], q[ub], ib.reshape(-1, 3)),
    ]


def teto(c, m, simples):
    """Forro do teto e das colunas; a moldura da janela da porta vai junto com a porta."""
    V, N, T, L = simples
    # corta a malha na linha de cada divisa: escolhendo triângulo inteiro, a borda do forro vira serrote
    P, C = poligono_da_porta(c), curva(c['cabl'])
    for g in (
        lambda V: np.maximum(sd(P, V[:, 2], V[:, 1]), 0.35 - np.abs(V[:, 0])),
        lambda V: sd(C, V[:, 2], V[:, 1]) - 0.015,
        lambda V: m['cintura'] + 0.012 - V[:, 1],
    ):
        V, N, T, L = corta(V, N, T, L, g(V), np.ones(len(V), bool))
    k = na_cabine(c, m, V, T) & (L != M['VIDRO'])
    porta = (sd(poligono_da_porta(c), V[:, 2], V[:, 1])[T].mean(1) < 0) & (np.abs(V[:, 0])[T].mean(1) > 0.35)
    out = [('corpo', p) for p in pano(V, N, T, k & ~porta, 'TECIDO', 1200)]
    x = V[:, 0][T].mean(1)
    for g, lado in (('portaE', x > 0), ('portaD', x < 0)):
        if (k & porta & lado).sum() > 8:
            out += [(g, p) for p in pano(V, N, T, k & porta & lado, 'PLASTICO', 260)]
    return out


def forro(c, db, m):
    """Da janela para baixo: laterais, assoalho, corta-fogo e fundo, com o vão da porta aberto e o batente em volta."""

    def f(p):
        x, y, z = p.T
        k = np.clip((y - m['cintura']) / 0.08, 0, 1)
        zf = m['pes'] * (1 - k) + m['frente'] * k
        zt = m['tras'] * (1 - k) + m['fundo'] * k
        d = db(p) + mistura(
            FUNDO, 0.018, np.clip((y - m['cintura'] + 0.10) / 0.10, 0, 1)
        )  # em cima ele encosta na lata
        r = 0.035
        for q in (m['piso'] - y, z - zf, zt - z):
            d = rinter(d, q, r)
        return d

    W = m['larg']
    V, N, T = malha(f, [-W, m['piso'] - 0.05, m['fundo'] - 0.06], [W, m['cintura'] + 0.09, m['frente'] + 0.06], 0.024)
    L = np.full(len(T), M['TECIDO'])
    L[(np.abs(N[:, 1])[T].mean(1) < 0.7)] = M['PLASTICO']
    L[(N[:, 1][T].mean(1) < -0.6)] = M['CABO']  # tapete
    P = poligono_da_porta(c)
    for passada in (0, 1):
        g = sd(P, V[:, 2], V[:, 1]) + 0.004
        v = np.abs(N[:, 0]) > 0.30
        if passada == 0:
            V, N, T, L = corta(V, N, T, L, g, v)
        else:
            L = np.where(v[T].all(1) & (g[T].mean(1) < 0), M['LONA'], L)
    V, N, T, L = afunda(V, N, T, L, {'LONA': (-(FUNDO - 0.006), 'PINTURA')})
    # em cima quem forra é o teto; o vão da porta fica aberto
    fica = (L != M['LONA']) & (V[:, 1][T].mean(1) < m['cintura'] + 0.03)
    T, L = T[fica], L[fica]
    out = []
    from tela import reduz

    for mt in np.unique(L):
        t = T[L == mt]
        u, i = np.unique(t, return_inverse=True)
        i = i.reshape(-1, 3)
        v, n = V[u], N[u]
        t = i[:, ::-1]
        if mt == M['PINTURA']:
            fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
            t = np.where(((fn * n[t].mean(1)).sum(1) < 0)[:, None], t[:, ::-1], t)
        else:
            n = -n
        r = reduz(
            v,
            t,
            {M['TECIDO']: 300, M['PLASTICO']: 900, M['CABO']: 160}.get(mt, 260),
            attr=n * 0.04,
            peso=np.ones(3),
            erro=0.006,
        )
        u, i = np.unique(r, return_inverse=True)
        out.append(('corpo', (int(mt), v[u], n[u], i.reshape(-1, 3))))
    return out


mistura = lambda a, b, k: a * (1 - k) + b * k


def folha_da_porta(c, db, m):
    """O lado de dentro da porta: grossura, forro, apoio de braço e trinco."""
    P = poligono_da_porta(c)
    jan = [curva(p) for v, p, mt, *o in c['reg'] if mt == 'VIDRO' and v == 'lado']
    zc = P[:, 0].mean()
    jan = min(jan, key=lambda j: abs(j[:, 0].mean() - zc))
    cint = jan[:, 1].min()
    W = m['larg']
    lo, hi = P.min(0), P.max(0)
    xf = parede(db, (lo[1] - 0.04, lo[0] - 0.04), (hi[1] + 0.04, hi[0] + 0.04), W)

    def f(p):
        x, y, z = p.T
        t = np.where(y < cint - 0.01, 0.062, 0.030)
        fora = xf(y, z)
        q = np.maximum(x - fora + 0.005, fora - t - x)  # uma casca da grossura da porta, medida da lata para dentro
        q = np.maximum(q, sd(P, z, y) + 0.007)
        return np.maximum(q, -(sd(jan, z, y) - 0.004))

    V, N, T = malha(
        f,
        [xf(P[:, 1], P[:, 0]).min() - 0.09, lo[1] - 0.03, lo[0] - 0.03],
        [W + 0.03, hi[1] + 0.03, hi[0] + 0.03],
        0.0175,
    )
    # a face colada na lataria ninguém vê
    T = T[~(((V[:, 0] - xf(V[:, 1], V[:, 2])) > -0.010)[T].all(1) & (N[:, 0][T].mean(1) > 0.35))]
    from tela import reduz

    r = reduz(V, T, 520, attr=N * 0.04, peso=np.ones(3), erro=0.005)
    u, i = np.unique(r, return_inverse=True)
    pecas = [('PLASTICO', V[u], N[u], i.reshape(-1, 3))]
    z0 = zc - 0.05
    y0 = cint - 0.20
    em = lambda y, z: float(xf(np.array([y]), np.array([z]))[0])
    xb = em(y0, z0) - 0.075
    pecas.append(bloco((xb, y0, z0), (0.028, 0.03, 0.22), 0.02, 'BANCO', 90))
    pecas.append(bloco((xb + 0.012, y0 + 0.11, z0 + 0.26), (0.008, 0.012, 0.05), 0.006, 'ACO', 40))
    pecas.append(
        bloco((em(cint - 0.42, z0 + 0.2) - 0.068, cint - 0.42, z0 + 0.22), (0.008, 0.075, 0.075), 0.006, 'BRILHO', 60)
    )
    out = []
    for mt, v, n, i in pecas:
        out.append(('portaE', (mt, v, n, i)))
        out.append(('portaD', (mt, v * [-1, 1, 1], n * [-1, 1, 1], i[:, ::-1])))
    return out


def banco(x, y, z, largo, incl, mat, alto=0.56):
    """Um banco: assento, encosto deitado para trás e encosto de cabeça. (x, y, z) = quina entre os dois."""
    s, k = np.sin(incl), np.cos(incl)

    def f(p):
        q = p - np.array([x, y, z])
        a = caixa(q, (0, -0.06, 0.25), (largo, 0.075, 0.27), 0.05)
        a = np.maximum(a, -(np.linalg.norm((q - [0, 0.09, 0.27]) * [0.8, 1, 0.45], axis=1) - 0.115))
        yy, zz = q[:, 1] * k - q[:, 2] * s, q[:, 1] * s + q[:, 2] * k
        w = np.stack([q[:, 0], yy, zz], 1)
        b = caixa(w, (0, alto / 2 - 0.05, -0.05), (largo * 0.96, alto / 2 + 0.03, 0.062), 0.05)
        b = np.maximum(b, -(np.linalg.norm((w - [0, alto * 0.45, 0.075]) * [0.85, 0.42, 1], axis=1) - 0.105))
        h = caixa(w, (0, alto + 0.105, -0.045), (min(largo * 0.55, 0.13), 0.075, 0.042), 0.035)
        return np.minimum(smin(a, b, 0.03), h)

    return solido(
        f, [x - largo - 0.05, y - 0.2, z - 0.55], [x + largo + 0.05, y + alto + 0.28, z + 0.58], 0.021, mat, 620, 0.012
    )


def painel(c, m, olho):
    """Painel, capô dos relógios, console, saída de ar, coluna e volante, em volta do olho do motorista."""
    ox, oy, oz = olho
    P = []
    topo = m['cintura'] - 0.005
    W = m['larg'] - 0.10
    z0, z1 = oz + 0.60, m['frente'] - 0.01
    cy = oy - 0.312

    def f(p):
        x, y, z = p.T
        prof = (z1 - z0) / 2
        d = caixa(p, (0, topo - 0.14, (z0 + z1) / 2 + 0.02), (W, 0.135, prof), 0.055)
        # o miolo dos relógios fica atrás do mostrador, e a aba em cima dele: do olho até ali não pode ter nada na frente
        miolo = caixa(p, (ox, cy + 0.002, oz + 0.625), (0.172, 0.060, 0.078), 0.03)
        aba = caixa(p, (ox, cy + 0.062, oz + 0.575), (0.172, 0.009, 0.062), 0.008)
        cons = caixa(p, (0, topo - 0.26, z0 + 0.07), (0.125, 0.20, 0.10), 0.045)
        return np.minimum(smin(smin(d, miolo, 0.035), cons, 0.04), aba)

    P.append(
        solido(
            f, [-W - 0.04, topo - 0.52, z0 - 0.16], [W + 0.04, topo + 0.14, z1 + 0.06], 0.0215, 'PLASTICO', 1100, 0.008
        )
    )
    P.append(quadro((ox, cy, oz + 0.535), (-0.135, 0, 0), (0, 0.038, 0.010), 'PAINEL'))
    P.append(bloco((0, topo - 0.115, z0 - 0.028), (0.098, 0.05, 0.012), 0.008, 'BRILHO', 60))
    P.append(bloco((0, topo - 0.22, z0 - 0.028), (0.098, 0.026, 0.012), 0.008, 'BRILHO', 44))
    for x in (-0.030, 0.030, -0.075, 0.075):
        P.append(bloco((x, topo - 0.222, z0 - 0.046), (0.013, 0.013, 0.012), 0.008, 'ALUMINIO', 30))
    for x in (W - 0.11, 0.155, -0.155, -W + 0.11):
        if abs(x - ox) > 0.16:
            P.append(bloco((x, topo - 0.075, z0 - 0.02), (0.055, 0.026, 0.012), 0.008, 'BRILHO', 44))
    # console entre os bancos, câmbio e freio de mão
    yc = m['piso'] + 0.16
    P.append(bloco((0, yc, oz + 0.12), (0.085, 0.10, 0.52), 0.035, 'PLASTICO', 110))
    P.append(tubo([(0, yc + 0.09, oz + 0.33), (0.003, yc + 0.21, oz + 0.30)], 0.008, 6, 'ACO'))
    P.append(
        solido(
            lambda p: np.linalg.norm((p - [0.003, yc + 0.235, oz + 0.295]) * [1, 0.85, 1], axis=1) - 0.027,
            [-0.05, yc + 0.18, oz + 0.24],
            [0.05, yc + 0.29, oz + 0.35],
            0.011,
            'BRILHO',
            80,
        )
    )
    P.append(tubo([(0.0, yc + 0.10, oz - 0.02), (0.0, yc + 0.145, oz + 0.13)], 0.013, 6, 'CABO'))
    # coluna do volante
    P.append(tubo([(ox, oy - 0.375, oz + 0.45), (ox, oy - 0.43, oz + 0.64)], 0.036, 8, 'CABO'))
    for s in (1, -1):
        P.append(
            tubo([(ox + s * 0.03, oy - 0.385, oz + 0.475), (ox + s * 0.17, oy - 0.36, oz + 0.47)], 0.008, 5, 'CABO')
        )
    return [('corpo', p) for p in P]


def volante(olho):
    """Volante de três raios, no grupo que gira junto com a roda."""
    al = 0.42
    n = np.array([0, np.sin(al), -np.cos(al)])
    up = np.array([0, np.cos(al), np.sin(al)])
    R = np.stack([n, up, np.cross(n, up)], 1)
    c = np.array([olho[0], olho[1] - 0.375, olho[2] + 0.43])
    seg, lados, RR, r = 40, 9, 0.185, 0.0155
    t = np.linspace(0, 2 * np.pi, lados + 1)
    pecas = [gira([(RR + r * np.cos(a), r * np.sin(a)) for a in t], seg, 'BANCO')]
    pecas.append(bloco((0.006, 0, 0), (0.022, 0.05, 0.062), 0.022, 'PLASTICO', 110))
    pecas.append(bloco((0.028, 0, 0), (0.004, 0.017, 0.017), 0.004, 'ALUMINIO', 30))
    for a in (np.pi / 2, -np.pi / 2, np.pi):
        d = np.array([0, np.cos(a), np.sin(a)])
        pecas.append(tubo([d * 0.045, d * 0.115 - [0.006, 0, 0], d * 0.178], [0.017, 0.012, 0.011], 6, 'ALUMINIO'))
    out = []
    for mt, V, N, I in (p[:4] for p in pecas):
        out.append(('volante', (mt, V @ R.T + c, N @ R.T, I)))
    return out, [float(c[0]), float(c[1]), float(c[2])]


def interior(nome, c, db, x_fora, olho, simples):
    m = medidas(c, olho)
    pecas = teto(c, m, simples) + forro(c, db, m)
    pecas += folha_da_porta(c, db, m)
    pecas += painel(c, m, olho)
    v, eixo = volante(olho)
    pecas += v
    esp = c.get('dois') is not None and nome in ('tie', 'beijaflor')
    mat = 'ESTOFADO' if esp else 'BANCO'
    ya, za = olho[1] - 0.77, olho[2] - 0.24
    ya = max(ya, m['piso'] + 0.13)
    for x in (olho[0], -olho[0]):
        pecas.append(('corpo', banco(x, ya, za, 0.235, 0.30, mat, min(0.56, m['teto'] - ya - 0.30))))
    if not c.get('dois'):
        zr = max(m['tras'] + 0.10, za - 0.92)
        pecas.append(('corpo', banco(0, ya + 0.02, zr, min(m['larg'] - 0.17, 0.60), 0.32, 'BANCO', 0.50)))
    # espelho de dentro e quebra-sol
    zt = c['cabl'][2][0]
    yt = m['teto'] - 0.075
    pecas.append(('corpo', bloco((0, yt - 0.055, zt - 0.03), (0.115, 0.032, 0.013), 0.012, 'PLASTICO', 80)))
    pecas.append(('corpo', quadro((0, yt - 0.055, zt - 0.0445), (-0.105, 0, 0), (0, 0.025, 0), 'ESPELHO')))
    pecas.append(('corpo', tubo([(0, yt - 0.03, zt - 0.02), (0, yt + 0.02, zt - 0.03)], 0.008, 5, 'PLASTICO')))
    # onde o quadril de quem dirige descansa (altura, frente), o assoalho e até onde vai o pé
    senta = [round(float(q), 3) for q in (ya + 0.10, za + 0.12, m['piso'], m['pes'])]
    return pecas, eixo, senta


def dobradica(c, x_fora):
    """Onde a porta gira: na quina da frente dela. Quem abre para cima gira noutro eixo."""
    P = poligono_da_porta(c)
    y = P[:, 1].min() + 0.42
    perto = P[np.abs(P[:, 1] - y) < 0.12]
    z = float((perto if len(perto) else P)[:, 0].max()) - 0.02
    d = dict(x=round(x_fora(y, z) - 0.03, 4), y=round(float(y), 4), z=round(z, 4), f=round(float(P[:, 0].min()), 4))
    if c.get('sobe'):
        d['sobe'] = 1
    return d
