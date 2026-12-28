"""O que anda na água: o jet Lambari e a lancha Tucunaré. Desenho próprio, feito de campo de distância.
Medidas em metros: x = esquerda, y = altura (0 = linha da água), z = frente.
Uso: barcos.py <guardados>   (depois: lista.py <saida.bin> <guardados> --junta)"""
import sys, os, pickle
import bpy  # antes do mathutils
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from molde import *
from tela import oclusao
from extras import toro, leva, torno


def casco(p, f, zs, V=.6):
    """Casco em V. f = (meia largura, quilha, borda) ao longo de z; negativo do lado de dentro."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; b, k, g = (perfil(q, z) for q in f); t = np.clip((y - k) / np.maximum(g - k, 1e-3), 0, 1)
    return np.maximum(np.maximum((x - b * t ** V) * .78, (y - g) * .95), np.maximum(zs[0] - z, z - zs[1]))
elipse = lambda p, c, r: (np.linalg.norm((p - np.array(c)) / np.array(r), axis=1) - 1) * min(r)
def friso(f, zs, dy, r, n, lados, mat, fora=.004):
    """Borracha que contorna a borda, dos dois lados."""
    z = np.linspace(*zs, n); b, g = perfil(f[0], z), perfil(f[2], z); return [tubo(np.stack([s * (b + fora), g + dy, z], 1), r, lados, mat) for s in (1, -1)]


def lambari(q):
    """Jet de dois lugares: casco em V, vão para o pé, banco comprido e guidão alto."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps); h = (.026, .032, .05)[q]; T = lambda *v: v[q]; zs = (-1.5, 1.6)
    f = ([(-1.5, .50), (-1.2, .56), (-.2, .59), (.5, .54), (1.0, .40), (1.4, .18), (1.6, .012)], [(-1.5, -.30), (.3, -.33), (.9, -.24), (1.3, -.02), (1.6, .27)], [(-1.5, .24), (-.6, .28), (.4, .33), (1.0, .39), (1.6, .42)])
    corte = lambda p: perfil(f[2], p[:, 2]) - .15 - .05 * np.clip(p[:, 2], 0, 1.6)
    a('corpo', solido(lambda p: np.maximum(casco(p, f, zs), p[:, 1] - corte(p)), [-.66, -.40, -1.56], [.66, .30, 1.66], h, 'PINTURA2', T(520, 170, 60), .03))
    def cima(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; d = np.maximum(casco(p, f, zs), corte(p) - y - .01)
        d = smin(d, elipse(p, (0, .38, .74), (.35, .27, .74)), .07); d = smin(d, caixa(p, (0, .60, .34), (.15, .22, .19), .10), .10); d = smin(d, caixa(p, (0, .42, -.50), (.195, .24, .78), .08), .05)
        vao = np.maximum(np.maximum(np.abs(x - .352) - .108, np.abs(z + .60) - .86), .165 - y); return np.maximum(d, -vao)
    a('corpo', solido(cima, [-.66, .02, -1.56], [.66, .88, 1.66], h, 'PINTURA', T(1500, 460, 130), .025))
    a('corpo', solido(lambda p: smin(caixa(p, (0, .70, -.12), (.15, .085, .36), .07), caixa(p, (0, .745, -.80), (.165, .095, .36), .08), .06), [-.2, .58, -1.2], [.2, .88, .28], .022, 'BANCO', T(300, 110, 36)))
    a('corpo', solido(lambda p: np.maximum(elipse(p, (0, .43, .78), (.19, .245, .58)), .52 - p[:, 1]), [-.24, .5, .1], [.24, .72, 1.42], .024, 'BRILHO', T(200, 70, 20)), *friso(f, (-1.48, 1.55), -.07, .03, T(26, 14, 8), T(6, 4, 3), 'PLASTICO'))
    for s in (1, -1): a('corpo', quadro((s * .352, .172, -.60), (.10, 0, 0), (0, 0, -.82), 'BORRACHA'))
    if q < 2:
        a('corpo', tubo([(.13, .70, -1.12), (.14, .82, -1.22), (0, .835, -1.24), (-.14, .82, -1.22), (-.13, .70, -1.12)], .015, T(7, 5), 'CROMADO'), tubo([(0, -.10, -1.46), (0, -.10, -1.62)], [.10, .085], T(12, 8), 'ACO'), bloco((0, .30, -1.40), (.20, .04, .10), .03, 'PLASTICO', T(50, 24)))
        for s in (1, -1): a('corpo', bloco((s * .33, .66, .70), (.085, .045, .035), .025, 'PLASTICO', T(60, 24)), quadro((s * .33, .66, .663), (-.066, 0, 0), (0, .032, 0), 'ESPELHO'), tubo([(s * .20, .58, .66), (s * .29, .645, .70)], .014, 5, 'PLASTICO'))
    L = T(9, 6, 4); a('guidao', tubo([(0, .74, .40), (0, .955, .30)], [.055, .042], L, 'PLASTICO'), bloco((0, .965, .275), (.10, .035, .045), .03, 'PLASTICO', T(70, 24, 12)))
    B = np.array([(.355, .975, .135), (.25, .985, .19), (.12, .975, .255), (.04, .965, .28), (0, .965, .28)]); a('guidao', tubo(np.concatenate([B, (B * [-1, 1, 1])[-2::-1]]), .0125, L, 'ACO'), *[tubo([(s * .225, .986, .20), (s * .36, .975, .132)], .0195, L, 'BORRACHA') for s in (1, -1)])
    if q == 0: a('guidao', quadro((0, .992, .247), (-.05, 0, 0), (0, .012, .028), 'BRILHO'), *[tubo([(s * .19, .985, .235), (s * .26, .97, .235), (s * .34, .965, .185)], .006, 4, 'ALUMINIO') for s in (1, -1)])
    return P


def tucunare(q):
    """Lancha de passeio de 6,6 m: poço aberto, sofá na popa, dois bancos, para-brisa, arco com toldo e solário."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps); h = (.048, .06, .085)[q]; T = lambda *v: v[q]; zs = (-3.2, 3.4)
    f = ([(-3.2, 1.02), (-2, 1.13), (0, 1.16), (1.4, 1.03), (2.4, .68), (3.0, .32), (3.4, .02)], [(-3.2, -.38), (.5, -.42), (1.8, -.34), (2.7, -.05), (3.4, .48)], [(-3.2, .60), (-1, .64), (1, .72), (2.4, .82), (3.4, .90)])
    borda = lambda p: perfil(f[2], p[:, 2]); poco = lambda p, e=0: caixa(p, (0, .85, -.55), (.88 + e, .66 + e, 1.95 + e), .16 + e); lo, hi = [-1.25, -.5, -3.3], [1.25, 1.0, 3.5]
    a('corpo', solido(lambda p: np.maximum(casco(p, f, zs), p[:, 1] - .05), lo, hi, h, 'PINTURA2', T(560, 200, 70), .04))
    a('corpo', solido(lambda p: np.maximum(np.maximum(casco(p, f, zs), .045 - p[:, 1]), np.maximum(p[:, 1] - borda(p) + .11, -poco(p, .035))), lo, hi, h, 'PINTURA', T(900, 300, 110), .03))
    a('corpo', solido(lambda p: np.maximum(np.minimum(np.maximum(casco(p, f, zs), borda(p) - .115 - p[:, 1]), np.maximum(poco(p, .04), p[:, 1] - borda(p) + .02)), -poco(p)), lo, hi, h, 'PINTURA2', T(1100, 360, 120), .03))
    a('corpo', quadro((0, .20, -.55), (.80, 0, 0), (0, 0, -1.85), 'TECIDO'), *friso(f, (-3.18, 3.33), -.09, .035, T(30, 16, 8), T(6, 4, 3), 'PLASTICO', .01))
    # sofá, bancos, painel
    W = 'PINTURA2'; b = lambda c, m, r, mat, n: bloco(c, m, r, mat, T(*n)); a('corpo', b((0, .40, -2.02), (.80, .17, .32), .07, W, (110, 50, 14)), b((0, .72, -2.33), (.80, .20, .09), .06, 'PINTURA', (90, 40, 14)))
    for s in (1, -1): a('corpo', b((s * .46, .46, .02), (.25, .10, .25), .06, W, (90, 40, 12)), b((s * .46, .78, -.20), (.25, .27, .075), .06, 'PINTURA', (90, 40, 12)), b((s * .46, .30, .02), (.09, .10, .09), .02, 'ACO', (24, 12, 12)))
    a('corpo', b((-.46, .60, .92), (.32, .32, .17), .07, W, (110, 50, 14)), b((.50, .52, .98), (.28, .24, .14), .06, W, (80, 36, 12)), b((-.46, .90, .80), (.27, .05, .07), .03, 'BRILHO', (50, 24, 12)))
    a('corpo', b((0, .80, 1.95), (.42, .055, .52), .05, 'PINTURA', (90, 40, 12)), b((0, .66, -2.80), (.70, .07, .30), .05, 'PINTURA', (90, 40, 12)), b((0, .14, -3.40), (.86, .045, .26), .04, W, (60, 30, 12)))
    # para-brisa curvo com moldura
    n = T(15, 9, 5); u = np.linspace(-1, 1, n); pe = np.stack([.98 * u, .70 + 0 * u, 1.45 - .52 * np.abs(u) ** 2.4], 1); al = np.stack([.86 * u, 1.17 - .07 * np.abs(u) ** 3, 1.06 - .46 * np.abs(u) ** 2.4], 1)
    for s in (1, -1):
        V = np.concatenate([pe, al]); i = np.arange(n - 1); I = np.concatenate([np.stack([i, i + 1, i + 1 + n], 1), np.stack([i, i + 1 + n, i + n], 1)]); N = un(np.stack([V[:, 0] * .55, 0 * V[:, 0] + .55, 0 * V[:, 0] + .8], 1)); fc = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); I = np.where(((fc * N[I[:, 0]]).sum(1) < 0)[:, None], I[:, ::-1], I); a('corpo', ('VIDRO', V + N * .006 * s, N * s, I if s > 0 else I[:, ::-1]))
    a('corpo', tubo(al, .018, T(6, 4, 3), 'ALUMINIO'), tubo(pe, .02, T(5, 4, 3), 'PLASTICO'))
    # arco e toldo
    for z, k in ((-.95, -.25), (-1.35, -.10)): a('corpo', tubo([(1.06, .62, z), (1.0, 1.2, z + k * .5), (.86, 1.80, z + k), (.60, 1.93, z + k), (0, 1.96, z + k), (-.60, 1.93, z + k), (-.86, 1.80, z + k), (-1.0, 1.2, z + k * .5), (-1.06, .62, z)], T(.028, .03, .035), T(7, 5, 3), 'ALUMINIO'))
    m = T(9, 5, 3); u, w = np.meshgrid(np.linspace(-1, 1, m), np.linspace(0, 1, 5), indexing='ij'); X, Z = u * .92, -2.05 + w * 2.55; Y = 2.0 - .10 * u ** 2 - .05 * np.cos(w * np.pi * 4) * .4; V = np.stack([X, Y, Z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(4), indexing='ij'); k = (i * 5 + j).ravel(); I = np.concatenate([np.stack([k, k + 1, k + 6], 1), np.stack([k, k + 6, k + 5], 1)]); N = un(np.stack([u * .22, 1 + 0 * u, 0 * u], -1).reshape(-1, 3))
    a('corpo', ('PINTURA', V, N, I), ('PINTURA', V - N * .015, -N, I[:, ::-1]))
    if q < 2:
        z = np.linspace(1.55, 3.30, 9); bx, g = perfil(f[0], z), perfil(f[2], z); up = np.array([0, .20, .27, .29, .30, .30, .30, .29, .26])
        for s in (1, -1): a('corpo', tubo(np.stack([s * np.maximum(bx - .05, 0), g + up, z], 1), .013, T(6, 4), 'CROMADO'), *[tubo([(s * max(bx[k] - .05, 0), g[k] - .01, z[k]), (s * max(bx[k] - .05, 0), g[k] + up[k], z[k])], .011, 4, 'CROMADO') for k in (2, 4, 6)])
        a('corpo', tubo([(.36, .16, -3.55), (.36, .52, -3.58), (.14, .52, -3.58), (.14, .16, -3.55)], .014, T(6, 4), 'CROMADO'), *[tubo([(s * .72, .62, -3.05), (s * .72, .80, -3.05), (s * .72, .80, -2.85)], .013, 5, 'CROMADO') for s in (1, -1)])
    al_ = .42; nn = np.array([0, np.sin(al_), -np.cos(al_)]); upv = np.array([0, np.cos(al_), np.sin(al_)]); R = np.stack([nn, upv, np.cross(nn, upv)], 1); c = np.array([-.46, .93, .66]); r = [toro((0, 0, 0), .165, .014, T(24, 14, 8), T(7, 5, 3), 'BORRACHA')]
    for t in (np.pi, np.pi * .4, -np.pi * .4): r.append(tubo([(-.02, .02 * np.cos(t), .02 * np.sin(t)), (-.002, .16 * np.cos(t), .16 * np.sin(t))], .012, 5, 'CROMADO'))
    a('volante', *[leva(x, R, c) for x in r]); return P


LISTA = dict(
    lambari=(lambari, 3, dict(carro=0, eixo=un(np.array([0, .955 - .74, .30 - .40])).round(5).tolist(), pe=[0, .74, .40], rodaF=[0, 0, 1], rodaT=[0, 0, -1], lado=[-1.6, 1.6, -.2, 1.0], raio=2.0), ['corpo', 'guidao', 'garfo', 'rodaF', 'rodaT', 'balanca', 'mola', 'pedivela']),
    tucunare=(tucunare, 3, dict(carro=1, rodas=[[0, 0, 0]] * 4, raio=4.2, lado=[-3.6, 3.4, -.2, 1.0], volante=[-.46, .93, .66]), ['corpo', '', '', '', '', '', '', 'volante']))
if __name__ == '__main__':
    guard = sys.argv[1]
    for nome in sys.argv[2:] or LISTA:
        f, nv, meta, grupos = LISTA[nome]; ns = []
        for q in range(nv):
            P = f(q); V = np.concatenate([p[1] for _, p in P]); N = np.concatenate([p[2] for _, p in P]); o = np.cumsum([0] + [len(p[1]) for _, p in P]); I = np.concatenate([p[3] + k for (_, p), k in zip(P, o)]); mt = np.concatenate([np.full(len(p[1]), M[p[0]]) for _, p in P]); g = np.concatenate([np.full(len(p[1]), grupos.index(g)) for g, p in P]); U = np.concatenate([p[4] if len(p) > 4 else np.zeros((len(p[1]), 2)) for _, p in P])
            ns.append(dict(V=V, N=un(N), I=I, M=mt, G=g, A=np.clip(oclusao(V, un(N), [(V, I)], raios=(24, 14, 10)[q], longe=.45 if nome == 'lambari' else .9, sobe=.006), .16, 1), U=U)); print(nome, q, len(V), 'v', len(I), 't')
        pickle.dump((meta, ns), open(f'{guard}/x_{nome}.pkl', 'wb'))
