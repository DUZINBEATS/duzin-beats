"""Volume percebido (LUFS, BS.1770-4), pico real (true peak) e o limitador do master.

O limitador é o único lugar do motor que pode SUBIR o volume da música inteira, e só quando o documento tem o efeito
`limiter` no master. Ele trabalha em duas etapas, as duas medidas e devolvidas em `info`:
  1. ganho estático até o alvo em LUFS (limitado por `max_gain_db` e por um orçamento de compressão: a redução média do
     limitador não passa de `MAX_MEAN_GR_DB`; acima disso o bumbo e o 808 perdem o ataque, e a caixa fica abaixo do alvo);
  2. limitador com antecipação (5 ms) e retorno exponencial: nenhuma amostra passa do teto, e um corte final garante o
     pico real (4x sobreamostrado) abaixo de `ceiling_db`.
Tudo é determinístico e roda em vetores do tamanho da música (float32/float64 1-D) ou em blocos: cabe no PC de 4 GB.
"""
from __future__ import annotations

import math

import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d

LOOKAHEAD_MS = 5.0
_BLOCK = 64  # resolução do retorno (release): 1,45 ms a 44,1 kHz
# margem para o medidor do ffmpeg/plataformas (192 kHz) e para o MP3, que cria picos entre amostras
_TP_ESTIMATE_MARGIN_DB = 0.1
_SAMPLE_MARGIN_DB = 0.2  # o ganho variável muda um pouco os picos entre amostras; o corte final fecha o resto
# Orçamento de compressão: redução de ganho MÉDIA do limitador. Medido no funk "300 no 7" (teto -2 dBTP): cada dB de ganho
# a mais só rende ~0,25 dB de volume, e chegar a -9 LUFS exigia 3,4 dB de redução média com 45% do tempo acima de 3 dB.
# 2,0 e não 2,5 (medido em 60 caixas geradas, 3 sementes): de 2,0 para 2,5 dB de redução o volume só sobe 0,14 dB em
# média (~0,25 dB no "300 no 7"), abaixo do que se percebe, e os ataques perdem mais. Com 2,5, uma caixa de drill
# (145 BPM) passou a ser lida como 116 BPM pela própria análise de andamento; limitar, em qualquer orçamento, baixa a
# confiança do andamento de 0,89 para ~0,84. Ninguém ouviu ainda: o valor é prudente, não definitivo.
MAX_MEAN_GR_DB = 2.0


def _k_filters(sr: int) -> tuple[tuple[np.ndarray, np.ndarray], tuple[np.ndarray, np.ndarray]]:
    """Pré-filtro K do BS.1770 recalculado para a taxa de amostragem (mesmas fórmulas da libebur128)."""
    f0, gain, q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    k = math.tan(math.pi * f0 / sr)
    vh = 10 ** (gain / 20)
    vb = vh ** 0.4996667741545416
    a0 = 1 + k / q + k * k
    shelf_b = np.array([(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0])
    shelf_a = np.array([1.0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0])
    f0, q = 38.13547087602444, 0.5003270373238773
    k = math.tan(math.pi * f0 / sr)
    a0 = 1 + k / q + k * k
    hp_b = np.array([1.0, -2.0, 1.0])
    hp_a = np.array([1.0, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0])
    return (shelf_b, shelf_a), (hp_b, hp_a)


def _k_weighted(x: np.ndarray, sr: int) -> np.ndarray:
    (b1, a1), (b2, a2) = _k_filters(sr)
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=0), axis=0)


def integrated_lufs(x: np.ndarray, sr: int) -> float:
    """Loudness integrado BS.1770-4: ponderação K, blocos de 400 ms com passo de 100 ms, portas de -70 LUFS e -10 LU."""
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = x[:, None]
    blk, hop = int(round(0.4 * sr)), int(round(0.1 * sr))
    if len(x) < blk:
        return -70.0
    y = _k_weighted(x, sr)
    power = (y**2).sum(axis=1)  # soma dos canais (pesos 1,0 para esquerdo e direito)
    del y
    c = np.concatenate([[0.0], np.cumsum(power)])
    starts = np.arange(0, len(power) - blk + 1, hop)
    z = (c[starts + blk] - c[starts]) / blk
    lk = -0.691 + 10 * np.log10(z + 1e-12)
    g = z[lk > -70]
    if not len(g):
        return -70.0
    rel = -0.691 + 10 * math.log10(float(np.mean(g))) - 10
    g = z[(lk > -70) & (lk > rel)]
    return round(float(-0.691 + 10 * math.log10(float(np.mean(g)))), 2)


