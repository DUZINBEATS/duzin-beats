"""O que anda junto com os carros: a bicicleta Magrela, o carro visto por dentro, giroflex, letreiro de táxi, escada no teto e o som da caçamba.
Uso: extras.py <guardados>   (depois: lista.py <saida.bin> <guardados> --junta)"""
import sys, os, pickle
import bpy  # antes do mathutils
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from molde import *
from tela import oclusao

def toro(c, R, r, seg, lados, mat): t = np.linspace(0, 2 * np.pi, lados + 1); m, V, N, I = gira([(R + r * np.cos(a), r * np.sin(a)) for a in t], seg, mat); return m, V + np.array(c), N, I
def torno(c, perf, seg, mat, lado=1): m, V, N, I = gira(perf, seg, mat); s = np.array([lado, 1, 1]); return m, V * s + np.array(c), N * s, I if lado > 0 else I[:, ::-1]
def disco(c, r, seg, mat, lado=1): a = np.linspace(0, 2 * np.pi, seg, endpoint=False); V = np.concatenate([[[0, 0, 0]], np.stack([0 * a, np.cos(a) * r, np.sin(a) * r], 1)]) + np.array(c); i = np.arange(seg); I = np.stack([0 * i, i + 1, (i + 1) % seg + 1], 1); return mat, V, np.tile([lado, 0, 0.], (len(V), 1)), I
def arco(c, R, a0, a1, n): a = np.linspace(a0, a1, n); return np.stack([0 * a, np.sin(a) * R, np.cos(a) * R], 1) + np.array(c)
def leva(p, M, t=(0, 0, 0)): m, V, N, I, *u = p; return (m, V @ np.array(M).T + np.array(t), N @ np.array(M).T, I, *u)


