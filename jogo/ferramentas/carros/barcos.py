"""O que anda na água: o jet Lambari e a lancha Tucunaré. Desenho próprio, feito de campo de distância.
Medidas em metros: x = esquerda, y = altura (0 = linha da água), z = frente.
Uso: barcos.py <guardados>   (depois: lista.py <saida.bin> <guardados> --junta)"""
import sys, os, pickle
import bpy  # antes do mathutils
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from molde import *
from tela import oclusao
from extras import toro, leva, torno


def secao(t):
    """Metade da largura do casco conforme sobe da quilha (0) à borda (1): fundo em V até a quina, costado quase reto depois."""
    return np.where(t < .34, .87 * (np.maximum(t, 1e-4) / .34) ** .86, .87 + .13 * (np.clip(t - .34, 0, 1) / .66) ** .75)
def lado(f, y, z):
    """Onde o costado passa na altura y."""
    b, k, g = (perfil(q, z) for q in f[:3]); t = np.clip((y - k) / np.maximum(g - k, 1e-3), 0, 1); w = np.clip((z - f[3]) / f[4], 0, 1); return b * (secao(t) * (1 - w) + t ** .62 * w)
def casco(p, f, zs):
    """Casco em V com quina. f = (meia largura, quilha, borda, onde a proa começa a afinar, em quanto). Negativo do lado de dentro."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; e = .004; d = x - lado(f, y, z); gy = (lado(f, y + e, z) - lado(f, y - e, z)) / (2 * e); gz = (lado(f, y, z + e) - lado(f, y, z - e)) / (2 * e)
    return np.maximum(d / np.sqrt(1 + np.minimum(gy * gy, 30) + np.minimum(gz * gz, 9)), np.maximum(perfil(f[1], z) - y, np.maximum(zs[0] - z, z - zs[1])))
def costado(f, zs, y0, y1, nz, nu, mat):
    """Chapa lisa do casco entre as alturas y0(z) e y1(z), dos dois lados, com a normal da própria curva."""
    z, u = np.meshgrid(np.linspace(*zs, nz), np.linspace(0, 1, nu), indexing='ij'); e = 1e-3
    def ponto(z, u): z, u = np.clip(z, *zs), np.clip(u, 0, 1); a = y0(z); y = a + u * np.maximum(y1(z) - a, 1e-3); return np.stack([lado(f, y, z), y, z], -1)
    V = ponto(z, u).reshape(-1, 3); N = un(np.cross((ponto(z, u + e) - ponto(z, u - e)).reshape(-1, 3), (ponto(z + e, u) - ponto(z - e, u)).reshape(-1, 3))); N *= np.where(N[:, :1] < 0, -1, 1)
    i, j = np.meshgrid(np.arange(nz - 1), np.arange(nu - 1), indexing='ij'); k = (i * nu + j).ravel(); I = np.concatenate([np.stack([k, k + 1, k + nu + 1], 1), np.stack([k, k + nu + 1, k + nu], 1)]); fc = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); m = (fc * N[I].mean(1)).sum(1) < 0; I[m] = I[m][:, ::-1]
    return [(mat, V * [s, 1, 1], N * [s, 1, 1], I if s > 0 else I[:, ::-1]) for s in (1, -1)]
def espelho(f, z, y0, y1, nu, mat):
    """Espelho de popa: a tampa chata de trás."""
    y = np.linspace(y0(z), y1(z), nu); x = lado(f, y, np.full(nu, z)); V = np.concatenate([np.stack([x, y, 0 * y + z], 1), np.stack([-x, y, 0 * y + z], 1)]); i = np.arange(nu - 1); return mat, V, np.tile([0, 0, -1.], (2 * nu, 1)), np.concatenate([np.stack([i, i + nu + 1, i + 1], 1), np.stack([i, i + nu, i + nu + 1], 1)])
elipse = lambda p, c, r: (np.linalg.norm((p - np.array(c)) / np.array(r), axis=1) - 1) * min(r)
def friso(f, zs, alt, r, n, lados, mat, fora=.004):
    """Borracha (ou filete) que corre pelo costado na altura alt(z), dos dois lados."""
    z = np.linspace(*zs, n); y = alt(z); x = lado(f, y, z); return [tubo(np.stack([s * (x + fora), y, z], 1), r, lados, mat) for s in (1, -1)]


def lambari(q):
    """Jet de dois lugares: casco com quina, vão para o pé, banco comprido e guidão alto."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps); h = (.022, .03, .05)[q]; T = lambda *v: v[q]; zs = (-1.5, 1.62)
    f = ([(-1.5, .53), (-1.0, .58), (-.2, .60), (.5, .55), (1.0, .42), (1.4, .20), (1.62, .012)], [(-1.5, -.27), (.3, -.31), (.9, -.23), (1.3, -.03), (1.62, .25)], [(-1.5, .25), (-.6, .28), (.4, .33), (1.0, .40), (1.62, .47)], .55, .75)
    corte = lambda z: perfil(f[2], z) - .13 - .03 * np.clip(z, 0, 1.6); topo = lambda p: p[:, 1] - perfil(f[2], p[:, 2])
    quilha = lambda z: perfil(f[1], z); quina = lambda z: quilha(z) + .34 * (perfil(f[2], z) - quilha(z)); nz = T(30, 16, 8)
    a('corpo', *costado(f, zs, quilha, quina, nz, T(5, 3, 2), 'PINTURA2'), *costado(f, zs, quina, corte, nz, T(4, 3, 2), 'PINTURA2'), espelho(f, zs[0], quilha, corte, T(9, 6, 4), 'PINTURA2'))
    pf = curva([(-1.22, .10), (-1.12, .50, .06), (-.98, .60, .05), (.06, .575, .10), (.26, .735, .10), (.46, .80, .08), (.74, .715, .3), (1.10, .565, .3), (1.46, .445, .08), (1.56, .32), (1.4, .10)])
    larg = [(-1.25, .13), (-1.0, .185), (0, .185), (.2, .21), (.45, .335), (.75, .37), (1.05, .30), (1.35, .17), (1.6, .03)]
    def miolo(p, r=.075): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; return rinter(sd(pf, z, y), (x - perfil(larg, z) * (1.04 - .30 * np.clip((y - .3) / .5, 0, 1) ** 2)) * .93, r)
    def cima(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; bn = rinter(rinter(casco(p, f, zs), topo(p), .035), corte(z) - y - .012, .008)
        vao = rinter(np.abs(x - .345) - .13, np.maximum(np.abs(z + .62) - .92, .155 + .05 * np.clip(z + .1, 0, 1) - y), .02); return smin(np.maximum(bn, -vao), np.maximum(miolo(p), corte(z) - y - .005), .035)
    a('corpo', solido(cima, [-.68, .02, -1.56], [.68, .88, 1.70], h, 'PINTURA', T(2100, 560, 140), T(.02, .05, .1)))
    # banco em dois degraus, abraçando o pedestal
    bz = curva([(-1.08, .50, .05), (-1.06, .72, .08), (-.62, .745, .1), (-.50, .675, .08), (.12, .665, .12), (.24, .71, .04), (.27, .62, .04), (.05, .545, .1), (-.98, .565, .1)])
    a('corpo', solido(lambda p: rinter(sd(bz, p[:, 2], p[:, 1]), np.abs(p[:, 0]) - .178 + .16 * np.clip(p[:, 1] - .62, 0, 1) - .02 * np.clip(-p[:, 2] - .5, 0, .2), .055), [-.24, .46, -1.14], [.24, .80, .32], .02, 'BANCO', T(420, 130, 40), .015))
    a('corpo', solido(lambda p: np.maximum(np.maximum(miolo(p) - .008, .60 - .10 * np.clip(p[:, 2] - .75, 0, 1) - p[:, 1]), np.maximum(np.abs(p[:, 0]) - .15 + .10 * np.clip(p[:, 2] - .6, 0, 1), .50 - p[:, 2])), [-.2, .45, .45], [.2, .85, 1.5], .02, 'BRILHO', T(200, 70, 20), .02))
    a('corpo', *friso(f, (-1.49, 1.58), lambda z: corte(z) + .004, .028, T(30, 16, 8), T(7, 5, 3), 'PLASTICO', -.004))
    for s in (1, -1): a('corpo', quadro((s * .345, .163, -.72), (.115, 0, 0), (0, 0, -.76), 'BORRACHA'))
    if q < 2:
        a('corpo', tubo([(.12, .60, -1.10), (.14, .74, -1.20), (.06, .765, -1.22), (-.06, .765, -1.22), (-.14, .74, -1.20), (-.12, .60, -1.10)], .014, T(7, 5), 'CROMADO'), tubo([(0, -.06, -1.40), (0, -.06, -1.60)], [.11, .088], T(14, 8), 'ACO'), tubo([(0, -.06, -1.585), (0, -.06, -1.58)], [.086, .002], T(14, 8), 'QUADRO'), bloco((0, .262, -1.36), (.27, .012, .12), .01, 'BORRACHA', T(30, 14)))
        for s in (1, -1): a('corpo', solido(lambda p: elipse(p, (s * .395, .72, .62), (.085, .05, .06)), [s * .395 - .1, .66, .54], [s * .395 + .1, .78, .70], .014, 'PINTURA', T(80, 28)), quadro((s * .395, .72, .585), (-.066, 0, 0), (0, .034, 0), 'ESPELHO'), tubo([(s * .27, .66, .60), (s * .35, .70, .62)], .016, 5, 'PLASTICO'))
    L = T(9, 6, 4); a('guidao', tubo([(0, .74, .40), (0, .955, .30)], [.062, .046], L, 'PLASTICO'), bloco((0, .968, .275), (.10, .032, .045), .03, 'PLASTICO', T(70, 24, 12)))
    B = np.array([(.355, .975, .135), (.25, .985, .19), (.12, .975, .255), (.04, .965, .28), (0, .965, .28)]); a('guidao', tubo(np.concatenate([B, (B * [-1, 1, 1])[-2::-1]]), .0125, L, 'ACO'), *[tubo([(s * .225, .986, .20), (s * .36, .975, .132)], .0195, L, 'BORRACHA') for s in (1, -1)])
    if q == 0: a('guidao', quadro((0, .992, .247), (-.05, 0, 0), (0, .012, .028), 'BRILHO'), *[tubo([(s * .19, .985, .235), (s * .26, .97, .235), (s * .34, .965, .185)], .006, 4, 'ALUMINIO') for s in (1, -1)])
    return P


def tucunare(q):
    """Lancha de passeio de 6,6 m: poço aberto, sofá na popa, dois bancos, para-brisa, arco com toldo e solário."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps); h = (.045, .06, .085)[q]; T = lambda *v: v[q]; zs = (-3.2, 3.42)
    f = ([(-3.2, 1.06), (-2, 1.15), (0, 1.17), (1.4, 1.04), (2.4, .70), (3.0, .34), (3.42, .02)], [(-3.2, -.36), (.5, -.40), (1.8, -.32), (2.7, -.03), (3.42, .52)], [(-3.2, .60), (-1, .64), (1, .72), (2.4, .82), (3.42, .92)], .9, 1.9)
    borda = lambda z: perfil(f[2], z); poco = lambda p, e=0: caixa(p, (0, .86, -.55), (.86 + e, .66 + e, 1.95 + e), .16 + e); lo, hi = [-1.28, -.5, -3.3], [1.28, 1.05, 3.55]; meia = lambda z: np.maximum(.03 + .05 * np.clip(z, 0, 3), perfil(f[1], z) + .002)
    quilha = lambda z: perfil(f[1], z); quina = lambda z: np.minimum(quilha(z) + .34 * (borda(z) - quilha(z)), meia(z)); nz = T(32, 16, 8); cinta = lambda z: borda(z) - .09
    a('corpo', *costado(f, zs, quilha, quina, nz, T(5, 3, 2), 'PINTURA2'), *costado(f, zs, quina, meia, nz, T(3, 2, 2), 'PINTURA2'), espelho(f, zs[0], quilha, meia, T(7, 5, 3), 'PINTURA2'))
    a('corpo', *costado(f, zs, meia, cinta, nz, T(5, 3, 2), 'PINTURA'), espelho(f, zs[0], meia, cinta, T(5, 3, 2), 'PINTURA'))
    a('corpo', solido(lambda p: np.maximum(np.minimum(np.maximum(rinter(casco(p, f, zs) - .004, p[:, 1] - borda(p[:, 2]), .035), borda(p[:, 2]) - .115 - p[:, 1]), np.maximum(np.maximum(poco(p, T(.045, .045, .08)), casco(p, f, zs) + .02), p[:, 1] - borda(p[:, 2]) + .03)), -poco(p)), lo, hi, T(.045, .045, .07), 'PINTURA2', T(1500, 430, 130), T(.025, .06, .12)))
    a('corpo', quadro((0, .212, -.55), (.76, 0, 0), (0, 0, -1.80), 'TECIDO'), *friso(f, (-3.19, 3.36), lambda z: borda(z) - .10, .034, T(32, 16, 8), T(7, 5, 3), 'PLASTICO', .002), *friso(f, (-3.19, 3.05), lambda z: meia(z) - .01, .012, T(26, 14, 6), 4, 'PINTURA2', .002))
    # sofá, bancos, painel
    W, B1 = 'ESTOFADO', 'LONA'; b = lambda c, m, r, mat, n: bloco(c, m, r, mat, T(*n)); a('corpo', b((0, .41, -2.02), (.80, .17, .32), .07, W, (120, 50, 14)), b((0, .74, -2.36), (.80, .22, .085), .06, B1, (90, 40, 14)))
    for s in (1, -1): a('corpo', b((s * .46, .47, .02), (.25, .09, .25), .06, W, (90, 40, 12)), b((s * .46, .79, -.20), (.245, .28, .07), .06, B1, (90, 40, 12)), b((s * .46, .30, .02), (.08, .11, .08), .02, 'ACO', (24, 12, 12)))
    a('corpo', b((-.46, .60, .95), (.32, .33, .19), .08, 'PINTURA2', (110, 50, 14)), b((.50, .52, 1.0), (.28, .24, .15), .06, 'PINTURA2', (80, 36, 12)), b((-.46, .905, .80), (.27, .045, .07), .03, 'BRILHO', (50, 24, 12)))
    a('corpo', b((0, .80, 2.0), (.42, .06, .50), .05, B1, (90, 40, 12)), b((0, .655, -2.82), (.74, .06, .28), .05, B1, (90, 40, 12)), b((0, .13, -3.42), (.88, .04, .27), .035, 'PINTURA2', (60, 30, 12)), b((0, .172, -3.42), (.80, .006, .21), .005, 'TECIDO', (30, 14, 12)))
    # para-brisa curvo com moldura
    n = T(15, 9, 5); u = np.linspace(-1, 1, n); pe = np.stack([.98 * u, .70 + 0 * u, 1.45 - .52 * np.abs(u) ** 2.4], 1); al = np.stack([.88 * u, 1.10 - .06 * np.abs(u) ** 3, 1.10 - .46 * np.abs(u) ** 2.4], 1)
    for s in (1, -1):
        V = np.concatenate([pe, al]); i = np.arange(n - 1); I = np.concatenate([np.stack([i, i + 1, i + 1 + n], 1), np.stack([i, i + 1 + n, i + n], 1)]); N = un(np.stack([V[:, 0] * .55, 0 * V[:, 0] + .55, 0 * V[:, 0] + .8], 1)); fc = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); I = np.where(((fc * N[I[:, 0]]).sum(1) < 0)[:, None], I[:, ::-1], I); a('corpo', ('ACRILICO', V + N * .006 * s, N * s, I if s > 0 else I[:, ::-1]))
    a('corpo', tubo(al, .018, T(6, 4, 3), 'ALUMINIO'), tubo(pe, .022, T(5, 4, 3), 'PLASTICO'))
    # arco e toldo
    for z, k in ((-.95, -.25), (-1.35, -.10)): a('corpo', tubo([(1.05, .60, z), (1.0, 1.2, z + k * .5), (.86, 1.80, z + k), (.60, 1.93, z + k), (0, 1.96, z + k), (-.60, 1.93, z + k), (-.86, 1.80, z + k), (-1.0, 1.2, z + k * .5), (-1.05, .60, z)], T(.028, .03, .035), T(7, 5, 3), 'ALUMINIO'))
    m = T(11, 5, 3); u, w = np.meshgrid(np.linspace(-1, 1, m), np.linspace(0, 1, 7), indexing='ij'); X, Z = u * .98, -2.05 + w * 2.55; Y = 2.0 - .13 * np.abs(u) ** 2.6 - .035 * np.cos(w * np.pi * 4) - .10 * (np.abs(w - .5) * 2) ** 6; V = np.stack([X, Y, Z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(6), indexing='ij'); k = (i * 7 + j).ravel(); I = np.concatenate([np.stack([k, k + 1, k + 8], 1), np.stack([k, k + 8, k + 7], 1)]); N = un(np.stack([u * .32, 1 + 0 * u, (w - .5) * .3], -1).reshape(-1, 3))
    a('corpo', ('LONA', V, N, I), ('LONA', V - N * .015, -N, I[:, ::-1]))
    if q < 2:
        z = np.linspace(1.55, 3.32, 9); bx, g = perfil(f[0], z), perfil(f[2], z); up = np.array([0, .20, .27, .29, .30, .30, .30, .29, .26])
        for s in (1, -1): a('corpo', tubo(np.stack([s * np.maximum(bx - .05, 0), g + up, z], 1), .013, T(6, 4), 'CROMADO'), *[tubo([(s * max(bx[k] - .05, 0), g[k] - .01, z[k]), (s * max(bx[k] - .05, 0), g[k] + up[k], z[k])], .011, 4, 'CROMADO') for k in (2, 4, 6)])
        a('corpo', tubo([(.36, .15, -3.60), (.36, .52, -3.62), (.14, .52, -3.62), (.14, .15, -3.60)], .014, T(6, 4), 'CROMADO'), *[tubo([(s * .80, .60, -3.05), (s * .80, .80, -3.05), (s * .80, .80, -2.62), (s * .80, .60, -2.62)], .013, 5, 'CROMADO') for s in (1, -1)], *[tubo([(s * .86, .72, z), (s * .86, .78, z), (s * .86, .78, z + .16), (s * .86, .72, z + .16)], .010, 4, 'CROMADO') for s in (1, -1) for z in (1.2,)])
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