def _true_peak_env(x: np.ndarray, oversample: int = 4, block: int = 1 << 17) -> np.ndarray:
    """Para cada amostra, o maior valor absoluto entre ela e os pontos sobreamostrados até a próxima (todos os canais).
    Em blocos com margem: as bordas artificiais de cada bloco não entram na medida."""
    n = len(x)
    env = np.abs(x[:, 0]).astype(np.float64)
    for c in range(1, x.shape[1]):
        np.maximum(env, np.abs(x[:, c]), out=env)
    pad = 64
    for a in range(0, n, block):
        lo, hi = max(0, a - pad), min(n, a + block + pad)
        m = min(block, n - a)
        for c in range(x.shape[1]):  # canal a canal, em 1-D: reduções contíguas (bem mais rápidas que max(axis=1))
            up = np.abs(signal.resample_poly(x[lo:hi, c], oversample, 1))[(a - lo) * oversample:(a - lo + m) * oversample]
            seg = up[0::oversample]
            for k in range(1, oversample):
                seg = np.maximum(seg, up[k::oversample])
            np.maximum(env[a:a + m], seg, out=env[a:a + m])
    return env


def true_peak_db(x: np.ndarray, oversample: int = 8) -> float:
    """Pico real em dBTP (sobreamostragem 8x, perto dos 192 kHz do medidor do ffmpeg), em blocos: memória constante."""
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = x[:, None]
    if not len(x):
        return -120.0
    return round(20 * math.log10(float(_true_peak_env(x, oversample).max()) + 1e-12), 2)