def magrela(q):
    """Bicicleta de bairro: quadro de aço, garupa de carga, para-lama e campainha."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps); L = (8, 5, 3)[q]; F, T, C = np.array([0, .33, .53]), np.array([0, .33, -.53]), np.array([0, .30, -.09]); e = un(np.array([0, .9455, -.3256])); eixo = lambda y: np.array([0, y, .49 - (y - .33) * .3444])
    a('corpo', tubo([eixo(.71), eixo(.90)], .021, L, 'PINTURA'), tubo([eixo(.865), (0, .75, -.24)], .0155, L, 'PINTURA'), tubo([eixo(.745), C], .0185, L, 'PINTURA'), tubo([C, (0, .79, -.249)], .0155, L, 'PINTURA'), tubo([(0, .78, -.247), (0, .865, -.27)], .0125, L, 'CROMADO'))
    for s in (1, -1): a('corpo', tubo([(s * .018, .745, -.24), (s * .045, .60, -.34), (s * .055, .335, -.53)], .0085, max(4, L - 2), 'PINTURA'), tubo([C + (s * .02, 0, -.02), (s * .042, .31, -.25), (s * .055, .33, -.53)], .0095, max(4, L - 2), 'PINTURA'))
    # selim, garupa, para-lama, corrente
    a('corpo', solido(lambda p: smin(np.linalg.norm((p - [0, .885, -.33]) / [1, .42, .85], axis=1) - .078, np.linalg.norm((p - [0, .892, -.20]) / [.42, .33, 1.9], axis=1) - .046, .05), [-.1, .82, -.44], [.1, .95, -.08], .011, 'BANCO', (420, 120, 40)[q]))
    if q < 2:
        a('corpo', *[tubo([(s * .055, .715, -.30), (s * .062, .725, -.42), (s * .062, .725, -.80)], .005, 5, 'QUADRO') for s in (1, 0, -1)], *[tubo([(.062, .725, z), (-.062, .725, z)], .005, 4, 'QUADRO') for z in (-.36, -.50, -.64, -.79)], *[tubo([(s * .062, .725, -.70), (s * .058, .335, -.545)], .0045, 4, 'QUADRO') for s in (1, -1)])
        for c, g, a0, a1 in ((T, 'corpo', .9, 3.05), (F, 'garfo', .55, 2.1)):
            A = arco(c, .362, a0, a1, 14 if q == 0 else 8); n = un(A - c); V, N, I = [], [], []; w = np.array([-.03, -.018, .018, .03]); h = np.array([-.012, 0, 0, -.012])
            for k, (p, m) in enumerate(zip(A, n)):
                for x, d in zip(w, h): V.append(p + m * d + [x, 0, 0]); N.append(m + [x * 9, 0, 0])
                if k: b = 4 * (k - 1); I += [[b + i, b + i + 4, b + i + 5] for i in range(3)] + [[b + i, b + i + 5, b + i + 1] for i in range(3)]
            V, N, I = np.array(V), un(np.array(N)), np.array(I); f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]); k = (f * N[I[:, 0]]).sum(1) < 0; I[k] = I[k][:, ::-1]; a(g, ('PINTURA2', V, N, I))
        a('corpo', torno((.045, *C[1:]), [(.09, 0), (.088, .003), (.07, .003), (.07, 0)], 20 if q == 0 else 12, 'ACO')) if q else None
        a('corpo', *[tubo([(.046, C[1] + s * .088, C[2]), (.046, T[1] + s * .036, T[2])], .0042, 4, 'CORRENTE') for s in (1, -1)], torno((.046, *T[1:]), [(.037, -.004), (.037, .004), (.01, .004)], 14, 'ACO'), bloco((0, .70, -.815), (.022, .022, .006), .005, 'LANTERNA', 24), tubo([(-.04, .30, -.20), (-.09, .12, -.30), (-.13, .015, -.33)], .006, 5, 'ACO'))
    # garfo e guidão
    a('garfo', tubo([eixo(.70), eixo(.71) + [0, 0, 0]], .024, L, 'PINTURA'), *[tubo([eixo(.70) + [s * .015, 0, 0], eixo(.655) + [s * .044, 0, 0], eixo(.45) + [s * .05, 0, .004], F + [s * .052, 0, 0]], [.0135, .0135, .011, .008], max(4, L - 2), 'PINTURA') for s in (1, -1)])
    bar = np.array([(.30, 1.055, .285), (.21, 1.06, .305), (.12, 1.035, .335), (.05, 1.0, .345), (0, 1.0, .345)]); bar = np.concatenate([bar, (bar * [-1, 1, 1])[-2::-1]]); a('guidao', tubo([eixo(.89), eixo(.975)], .014, L, 'CROMADO'), tubo([eixo(.965), (0, 1.0, .345)], .013, L, 'CROMADO'), tubo(bar, .011, L, 'CROMADO'), *[tubo([(s * .19, 1.0585, .3095), (s * .305, 1.055, .284)], .0165, L, 'BORRACHA') for s in (1, -1)])
    if q < 2: a('guidao', *[tubo([(s * .165, 1.052, .328), (s * .20, 1.035, .37), (s * .285, 1.03, .355)], [.007, .006, .005], 5, 'ALUMINIO') for s in (1, -1)], *[tubo([(s * .165, 1.045, .335), (s * .10, .98, .44), (s * .03, .80, .40)], .0028, 3, 'CABO') for s in (1, -1)], solido(lambda p: np.maximum(np.linalg.norm(p - [.13, 1.06, .328], axis=1) - .024, .004 - (p[:, 1] - 1.058)), [.10, 1.05, .295], [.16, 1.09, .36], .0055, 'CROMADO', 90), bloco((0, .945, .375), (.03, .02, .007), .006, 'FAROL', 24))
    for c, g in ((F, 'rodaF'), (T, 'rodaT')):
        a(g, toro(c, .311, .0195, (36, 20, 12)[q], (8, 5, 3)[q], 'BORRACHA'), toro(c, .287, .008, (36, 20, 12)[q], (5, 4, 3)[q], 'ACO'), torno(c - [.03, 0, 0], [(.001, 0), (.018, .001), (.013, .012), (.013, .048), (.018, .059), (.001, .06)], 8, 'ACO'))
        n = (28, 14, 6)[q]
        for k in range(n): t = 2 * np.pi * k / n; d = .22 * (1 if k % 4 < 2 else -1); s = 1 if k % 2 else -1; a(g, tubo([c + [s * .024, .016 * np.cos(t + d * 5), .016 * np.sin(t + d * 5)], c + [0, .283 * np.cos(t), .283 * np.sin(t)]], (.0013, .002, .004)[q], 3, 'ACO'))
    # pedivela
    for s in (1, -1): a('pedivela', tubo([C + [s * .055, 0, 0], C + [s * .075, s * .17, 0]], [.0125, .009], max(4, L - 3), 'ALUMINIO'), bloco(C + [s * .125, s * .17, 0], (.045, .011, .038), .006, 'PLASTICO', 44) if q < 2 else bloco(C + [s * .125, s * .17, 0], (.045, .011, .038), .006, 'PLASTICO', 14))
    if q < 2:
        a('pedivela', toro(C + [.046, 0, 0], .084, .005, 24 if q == 0 else 14, 4, 'ACO'))
        for k in range(5): t = 2 * np.pi * k / 5; a('pedivela', tubo([C + [.048, 0, 0], C + [.046, .08 * np.cos(t), .08 * np.sin(t)]], .006, 4, 'ACO'))
    return P


def cabine(q=0):
    """O carro por dentro, medido do olho do motorista (0,0,0)."""
    P = []; a = lambda g, *ps: P.extend((g, p) for p in ps)
    a('corpo', solido(lambda p: smin(caixa(p, (-.36, -.45, .74), (.80, .15, .20), .07), caixa(p, (0, -.315, .665), (.185, .055, .11), .045), .05), [-1.2, -.65, .5], [.5, -.2, 1.0], .026, 'PLASTICO', 900), quadro((0, -.312, .532), (-.135, 0, 0), (0, .038, .010), 'PAINEL'), bloco((-.36, -.42, .535), (.105, .052, .014), .008, 'BRILHO', 60), bloco((-.36, -.335, .56), (.10, .022, .012), .006, 'BRILHO', 40), bloco((.27, -.36, .56), (.055, .025, .012), .006, 'BRILHO', 40), bloco((-1.02, -.36, .56), (.055, .025, .012), .006, 'BRILHO', 40), bloco((-.36, -.66, .30), (.09, .06, .30), .03, 'PLASTICO', 80), tubo([(-.36, -.60, .30), (-.355, -.46, .27)], .008, 6, 'ACO'), solido(lambda p: np.linalg.norm(p - [-.355, -.445, .27], axis=1) - .026, [-.4, -.49, .23], [-.31, -.4, .31], .011, 'BRILHO', 80))
    for x, d in ((.40, 1), (-1.12, -1)): a('corpo', tubo([(x - .02 * d, .27, .12), (x + .03 * d, .05, .46), (x + .06 * d, -.30, .90)], [.034, .030, .034], 8, 'TECIDO'), bloco((x + .08 * d, -.37, .15), (.05, .055, .72), .03, 'PLASTICO', 80), tubo([(x - .02 * d, .275, .12), (x - .02 * d, .27, -.55)], .032, 7, 'TECIDO'))
    a('corpo', tubo([(.40, .285, .12), (-.36, .30, .15), (-1.12, .285, .12)], .036, 8, 'TECIDO'), quadro((-.36, .30, -.22), (-.76, 0, 0), (0, 0, .36), 'TECIDO'), bloco((.02, .245, .10), (.17, .012, .055), .01, 'TECIDO', 40), bloco((-.74, .245, .10), (.17, .012, .055), .01, 'TECIDO', 40))
    a('corpo', bloco((-.36, .175, .36), (.125, .034, .014), .012, 'PLASTICO', 80), quadro((-.36, .175, .345), (-.115, 0, 0), (0, .027, 0), 'ESPELHO'), tubo([(-.36, .20, .37), (-.36, .28, .30)], .008, 5, 'PLASTICO'))
    for x, d, z in ((.68, 1, .66), (-1.42, -1, .72)): a('corpo', bloco((x, -.235, z), (.095, .062, .04), .03, 'PLASTICO', 110), quadro((x, -.235, z - .0415), (-.066, 0, 0), (0, .038, 0), 'ESPELHO'))
    u, w = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(0, 1, 10), indexing='ij'); f = lambda s, t: np.stack([-.36 + s * (.73 - .03 * t), -.375 - .11 * np.maximum(t, 0) ** 1.8 - .055 * np.abs(s) ** 4 + .012 * np.exp(-((np.abs(s) - .62) / .07) ** 2), .97 + 1.0 * t - .10 * s * s * t], -1); V = f(u, w).reshape(-1, 3); N = un(np.cross((f(u, w + .01) - f(u, w - .01)).reshape(-1, 3), (f(u + .01, w) - f(u - .01, w)).reshape(-1, 3))); i, j = np.meshgrid(np.arange(14), np.arange(9), indexing='ij'); p = (i * 10 + j).ravel(); a('corpo', ('PINTURA', V, N * np.sign(N[:, 1:2]), np.concatenate([np.stack([p, p + 1, p + 11], 1), np.stack([p, p + 11, p + 10], 1)])))
    a('corpo', *[tubo([(x, -.345, .955), (x - .30, -.33, .945), (x - .60, -.30, .93)], .007, 5, 'CABO') for x in (.34, -.34)], bloco((-.36, -.37, .95), (.76, .02, .05), .015, 'PLASTICO', 40))
    for x in (-.72,): a('corpo', bloco((x, -.34, -.34), (.23, .33, .075), .06, 'BANCO', 160), bloco((x, -.70, -.05), (.24, .08, .26), .06, 'BANCO', 120), bloco((x, .10, -.36), (.12, .075, .045), .03, 'BANCO', 80))
    # volante de três raios
    al = .42; n = np.array([0, np.sin(al), -np.cos(al)]); up = np.array([0, np.cos(al), np.sin(al)]); R = np.stack([n, up, np.cross(n, up)], 1); c = np.array([0, -.375, .43]); r = [toro((0, 0, 0), .185, .0165, 40, 9, 'BORRACHA')]
    for t in (np.pi, np.pi * .5 - .12, -np.pi * .5 + .12): r.append(tubo([(-.02, .05 * np.cos(t), .05 * np.sin(t)), (-.002, .178 * np.cos(t), .178 * np.sin(t))], [.016, .011], 6, 'QUADRO'))
    r.append(solido(lambda p: caixa(p, (-.005, -.01, 0), (.022, .055, .065), .02), [-.05, -.09, -.1], [.04, .07, .1], .011, 'PLASTICO', 140)); r.append(leva(tubo([(-.02, 0, 0), (-.20, 0, 0)], .028, 8, 'PLASTICO'), np.eye(3)))
    a('volante', *[leva(x, R, c) for x in r]); return P


def giroflex(q=0): a = [('corpo', bloco((0, 1.448, -.22), (.56, .018, .10), .015, 'PLASTICO', 60)), ('corpo', bloco((0, 1.50, -.22), (.06, .038, .085), .02, 'ALUMINIO', 50))]; return a + [('corpo', bloco((s * .32, 1.50, -.22), (.235, .042, .09), .03, 'SIRENE', 90)) for s in (1, -1)]
def letreiro(q=0): return [('corpo', bloco((0, 1.505, -.2), (.17, .06, .07), .025, 'LAMPADA', 70)), ('corpo', bloco((0, 1.45, -.2), (.19, .012, .085), .01, 'PLASTICO', 40))]
def escada(q=0):
    P = [('corpo', bloco((0, 1.462, z), (.60, .014, .018), .010, 'PLASTICO', 36)) for z in (.02, -1.15)]; P += [('corpo', bloco((s * .19, 1.50, -.35), (.013, .032, 1.62), .006, 'ALUMINIO', 24, .03)) for s in (1, -1)]; P += [('corpo', tubo([(.19, 1.50, z), (-.19, 1.50, z)], .013, 6, 'ALUMINIO')) for z in np.arange(-1.85, 1.2, .30)]
    return P + [('corpo', tubo([(-.30, 1.47, z), (-.21, 1.545, z), (.21, 1.545, z + .02), (.30, 1.47, z)], .006, 4, 'LANTERNA')) for z in (.05, -1.12)]
def som(q=0):
    z = -1.86; P = [('corpo', bloco((0, .80, -1.45), (.655, .36, .40), .02, 'PLASTICO', 60, .03)), ('corpo', bloco((0, 1.17, -1.45), (.655, .012, .40), .008, 'ALUMINIO', 30, .03))]; g = np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]])
    for x in (.34, -.34): P += [('corpo', leva(torno((0, 0, 0), [(.235, 0), (.23, .018), (.205, .014), (.195, .002), (.08, -.055), (.075, -.035), (.001, -.022)], 24, m), g, (x, .76, z))) for m in ('BRILHO',)] + [('corpo', leva(toro((0, 0, 0), .225, .010, 24, 6, 'CROMADO'), g, (x, .76, z - .012)))]
    return P + [('corpo', leva(torno((0, 0, 0), [(.062, 0), (.058, .02), (.02, -.02), (.001, -.02)], 14, 'ALUMINIO'), g, (x, 1.075, z))) for x in (.48, .17, -.17, -.48)]


BICI = dict(carro=0, eixo=un(np.array([0, .9455, -.3256])).round(5).tolist(), pe=[0, .33, .49], rodaF=[0, .33, .53], rodaT=[0, .33, -.53], pedivela=[0, .30, -.09], lado=[-.87, .87, 0, 1.1], raio=1.3)
LISTA = dict(magrela=(magrela, 3, BICI, ['corpo', 'guidao', 'garfo', 'rodaF', 'rodaT', 'balanca', 'mola', 'pedivela']), **{n: (f, 1, dict(carro=1, rodas=[[0, 0, 0]] * 4, raio=3.2, lado=[-2, 2, 0, 1.5], **x), ['corpo', '', '', '', '', '', '', 'volante']) for n, f, x in (('cabine', cabine, dict(volante=[0, -.375, .43])), ('giroflex', giroflex, {}), ('letreiro', letreiro, {}), ('escada', escada, {}), ('som', som, {}))})
if __name__ == '__main__':
    guard = sys.argv[1]
    for nome in sys.argv[2:] or LISTA:
        f, nv, meta, grupos = LISTA[nome]; ns = []
        for q in range(nv):
            P = f(q); V = np.concatenate([p[1] for _, p in P]); N = np.concatenate([p[2] for _, p in P]); o = np.cumsum([0] + [len(p[1]) for _, p in P]); I = np.concatenate([p[3] + k for (_, p), k in zip(P, o)]); mt = np.concatenate([np.full(len(p[1]), M[p[0]]) for _, p in P]); g = np.concatenate([np.full(len(p[1]), grupos.index(g)) for g, p in P]); U = np.concatenate([p[4] if len(p) > 4 else np.zeros((len(p[1]), 2)) for _, p in P])
            ns.append(dict(V=V, N=un(N), I=I, M=mt, G=g, A=np.clip(oclusao(V, un(N), [(V, I)], raios=(24, 14, 10)[q], longe=.3 if nome == 'magrela' else .45, sobe=.004), .12, 1), U=U)); print(nome, q, len(V), 'v', len(I), 't')
        pickle.dump((meta, ns), open(f'{guard}/x_{nome}.pkl', 'wb'))