def limit(x: np.ndarray, sr: int, ceiling_db: float, release_ms: float, env: np.ndarray | None = None) -> tuple[np.ndarray, dict]:
    """Limitador estéreo vinculado com antecipação sobre o pico real estimado. Devolve (áudio, estatísticas da redução)."""
    n = len(x)
    if n == 0:
        return x, {"gain_reduction_max_db": 0.0, "gain_reduction_mean_db": 0.0, "time_over_3db": 0.0}
    ceil = 10 ** (ceiling_db / 20)
    level = _true_peak_env(x) if env is None else env  # o limitador olha o pico real, não só as amostras
    need = np.minimum(1.0, ceil / np.maximum(level, 1e-12)).astype(np.float64)  # ganho que cada amostra exige
    del level
    look = max(1, int(round(LOOKAHEAD_MS / 1000 * sr)))
    ahead = minimum_filter1d(need, size=look, origin=-(look // 2), mode="nearest")  # mínimo das próximas `look` amostras
    nb = (n + _BLOCK - 1) // _BLOCK
    blk_min = np.pad(ahead, (0, nb * _BLOCK - n), constant_values=1.0).reshape(nb, _BLOCK).min(axis=1)
    coef = math.exp(-_BLOCK / (sr * max(release_ms, 1.0) / 1000))
    env = np.empty(nb)
    g = 1.0
    for i in range(nb):  # retorno exponencial para 1; nunca acima do que o bloco exige
        g = min(float(blk_min[i]), 1.0 - (1.0 - g) * coef)
        env[i] = g
    step = np.repeat(env, _BLOCK)[:n]
    del ahead, blk_min, env
    # média móvel para trás de `look` amostras: suaviza os degraus e, como o mínimo olhava `look` à frente,
    # o ganho no instante de cada pico continua <= ao que o pico exige (nenhuma amostra passa do teto)
    c = np.concatenate([np.full(look, step[0]).cumsum(), step[0] * look + np.cumsum(step)])
    gain = (c[look:] - c[:-look]) / look
    del step, c
    gain = np.minimum(gain, 1.0)
    out = x * gain[:, None]
    over = float(np.abs(out).max())
    if over > ceil:  # segurança numérica (arredondamento); não deve acontecer
        out *= ceil / over
    gr_db = -20 * np.log10(np.maximum(gain, 1e-9))
    stats = {"gain_reduction_max_db": round(float(gr_db.max()), 2), "gain_reduction_mean_db": round(float(gr_db.mean()), 2),
             "time_over_3db": round(float((gr_db > 3.0).mean()), 3)}
    return out, stats


def finalize_master(mix: np.ndarray, sr: int, params: dict) -> tuple[np.ndarray, dict]:
    """Leva a música ao alvo de LUFS com o limitador e garante o pico real abaixo do teto. Devolve (áudio, medições)."""
    target, ceiling = float(params["target_lufs"]), float(params["ceiling_db"])
    max_gain, release = float(params["max_gain_db"]), float(params["release_ms"])
    x = np.asarray(mix, dtype=np.float64)
    lufs_in = integrated_lufs(x, sr)
    info: dict = {"target_lufs": target, "lufs_in": lufs_in}
    if lufs_in <= -69.0:  # silêncio: nada para levantar
        info.update({"gain_db": 0.0, "lufs": lufs_in, "true_peak_db": true_peak_db(x), "gain_reduction_max_db": 0.0,
                     "gain_reduction_mean_db": 0.0, "time_over_3db": 0.0, "reached_target": False, "limited_by": "silence"})
        return x, info
    gain_db = min(max_gain, target - lufs_in)
    sample_ceiling = ceiling - _SAMPLE_MARGIN_DB
    env = _true_peak_env(x)

    def run(g_db: float) -> tuple[np.ndarray, dict]:
        g = 10 ** (g_db / 20)
        return limit(x * g, sr, sample_ceiling, release, env * g)

    out, gr = run(gain_db)
    lufs_out = integrated_lufs(out, sr)
    limited_by = None
    prev: tuple[float, float, float] | None = None  # (ganho, LUFS, redução média) da tentativa anterior
    for _ in range(4):  # o limitador come parte do volume: compensa (secante) e limita de novo a partir do original
        deficit = target - lufs_out
        if abs(deficit) < 0.25:
            break
        if deficit > 0 and gain_db >= max_gain:
            limited_by = "max_gain"
            break
        if deficit > 0 and gr["gain_reduction_mean_db"] >= MAX_MEAN_GR_DB:
            limited_by = "compression_budget"
            break
        slope = 1.5  # dB de ganho por dB de LUFS; depois da 1ª tentativa vem da medição
        if prev is not None and abs(lufs_out - prev[1]) > 1e-3:
            slope = float(np.clip((gain_db - prev[0]) / (lufs_out - prev[1]), 1.0, 6.0))
        new_gain = float(min(max_gain, gain_db + deficit * slope))
        cand, cgr = run(new_gain)
        if deficit > 0 and cgr["gain_reduction_mean_db"] > MAX_MEAN_GR_DB:
            # passou do orçamento: volta ao ganho que dá o orçamento (a redução média cresce quase linear com o ganho)
            g0, r0 = gain_db, gr["gain_reduction_mean_db"]
            frac = (MAX_MEAN_GR_DB - r0) / max(cgr["gain_reduction_mean_db"] - r0, 1e-6)
            new_gain = g0 + float(np.clip(frac, 0.0, 1.0)) * (new_gain - g0)
            cand, cgr = run(new_gain)
            limited_by = "compression_budget"
        prev = (gain_db, lufs_out, gr["gain_reduction_mean_db"])
        gain_db, out, gr = new_gain, cand, cgr
        lufs_out = integrated_lufs(out, sr)
        if limited_by:
            break
    tp = true_peak_db(out)
    safe = ceiling - _TP_ESTIMATE_MARGIN_DB
    if tp > safe:  # entre-amostras: corte estático final para respeitar o teto de pico real
        trim = safe - tp
        out *= 10 ** (trim / 20)
        # ganho estático é linear: LUFS e pico real descem exatamente `trim` dB (não precisa medir de novo)
        lufs_out, tp = round(lufs_out + trim, 2), round(tp + trim, 2)
    reached = abs(target - lufs_out) <= 0.5
    info.update({"gain_db": round(gain_db, 2), "lufs": lufs_out, "true_peak_db": tp, **gr,
                 "reached_target": reached, "limited_by": None if reached else (limited_by or ("max_gain" if gain_db >= max_gain else None))})
    return out, info
