"""Motor de Type Beat por referência: transforma o perfil musical em QUATRO Beat Boxes completas e editáveis.

O perfil (análise da música inteira) decide andamento, tonalidade, compassos, grade de bateria compasso a compasso,
groove (microtempo e acentos), linha de baixo, acordes, ritmo de acompanhamento, registro e contorno da melodia,
instrumentos (por semelhança de timbre com a biblioteca), equilíbrio da mixagem e o arranjo (quem toca em cada
compasso, seções, pausas). O estilo escolhido (funk, trap, drill, pagode, sertanejo) é a "lente": define o
vocabulário de papéis e instrumentos do gênero; não substitui a referência por um padrão fixo.

Modos:
  inspirado (padrão) -> ritmo, groove, harmonia, instrumentação e arranjo da referência; melodia NOVA (mesmo ritmo e
                        contorno estatístico, alturas diferentes, com teto de semelhança medido); baixo segue a
                        harmonia e o ritmo da referência com notas próprias.
  fiel               -> só com declaração de direitos do usuário: notas transcritas de melodia e baixo (ainda
                        ressintetizadas com a biblioteca; nenhuma gravação/sample da referência é usada).

Caixas: 1 "Fiel à referência" · 2 "Timbres e instrumentação" · 3 "Bateria e baixo" · 4 "Arranjo e produção".
"""
from __future__ import annotations

import copy
import zlib
from collections import Counter

import numpy as np

from app.music import theory
from app.music.document import ROLE_GROUP, DocumentError, new_id, notes_hash, validate_document
from app.music.fx_specs import master_chain
from app.music.instruments import BUILTIN, KITS
from app.music.refengine import timbre

GENERATOR_VERSION = "ref-1.1"  # 1.1: master com limitador; sem camada de acordes quando a referência não tem harmonia medida
MAX_BARS = 160
# A caixa reconstruída tem no máximo ~4 min (a ANÁLISE continua cobrindo a música inteira). Type beat raramente
# passa disso, e renderizar 7 min de áudio com efeitos pede ~1,4 GB de RAM — demais para o PC de 4 GB.
MAX_BOX_SECONDS = 240.0


def box_bars(analysis: dict, bpm: float | None = None) -> int:
    """Compassos da caixa: a música inteira, limitada a MAX_BARS e a MAX_BOX_SECONDS (fechando em frase de 4)."""
    bars = int(min(MAX_BARS, max(4, (analysis.get("grid") or {}).get("bars") or 8)))
    tempo = float(bpm or (analysis.get("tempo") or {}).get("bpm") or 120.0)
    cap = max(8, int(MAX_BOX_SECONDS * tempo / 240.0) // 4 * 4)
    return min(bars, cap)
MODES = ("inspirado", "fiel")
PROFILE_ORDER = ("reference", "commercial", "creative", "experimental")
BOX_LABELS = {"reference": "Fiel à referência", "commercial": "Timbres e instrumentação", "creative": "Bateria e baixo", "experimental": "Arranjo e produção"}
MELODY_PITCH_CEILING = 0.30  # no modo inspirado: no máximo 30% das notas da melodia com a mesma altura da referência
MELODY_RUN_CEILING = 4  # e nunca mais de 4 intervalos seguidos idênticos aos da referência

# lente de cada estilo: papel analisado -> papel(is) do gênero
LENS = {
    "trap": {"kick": "kick", "snare": "snare", "hat": "hat", "open_hat": "open_hat", "perc": "perc", "bass": "bass", "harmony": "harmony", "melody": "melody"},
    "drill": {"kick": "kick", "snare": "snare", "hat": "hat", "open_hat": "open_hat", "perc": "perc", "bass": "bass", "harmony": "harmony", "melody": "melody"},
    "funk": {"kick": "kick", "snare": "clap", "hat": "hat", "open_hat": "open_hat", "perc": "tambor", "bass": "bass", "harmony": "harmony", "melody": "melody"},
    "pagode": {"kick": "surdo", "snare": "tanta", "hat": "pandeiro", "open_hat": "pandeiro", "perc": "recoreco", "bass": "bass", "harmony": "violao", "melody": "melody"},
    "sertanejo": {"kick": "kick", "snare": "snare", "hat": "hat", "open_hat": "hat", "perc": "perc", "bass": "bass", "harmony": "violao", "melody": "guitarra"},
}
# segunda camada harmônica típica do gênero (só entra se a referência tiver harmonia densa)
SECOND_HARMONY = {"pagode": "cavaquinho", "sertanejo": "teclado", "trap": None, "drill": None, "funk": None}
# Segunda camada harmônica fala a língua do gênero (centrador do cavaquinho) sobre os acordes e a forma da referência,
# em vez de dobrar o ritmo da primeira camada.
GENRE_COMP = {"cavaquinho": ["x.xxo.xxx.xxo.xx", "X.xxo.xxX.xxo.xx"]}
TARGET_CANDIDATES = {
    "kick": ["kick.punch", "kick.deep", "kick.tight", "kick.pop"], "snare": ["snare.crisp", "snare.tight", "snare.pop", "clap.classic"],
    "clap": ["clap.classic", "snare.crisp"], "hat": ["hat.closed"], "open_hat": ["hat.open"],
    "perc": ["perc.rim", "perc.cowbell", "perc.agogo"], "tambor": ["tamborzao.atabaque", "tanta.classic"],
    "surdo": ["surdo.classic"], "tanta": ["tanta.classic"], "pandeiro": ["pandeiro.classic"], "recoreco": ["recoreco.scrape"],
    "bass": ["bass.808", "bass.808_dist", "bass.electric", "bass.synth"],
    "harmony": ["pad.warm", "pad.dark", "piano.keys", "guitar.clean", "guitar.nylon", "accordion.reed"],
    "violao": ["guitar.nylon", "guitar.steel"], "cavaquinho": ["guitar.steel"], "teclado": ["piano.keys", "pad.warm"],
    "melody": ["lead.pluck", "lead.bell", "lead.saw", "lead.square", "piano.keys", "guitar.clean", "accordion.reed"],
    "guitarra": ["guitar.clean", "guitar.steel", "lead.saw"], "sanfona": ["accordion.reed"],
}
ROLE_NAMES = {"kick": "Bumbo", "snare": "Caixa", "clap": "Palma", "hat": "Chimbal", "open_hat": "Chimbal aberto", "perc": "Percussão", "tambor": "Tamborzão",
              "surdo": "Surdo", "tanta": "Tantã", "pandeiro": "Pandeiro", "recoreco": "Reco-reco", "bass": "Baixo", "harmony": "Harmonia", "violao": "Violão",
              "cavaquinho": "Cavaquinho", "teclado": "Teclado", "melody": "Melodia", "guitarra": "Guitarra", "sanfona": "Sanfona"}
DRUM_PITCH = {"kick": 36, "snare": 38, "clap": 39, "hat": 42, "open_hat": 46}


class ReconstructionError(ValueError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


# ============================================================================== utilidades
def _rng(seed: int, *salt: object) -> np.random.Generator:
    return np.random.default_rng([seed & 0xFFFFFFFF] + [zlib.crc32(str(s).encode()) for s in salt])


def _ref_pitch(ref: str, role: str) -> int:
    if role in DRUM_PITCH:
        return DRUM_PITCH[role]
    spec = BUILTIN.get(ref)
    return spec.default_pitch if spec else 60


def suggest_style(analysis: dict) -> list[dict]:
    """Ranking dos cinco estilos para a referência (andamento, balanço, timbres, padrão de bateria)."""
    bpm = float(analysis.get("tempo", {}).get("bpm") or 120)
    feel = analysis.get("rhythm", {}).get("feel")
    swing = analysis.get("rhythm", {}).get("swing") or 0.0
    summ = analysis.get("drums", {}).get("summary", {})
    hats = summ.get("hat", {}).get("hits_per_bar", 0) + summ.get("open_hat", {}).get("hits_per_bar", 0)
    rolls = summ.get("hat", {}).get("bars_with_rolls", 0)
    bass = analysis.get("bass", {}).get("summary", {})
    long_bass = analysis.get("instruments", {}).get("bass", {}).get("descriptor", {}).get("long_notes", 0.0)
    low_share = analysis.get("spectrum", {}).get("low_share", 0.2)
    sync = analysis.get("rhythm", {}).get("syncopation") or 0.0
    mode = analysis.get("key", {}).get("mode")

    def in_range(lo: float, hi: float) -> float:
        best = 0.0
        for mult in (1.0, 2.0, 0.5):
            b = bpm * mult
            if lo <= b <= hi:
                best = max(best, 1.0 if mult == 1.0 else 0.7)
        return best

    # Onde cai a caixa/palma: no tempo 3 (meio-tempo, passo 8 de 16) é a assinatura do trap/drill; no funk ela cai nos
    # tempos 2 e 4 ou sincopada. Só dá para ler com a grade na oitava rápida (110-170 BPM). Medido: trap/drill sintéticos
    # 0,89-0,94; funks reais 0,08 / 0,17 / 0,34; funks sintéticos 0,03-0,11. Sem isso, funk a 128-135 BPM virava trap.
    sn = summ.get("snare", {}).get("grid16") or [0.0] * 16
    back = sn[4] + sn[8] + sn[12]
    half = sn[8] / back if (110 <= bpm <= 170 and back >= 0.2) else None
    ht = 0.0 if half is None else float(np.clip((half - 0.2) / 0.5, 0.0, 1.0))
    funk_tempo = max(in_range(122, 140), in_range(145, 155))  # funk 130 e funk 150
    kick_per_bar = summ.get("kick", {}).get("hits_per_bar", 0)
    scores = {
        "trap": 1.2 * in_range(128, 165) + 1.0 * ht + 0.3 * (rolls > 0) + 0.5 * long_bass + 0.4 * low_share + 0.3 * (mode == "minor"),
        "drill": 1.1 * in_range(136, 148) + 0.8 * ht + 0.6 * (feel == "tercinas") + 0.4 * long_bass + 0.3 * (mode == "minor") + 0.3 * sync,
        "funk": 1.2 * funk_tempo + (1.0 - ht if half is not None and funk_tempo > 0 else 0.0) + float(np.clip((sync - 0.3) / 0.3, 0.0, 1.0))
        + 0.3 * (kick_per_bar >= 4) + 0.3 * (summ.get("perc", {}).get("hits_per_bar", 0) > 3) + 0.2 * low_share,
        "pagode": 1.2 * in_range(88, 108) + 0.7 * (swing > 0.06) + 0.4 * (hats > 10) + 0.3 * (mode == "major"),
        "sertanejo": 1.2 * in_range(90, 128) + 0.5 * (mode == "major") + 0.4 * (0.1 < (bass.get("step_share") or 0) < 0.7) + 0.2 * (swing < 0.06),
    }
    total = sum(scores.values()) + 1e-9
    return [{"style": k, "score": round(v / total, 3)} for k, v in sorted(scores.items(), key=lambda kv: kv[1], reverse=True)]


# ============================================================================== consolidação de padrões
def _sections(analysis: dict, bars: int) -> list[dict]:
    secs = [s for s in analysis.get("arrangement", {}).get("sections", []) if s["start_bar"] < bars]
    if not secs:
        return [{"start_bar": 0, "bars": bars, "name": "Corpo", "label": "A"}]
    out = []
    for s in secs:
        out.append({**s, "bars": min(s["bars"], bars - s["start_bar"])})
    return out


def _jaccard(a: set, b: set) -> float:
    if not a and not b:
        return 1.0
    return len(a & b) / max(1, len(a | b))


def consolidate_drums(bars: list[dict], sections: list[dict], threshold: float) -> list[dict]:
    """Limpa a transcrição: dentro de cada seção, compassos QUASE iguais ao padrão principal viram o padrão;
    compassos bem diferentes (viradas, variações reais) ficam como foram tocados."""
    out = [copy.deepcopy(b) for b in bars]
    for sec in sections:
        idx = [i for i in range(sec["start_bar"], sec["start_bar"] + sec["bars"]) if i < len(bars) and bars[i]]
        if len(idx) < 3:
            continue
        for cycle in (2, 1):
            groups: dict[int, list[int]] = {}
            for i in idx:
                groups.setdefault((i - sec["start_bar"]) % cycle, []).append(i)
            if all(len(g) >= 2 for g in groups.values()):
                break
        for slot_bars in groups.values():
            roles = {r for i in slot_bars for r in bars[i]}
            for role in roles:
                count: Counter = Counter()
                info: dict[float, list] = {}
                for i in slot_bars:
                    for e in bars[i].get(role, []):
                        k = round(e[0], 3)
                        count[k] += 1
                        info.setdefault(k, []).append(e)
                modal = {k for k, c in count.items() if c >= max(2, 0.5 * len(slot_bars))}
                if not modal:
                    continue
                template = [[k, int(np.median([e[1] for e in info[k]])), float(np.median([e[2] for e in info[k]]))] + ([float(np.median([e[3] for e in info[k]]))] if len(info[k][0]) > 3 else [])
                            for k in sorted(modal)]
                for i in slot_bars:
                    have = {round(e[0], 3) for e in bars[i].get(role, [])}
                    if have and _jaccard(have, modal) >= threshold:
                        out[i][role] = copy.deepcopy(template)
    return out


# ============================================================================== harmonia
def tonic_chord(key: dict) -> dict:
    return {"root": theory.tonic_to_pc(key["tonic"]), "quality": "min" if theory.MODE_FAMILY.get(key["mode"], key["mode"]) == "minor" else "maj"}


def harmony_reliable(analysis: dict) -> bool:
    """False quando a análise mediu que a referência não tem instrumento harmônico (perfis antigos: sem o campo, vale)."""
    return (analysis.get("harmony") or {}).get("reliable") is not False


def bar_chords(analysis: dict, bars: int, key: dict) -> list[dict]:
    raw = analysis["transcription"].get("bar_chords", [])[:bars]
    out: list[dict] = []
    fallback = tonic_chord(key)
    prev = None
    for i in range(bars):
        c = raw[i] if i < len(raw) else None
        c = c or prev or fallback
        out.append({"root": int(c["root"]) % 12, "quality": c["quality"] if c["quality"] in theory.CHORDS else "maj"})
        prev = c
    return out


def progression_meta(chords: list[dict]) -> list[dict] | None:
    out: list[dict] = []
    for i, c in enumerate(chords):
        if out and out[-1]["root"] % 12 == c["root"] and out[-1]["quality"] == c["quality"]:
            out[-1]["bars"] += 1
        else:
            out.append({"bar": i, "bars": 1, "root": 36 + c["root"], "quality": c["quality"]})
    return out if len(out) <= 64 else None


def voice_chord(chord: dict, low: int, high: int, prev: list[int] | None, size: int = 4) -> list[int]:
    pcs = [(chord["root"] + iv) % 12 for iv in theory.CHORDS[chord["quality"]]][:size]
    best, best_cost = None, 1e9
    for base in range(low, high - 6):
        notes = []
        for pc in pcs:
            p = base + ((pc - base) % 12)
            notes.append(p)
        notes = sorted(notes)
        if notes[-1] > high:
            continue
        cost = abs(np.mean(notes) - (low + high) / 2) * 0.3
        if prev:
            cost += sum(min(abs(n - q) for q in prev) for n in notes)
        if cost < best_cost:
            best, best_cost = notes, cost
    return best or sorted(low + ((pc - low) % 12) for pc in pcs)


# ============================================================================== construção
class Builder:
    def __init__(self, analysis: dict, style: str, profile: str, seed: int, mode: str, bars: int, bpm: float, key: dict, chords: list[dict],
                 instruments: dict[str, str], variant: dict) -> None:
        self.a = analysis
        self.style = style
        self.profile = profile
        self.seed = seed
        self.mode = mode
        self.bars = bars
        self.bpm = bpm
        self.key = key
        self.chords = chords  # por compasso; sem harmonia confiável é a leitura do baixo e só o baixo usa
        # acordes que a melodia e as camadas harmônicas seguem: sem harmonia medida, a tônica do tom (nada inventado)
        self.harm_chords = chords if harmony_reliable(analysis) else [tonic_chord(key)] * bars
        self.instruments = instruments
        self.v = variant
        self.t = analysis["transcription"]
        self.beats = bars * 4.0
        self.sections = _sections(analysis, bars)
        groove = analysis.get("drums", {}).get("groove", {})
        ms_per_beat = 60000.0 / max(1.0, float(analysis.get("tempo", {}).get("bpm") or bpm))
        self.slot_offset = [o / ms_per_beat for o in groove.get("offset_ms_16", [0.0] * 16)]
        self.similarity: dict = {}
        h = [n[2] for n in self.t.get("harmony_notes", [])]
        # harmonia sustentada (pad/teclado longo): um acorde por troca de harmonia, não reataques
        self._sustained = bool(h) and (float(np.median(h)) >= 1.5 or len(h) / max(1, bars) < 3)

    def note(self, s: float, d: float, p: int, v: int, sl: bool = False) -> dict | None:
        if s < 0:
            s = 0.0
        if s >= self.beats - 1e-4:
            return None
        n = {"s": round(float(s), 4), "d": round(float(max(0.02, min(d, self.beats - s))), 4), "p": int(np.clip(p, 0, 127)), "v": int(np.clip(v, 1, 127))}
        if sl:
            n["sl"] = True
        return n

    def groove(self, pos_in_bar: float, dev: float | None, amount: float) -> float:
        if dev is not None and self.v.get("per_hit_groove", False):
            return dev * amount
        slot = int(round(pos_in_bar * 4)) % 16
        on16 = abs(pos_in_bar * 4 - round(pos_in_bar * 4)) < 0.05
        return self.slot_offset[slot] * amount if on16 else 0.0

    # ---------------------------------------------------------------- bateria
    def drums(self) -> dict[str, list[dict]]:
        lens = LENS[self.style]
        src = consolidate_drums(self.t.get("drums", [])[: self.bars], self.sections, self.v["consolidate"])
        if self.v.get("drum_variation"):
            src = self._vary_drums(src)
        out: dict[str, list[dict]] = {}
        for b, bar in enumerate(src):
            for role, hits in bar.items():
                target = lens.get(role)
                if target is None:
                    continue
                if role == "perc" and self.style == "funk" and hits and len(hits[0]) > 3:
                    pass
                for e in hits:
                    pos, vel, dev = e[0], e[1], e[2]
                    tr = target
                    if role == "perc" and self.style == "funk":
                        tr = "tambor" if (len(e) > 3 and e[3] < 0.35) else "perc"
                    if self.style == "pagode" and role == "open_hat":
                        vel = min(127, vel + 10)
                    if self.style == "pagode" and role == "hat":
                        vel = int(vel * 0.85)
                    pitch = _ref_pitch(self.instruments.get(tr, ""), tr)
                    n = self.note(b * 4 + pos + self.groove(pos, dev, self.v["groove_amount"]), 0.25, pitch, vel)
                    if n:
                        out.setdefault(tr, []).append(n)
                    # trap/funk: palma dobrando a caixa nos tempos fortes da caixa (camada típica)
                    if self.style in ("trap", "funk") and role == "snare" and self.v.get("clap_layer") and vel >= 80 and abs(pos % 1.0) < 0.05:
                        tgt = "clap" if self.style == "trap" else "snare"
                        n2 = self.note(b * 4 + pos + 0.004, 0.25, _ref_pitch(self.instruments.get(tgt, ""), tgt), int(vel * 0.9))
                        if n2:
                            out.setdefault(tgt, []).append(n2)
        return {r: self._dedupe(ns) for r, ns in out.items()}

    def _dedupe(self, notes: list[dict]) -> list[dict]:
        notes.sort(key=lambda n: (n["s"], n["p"]))
        out: list[dict] = []
        for n in notes:
            if out and abs(out[-1]["s"] - n["s"]) < 0.03 and out[-1]["p"] == n["p"]:
                out[-1]["v"] = max(out[-1]["v"], n["v"])
                continue
            out.append(n)
        return out

    def _vary_drums(self, src: list[dict]) -> list[dict]:
        """Caixa 3: pequenas mudanças de bateria (rolos de chimbal, notas fantasma, bumbo deslocado) a cada frase."""
        rng = _rng(self.seed, "drumvar")
        out = copy.deepcopy(src)
        for b in range(len(out)):
            bar = out[b]
            if not bar:
                continue
            phrase_end = (b % 4) == 3
            if phrase_end and bar.get("hat") and self.style in ("trap", "drill", "funk") and rng.random() < 0.7:
                start = float(rng.choice([2.5, 3.0]))
                step = 1 / 8 if self.style != "drill" else 1 / 6
                roll = [[round(start + k * step, 4), int(70 + 30 * k * step), 0.0] for k in range(int((4 - start) / step))]
                bar["hat"] = [e for e in bar["hat"] if e[0] < start] + roll
            if bar.get("snare") and rng.random() < 0.35:
                ghost = float(rng.choice([1.75, 2.75, 3.75]))
                if all(abs(e[0] - ghost) > 0.1 for e in bar["snare"]):
                    bar["snare"] = sorted(bar["snare"] + [[ghost, 52, 0.0]])
            if (b % 8) == 7 and bar.get("kick") and rng.random() < 0.6:
                k = int(rng.integers(len(bar["kick"])))
                e = bar["kick"][k]
                if e[0] > 0.1:
                    bar["kick"][k] = [round(min(3.75, e[0] + 0.25), 4)] + e[1:]
        return out

    # ---------------------------------------------------------------- baixo
    def bass(self) -> list[dict]:
        notes = [n for n in self.t.get("bass", []) if n[0] < self.bars]
        if not notes:
            return []
        ref_pitches = []
        out: list[dict] = []
        rng = _rng(self.seed, "bass", self.v["name"])
        style_808 = self.style in ("trap", "drill")
        lo, hi = (24, 48) if style_808 else (28, 52)
        prev_p = None
        for n in notes:
            bar, pos, dur, pitch, vel, dev = n
            ref_pitches.append(pitch)
            chord = self.chords[bar]
            p = pitch
            if self.mode == "inspirado":
                rel = (pitch - chord["root"]) % 12
                tones = [(chord["root"] + iv) % 12 for iv in theory.CHORDS[chord["quality"]]]
                if rel not in (0, 7) and rng.random() < 0.55:
                    # nota de passagem/tensão da referência vira outra nota do acorde ou da escala
                    cands = [pc for pc in tones if pc != pitch % 12] or tones
                    pc = int(rng.choice(cands))
                    p = pitch - (pitch % 12) + pc
                    if abs(p - pitch) > 6:
                        p += -12 if p > pitch else 12
            if self.v.get("bass_variation") and dur >= 1.0 and rng.random() < 0.25:
                p += 12 if p + 12 <= hi else 0
            while p < lo:
                p += 12
            while p > hi:
                p -= 12
            slide = style_808 and prev_p is not None and prev_p != p and dur >= 0.75 and rng.random() < 0.35
            x = self.note(bar * 4 + pos + self.groove(pos, dev, self.v["groove_amount"] * 0.6), dur, p, vel, slide)
            if x:
                out.append(x)
            prev_p = p
        if self.v.get("bass_variation"):
            out = self._bass_passing(out, rng)
        gen = [n["p"] for n in out]
        k = min(len(gen), len(ref_pitches))
        self.similarity["bass_pitch_match"] = round(float(np.mean([gen[i] % 12 == ref_pitches[i] % 12 for i in range(k)])) if k else 0.0, 3)
        return out

    def _bass_passing(self, notes: list[dict], rng: np.random.Generator) -> list[dict]:
        extra = []
        for a, b in zip(notes, notes[1:]):
            gap = b["s"] - (a["s"] + a["d"])
            if a["d"] >= 1.5 and abs(b["p"] - a["p"]) >= 3 and rng.random() < 0.3:
                s = b["s"] - 0.25
                a["d"] = round(max(0.25, s - a["s"]), 4)
                step = 1 if b["p"] > a["p"] else -1
                extra.append({"s": round(s, 4), "d": 0.25, "p": b["p"] - step * (1 if b["p"] - a["p"] in (1, -1) else 2), "v": max(40, a["v"] - 12)})
            elif gap > 1.0 and rng.random() < 0.15:
                extra.append({"s": round(a["s"] + a["d"] + 0.5, 4), "d": 0.25, "p": a["p"] + 12 if a["p"] + 12 <= 52 else a["p"], "v": max(40, a["v"] - 15)})
        return sorted(notes + [n for n in extra if n["s"] < self.beats], key=lambda n: n["s"])

    # ---------------------------------------------------------------- harmonia
    def harmony(self, role: str, register: tuple[int, int], density_from_ref: bool = True) -> list[dict]:
        ref = [n for n in self.t.get("harmony_notes", []) if n[0] < self.bars]
        active = self._active("other")
        by_bar: dict[int, list] = {}
        for n in ref:
            by_bar.setdefault(n[0], []).append(n)
        rng = _rng(self.seed, "harm", role, self.v["name"])
        out: list[dict] = []
        prev = None
        size = 3 if role in ("cavaquinho", "violao") else 4
        for bar in range(self.bars):
            if not active[bar]:
                continue
            chord = self.harm_chords[bar]
            voicing = voice_chord(chord, register[0], register[1], prev, size)
            if self.v.get("voicing_up"):
                voicing = [p + 12 if p + 12 <= 96 else p for p in voicing]
            prev = voicing
            pat_list = GENRE_COMP.get(role)
            if pat_list and not density_from_ref:
                pat = pat_list[(bar // 2) % len(pat_list)]
                for step, ch in enumerate(pat):
                    if ch == ".":
                        continue
                    s = step * 0.25
                    down = (step // 2) % 2 == 0 or ch == "X"
                    vel = int(np.clip(84 + (10 if ch == "X" else -30 if ch == "o" else rng.integers(-5, 6)) - (0 if down else 8), 30, 110))
                    for j, p in enumerate(voicing if down else list(reversed(voicing))):
                        x = self.note(bar * 4 + s + self.groove(s, None, self.v["groove_amount"] * 0.5) + j * 0.010, 0.12 if ch == "o" else 0.3, p, vel)
                        if x:
                            out.append(x)
                continue
            hits = []
            if density_from_ref and not self._sustained:
                # ataque de acorde = 2+ notas começando juntas (nota isolada é melodia interna/fragmento)
                cnt: Counter = Counter(round(n[1] * 4) / 4 for n in by_bar.get(bar, []))
                durs: dict[float, float] = {}
                for n in by_bar.get(bar, []):
                    k = round(n[1] * 4) / 4
                    durs[k] = max(durs.get(k, 0.0), n[2])
                hits = sorted((k, durs[k]) for k, c in cnt.items() if c >= 2)
            elif self._sustained and (bar == 0 or self.harm_chords[bar] != self.harm_chords[bar - 1] or not active[bar - 1]):
                hits = [(0.0, 4.0)]
            elif self._sustained:
                continue
            if not hits:
                # sem notas transcritas no compasso (pad sustentado ou harmonia fraca): acorde por compasso/meio compasso
                hits = [(0.0, 4.0)] if role in ("harmony", "teclado") else [(0.0, 1.5), (1.5, 1.0), (2.5, 1.5)]
            merged = []
            for s, d in hits:
                if merged and abs(merged[-1][0] - s) < 0.1:
                    continue
                merged.append((s, d))
            for k, (s, d) in enumerate(merged):
                nxt = merged[k + 1][0] if k + 1 < len(merged) else 4.0
                dur = min(max(0.25, d), max(0.25, nxt - s)) if role not in ("harmony", "teclado") else max(0.5, nxt - s)
                if self._sustained and role in ("harmony", "teclado"):
                    span = 1
                    while bar + span < self.bars and self.harm_chords[bar + span] == chord and active[bar + span] and span < 4:
                        span += 1
                    dur = 4.0 * span - 0.05
                strum = 0.012 if role in ("violao", "cavaquinho", "guitarra") else 0.0
                vel = int(np.clip(70 + (12 if abs(s) < 0.05 else 0) + rng.normal(0, 4), 40, 110))
                for j, p in enumerate(voicing):
                    x = self.note(bar * 4 + s + self.groove(s, None, self.v["groove_amount"] * 0.5) + j * strum, dur, p, vel - j * 2)
                    if x:
                        out.append(x)
        return out

    def _active(self, stem: str) -> list[bool]:
        act = self.a.get("arrangement", {}).get("active", {}).get(stem)
        if not act:
            return [True] * self.bars
        out = [bool(act[i]) if i < len(act) else False for i in range(self.bars)]
        if self.v.get("strip_intro") and self.sections and self.sections[0].get("name") == "Intro" and stem == "drums":
            for i in range(self.sections[0]["bars"]):
                out[i] = False
        return out

    # ---------------------------------------------------------------- melodia
    def melody(self) -> list[dict]:
        ref = [n for n in self.t.get("melody", []) if n[0] < self.bars]
        active_bars = sum(self._active("other")) or self.bars
        if len(ref) < max(4, int(0.5 * active_bars)):
            # sem melodia instrumental de verdade (poucas notas soltas = vazamento/ruído do stem):
            # no modo fiel não se inventa melodia; no inspirado entra um gancho curto e espaçado
            return [] if self.mode == "fiel" else self._sparse_hook()
        summ = self.a.get("melody", {}).get("summary", {})
        lo, hi = summ.get("melody_range") or [60, 79]
        lo, hi = int(max(52, lo - 2)), int(min(96, hi + 2))
        if hi - lo < 10:
            hi = lo + 12
        rng = _rng(self.seed, "melody", self.v["name"])
        rhythm = [(n[0] * 4 + n[1], n[2], n[4]) for n in ref]
        if self.v.get("melody_rhythm_variation"):
            rhythm = self._vary_rhythm(rhythm, rng)
        if self.mode == "fiel":
            pitches = [n[3] for n in ref][: len(rhythm)]
            if len(pitches) < len(rhythm):
                pitches += pitches[-1:] * (len(rhythm) - len(pitches))
        else:
            pitches = self._new_pitches(rhythm, [n[3] for n in ref], lo, hi, rng)
        if self.v.get("melody_octave_last_chorus"):
            last = [s for s in self.sections if s.get("name") == "Refrão"]
            if last:
                a0, a1 = last[-1]["start_bar"] * 4, (last[-1]["start_bar"] + last[-1]["bars"]) * 4
                pitches = [p + 12 if a0 <= r[0] < a1 and p + 12 <= 100 else p for p, r in zip(pitches, rhythm)]
        out = []
        for (s, d, vel), p in zip(rhythm, pitches):
            x = self.note(s, d, p, vel)
            if x:
                out.append(x)
        return out

    def _new_pitches(self, rhythm: list[tuple], ref_pitches: list[int], lo: int, hi: int, rng: np.random.Generator) -> list[int]:
        """Melodia nova: mesmas durações/posições, alturas sorteadas pela escala com peso de nota do acorde e de
        intervalos parecidos com os da referência (passos x saltos). Garante o teto de semelhança."""
        tonic = theory.tonic_to_pc(self.key["tonic"])
        scale = theory.scale_pitches(tonic, self.key["mode"], lo, hi)
        cont = self.a.get("melody", {}).get("summary", {}).get("contour", {})
        p_step, p_leap, p_rep = cont.get("steps", 0.5), cont.get("leaps", 0.2), cont.get("repeat", 0.15)
        best, best_score = None, 9.0
        for attempt in range(8):
            out: list[int] = []
            cur = int(rng.choice(scale[len(scale) // 3: 2 * len(scale) // 3] or scale))
            for i, (s, _, _) in enumerate(rhythm):
                bar = min(self.bars - 1, int(s // 4))
                chord = self.harm_chords[bar]
                tones = {(chord["root"] + iv) % 12 for iv in theory.CHORDS[chord["quality"]]}
                strong = abs((s % 1.0)) < 0.05
                w = []
                for p in scale:
                    iv = abs(p - cur)
                    wi = (p_rep + 0.05) if iv == 0 else (p_step + 0.1) / 2 if iv <= 2 else (p_leap + 0.05) / 4 if iv <= 7 else 0.02
                    if p % 12 in tones:
                        wi *= 2.5 if strong else 1.4
                    if i < len(ref_pitches) and p == ref_pitches[i]:
                        wi *= 0.15 * (0.5 ** attempt)  # afasta da nota original na mesma posição
                    w.append(wi)
                w_a = np.array(w) / np.sum(w)
                cur = int(rng.choice(scale, p=w_a))
                out.append(cur)
            k = min(len(out), len(ref_pitches))
            match = float(np.mean([out[i] == ref_pitches[i] for i in range(k)])) if k else 0.0
            run = _longest_same_intervals(out[:k], ref_pitches[:k])
            score = match + (0.2 if run > MELODY_RUN_CEILING else 0.0)
            if score < best_score:
                best, best_score = out, score
                self.similarity["melody_pitch_match"] = round(match, 3)
                self.similarity["melody_longest_same_interval_run"] = run
            if match <= MELODY_PITCH_CEILING and run <= MELODY_RUN_CEILING:
                break
        return best or []

    def _vary_rhythm(self, rhythm: list[tuple], rng: np.random.Generator) -> list[tuple]:
        out = []
        for s, d, v in rhythm:
            r = rng.random()
            if r < 0.08 and out:
                continue  # funde com a anterior
            if r < 0.16 and d >= 1.0:
                out.append((s, d / 2, v))
                out.append((s + d / 2, d / 2, max(40, v - 10)))
                continue
            out.append((s, d, v))
        return out

    def _sparse_hook(self) -> list[dict]:
        """A referência não tem melodia instrumental (só voz, por exemplo): gancho curto e espaçado nas seções
        fortes, para deixar espaço para o MC. Ritmo derivado da grade de acentos da bateria."""
        rng = _rng(self.seed, "hook", self.v["name"])
        tonic = theory.tonic_to_pc(self.key["tonic"])
        scale = theory.scale_pitches(tonic, self.key["mode"], 64, 84)
        targets = [s for s in self.sections if s.get("name") in ("Refrão", "Intro")] or self.sections[:1]
        motif_pos = sorted(set(float(x) for x in rng.choice([0.0, 0.5, 0.75, 1.5, 2.0, 2.5, 3.0], size=4, replace=False)))
        out = []
        for sec in targets:
            for b in range(sec["start_bar"], sec["start_bar"] + sec["bars"]):
                if (b - sec["start_bar"]) % 2:
                    continue
                chord = self.harm_chords[b]
                tones = [p for p in scale if p % 12 in {(chord["root"] + iv) % 12 for iv in theory.CHORDS[chord["quality"]]}] or scale
                for k, pos in enumerate(motif_pos):
                    p = int(rng.choice(tones if k == 0 else scale[max(0, len(scale) // 2 - 3): len(scale) // 2 + 4]))
                    x = self.note(b * 4 + pos, 0.5 if k < len(motif_pos) - 1 else 1.0, p, 84 - 6 * k)
                    if x:
                        out.append(x)
        return out


def _longest_same_intervals(a: list[int], b: list[int]) -> int:
    best = cur = 0
    for i in range(1, min(len(a), len(b))):
        if a[i] - a[i - 1] == b[i] - b[i - 1]:
            cur += 1
            best = max(best, cur)
        else:
            cur = 0
    return best


# ============================================================================== instrumentos
def choose_instruments(analysis: dict, style: str, catalog, user_samples: list[dict] | None = None, kit: str | None = None,
                       overrides: dict[str, str] | None = None) -> dict[str, list[dict]]:  # noqa: ANN001
    """Ranking por papel-alvo: semelhança de timbre com a referência + afinidade com o gênero."""
    from app.music.styles.builders import STYLES

    spec = STYLES[style]
    lens = LENS[style]
    desc = analysis.get("instruments", {})
    source_of: dict[str, str] = {}
    for src, tgt in lens.items():
        source_of.setdefault(tgt, src)
    targets = set(lens.values()) | {"clap"} | ({SECOND_HARMONY[style]} if SECOND_HARMONY[style] else set()) | {"tambor", "perc"}
    out: dict[str, list[dict]] = {}
    for tgt in targets:
        cands = ["builtin:" + r for r in TARGET_CANDIDATES.get(tgt, [])]
        default = spec.instruments.get(tgt)
        variants = spec.variants.get(tgt, [])
        for r in [default, *variants]:
            if r and r not in cands:
                cands.append(r)
        cats = timbre.SAMPLE_CATEGORIES.get(source_of.get(tgt, tgt), ())
        for s in user_samples or []:
            if s.get("category") in cats and s["ref"] not in cands:
                cands.append(s["ref"])
        info = desc.get(source_of.get(tgt, tgt)) if isinstance(desc.get(source_of.get(tgt, tgt)), dict) else {}
        d = info.get("descriptor") or None
        harmonic = info.get("kind") == "harmonic"
        pitch = int(info.get("register") or (36 if tgt == "bass" else 60))
        ranked = []
        for ref in cands:
            if not catalog.has(ref):
                continue
            if d and harmonic:
                dist = timbre.harmonic_distance(d, timbre.library_harmonic(ref, catalog, pitch))
            elif d:
                dist = timbre.distance(d, timbre._library_features(ref, catalog, pitch))
            else:
                dist = 1.0
            affinity = 0.35 if ref == default else 0.18 if ref in variants else 0.0
            if ref.startswith("sample:"):
                affinity += 0.1  # o som do próprio usuário tem prioridade em empate
            ranked.append({"ref": ref, "distance": round(dist, 3), "score": round(dist - affinity, 3), "measured": d is not None})
        ranked.sort(key=lambda r: r["score"])
        out[tgt] = ranked
    if kit and kit in KITS:
        for role, ref in KITS[kit]["pieces"].items():
            out.setdefault(role, []).insert(0, {"ref": ref, "distance": None, "score": -9.0, "measured": False, "kit": True})
    for role, ref in (overrides or {}).items():
        out.setdefault(role, []).insert(0, {"ref": ref, "distance": None, "score": -10.0, "measured": False, "user": True})
    return out


def _pick(ranked: dict[str, list[dict]], role: str, which: int, palette: set[str] | None = None) -> str | None:
    lst = ranked.get(role) or []
    if which and palette:  # variações de timbre ficam dentro da paleta do gênero (808 não vira baixo elétrico no trap)
        lst = [x for x in lst if x["ref"] in palette or x is lst[0] or x.get("user") or x.get("kit") or x["ref"].startswith("sample:")] or lst
    if not lst:
        return None
    if which == 0 or len(lst) == 1 or lst[0].get("user") or lst[0].get("kit"):
        return lst[0]["ref"]
    # 2ª opção só se ainda for parecida com a referência (não troca um piano por um 808)
    alt = lst[min(which, len(lst) - 1)]
    if alt["distance"] is not None and lst[0]["distance"] is not None and alt["distance"] - lst[0]["distance"] > 0.9:
        return lst[0]["ref"]
    return alt["ref"]


def _distinct_layers(instruments: dict[str, str], ranked: dict[str, list[dict]], order: list[str | None]) -> None:
    """Duas camadas tonais com o mesmo timbre viram uma parte dobrada: a de menor prioridade pega o próximo candidato."""
    used: set[str] = set()
    roles = [r for r in order if r and r in instruments]
    # quem tem menos opções escolhe primeiro (o cavaquinho só tem corda de aço; o violão cede o aço e fica no náilon)
    roles.sort(key=lambda r: (0 if any(x.get("user") or x.get("kit") for x in ranked.get(r, [])[:1]) else 1, len(ranked.get(r, []))))
    for role in roles:
        if instruments[role] in used and not (ranked.get(role) or [{}])[0].get("user"):
            alt = next((x["ref"] for x in ranked.get(role, []) if x["ref"] not in used), None)
            if alt:
                instruments[role] = alt
        used.add(instruments[role])


VARIANTS = {
    "reference": {"name": "v1", "consolidate": 0.72, "groove_amount": 0.85, "per_hit_groove": True, "timbre_rank": 0, "clap_layer": False},
    "commercial": {"name": "v2", "consolidate": 0.6, "groove_amount": 0.8, "timbre_rank": 1, "clap_layer": True, "second_harmony": True, "melody_rhythm_variation": False},
    "creative": {"name": "v3", "consolidate": 0.6, "groove_amount": 0.9, "timbre_rank": 0, "drum_variation": True, "bass_variation": True, "melody_rhythm_variation": True},
    "experimental": {"name": "v4", "consolidate": 0.55, "groove_amount": 0.7, "timbre_rank": 2, "strip_intro": True, "pre_chorus_drop": True,
                     "voicing_up": True, "melody_octave_last_chorus": True, "melody_rhythm_variation": True, "alt_fx": True},
}


def _mix_volume(style_mix: dict, role: str, group: str, analysis: dict) -> tuple[float, float]:
    vol, pan = style_mix.get(role, (-10.0, 0.0))
    stems = analysis.get("production", {}).get("stems_db", {})
    d, b, o = stems.get("drums"), stems.get("bass"), stems.get("other")
    if None not in (d, b) and group == "bass":
        vol += float(np.clip(((b - d) - (-3.0)) * 0.5, -4, 4))
    if None not in (d, o) and group in ("harmony", "melody"):
        vol += float(np.clip(((o - d) - (-4.0)) * 0.4, -4, 4))
    return round(float(np.clip(vol, -30, 6)), 1), pan


def _fx(spec, role: str, variant: dict) -> list[dict]:  # noqa: ANN001
    base_role = {"violao": "harmony", "cavaquinho": "harmony", "teclado": "harmony", "guitarra": "melody", "sanfona": "melody"}.get(role, role)
    fx = copy.deepcopy(spec.fx.get(role, spec.fx.get(base_role, [])))
    if variant.get("alt_fx"):
        if role in ("melody", "guitarra", "sanfona"):
            fx = [{"type": "delay", "bypass": False, "params": {"time_beats": 0.75, "feedback": 0.45, "mix": 0.28}},
                  {"type": "reverb", "bypass": False, "params": {"mix": 0.3, "decay_s": 2.6}}]
        elif role in ("harmony", "teclado"):
            fx = [{"type": "filter", "bypass": False, "params": {"mode": "lowpass", "cutoff_hz": 2800}}, {"type": "reverb", "bypass": False, "params": {"mix": 0.4, "decay_s": 3.2}}]
        elif role == "bass":
            fx = fx + [{"type": "saturation", "bypass": False, "params": {"drive_db": 8.0, "mix": 0.5}}]
    return fx[:8]


def _apply_drop(tracks: list[dict], sections: list[dict]) -> None:
    """Caixa 4: respiro de 1 compasso (sem bateria e sem baixo) antes de cada refrão: transição de produtor."""
    for i, s in enumerate(sections):
        if s.get("name") == "Refrão" and i > 0 and s["start_bar"] >= 2:
            a, b = (s["start_bar"] - 1) * 4.0, s["start_bar"] * 4.0
            for t in tracks:
                if t["group"] in ("drums", "percussion", "bass"):
                    t["notes"] = [n for n in t["notes"] if not (a + 2.0 <= n["s"] < b)]


def _ending(tracks: list[dict], bars: int, chords: list[dict], instruments: dict) -> None:
    """Finalização: a música termina num acorde/batida, sem cortar no meio da frase."""
    last = (bars - 1) * 4.0
    for t in tracks:
        if t["group"] in ("drums", "percussion"):
            t["notes"] = [n for n in t["notes"] if n["s"] < last or t["role"] in ("kick", "surdo")]
            t["notes"] = [n for n in t["notes"] if not (n["s"] > last + 0.01 and t["role"] in ("kick", "surdo"))]
            if t["role"] in ("kick", "surdo") and not any(abs(n["s"] - last) < 0.02 for n in t["notes"]):
                t["notes"].append({"s": last, "d": 0.25, "p": t["notes"][0]["p"] if t["notes"] else 36, "v": 110})
        elif t["group"] in ("bass", "harmony", "melody"):
            t["notes"] = [n for n in t["notes"] if n["s"] < last]
            for n in t["notes"]:
                n["d"] = round(min(n["d"], bars * 4.0 - n["s"]), 4)
    chord = chords[-1]
    for t in tracks:
        if t["group"] == "bass":
            low = 24 + ((36 + chord["root"]) - 24) % 12 + (12 if t["instrument"]["ref"] in ("builtin:bass.electric", "builtin:bass.synth") else 0)
            t["notes"].append({"s": last, "d": 3.5, "p": low, "v": 100})
        elif t["group"] == "harmony":
            for j, p in enumerate(voice_chord(chord, 55, 76, None, 4)):
                t["notes"].append({"s": last + j * 0.01, "d": 3.5, "p": p, "v": 78})
    for t in tracks:
        t["notes"].sort(key=lambda n: (n["s"], n["p"]))


def reconstruct_box(analysis: dict, *, style: str, profile: str, slot: int, seed: int, master_seed: int, mode: str, ranked: dict, bpm: float | None = None,
                    key: dict | None = None, kit: str | None = None, reference_id: str | None = None, reference_name: str | None = None) -> dict:
    from app.music.styles.builders import STYLES

    if "transcription" not in analysis:
        raise ReconstructionError("reference_not_ready", "A análise desta referência não tem a transcrição necessária.")
    spec = STYLES[style]
    variant = VARIANTS[profile]
    ref_bpm = float(analysis["tempo"]["bpm"] or spec.bpm[2])
    bpm = float(np.clip(bpm or ref_bpm, 40.0, 220.0))
    bars = box_bars(analysis, bpm)
    a_key = analysis.get("key", {})
    key = key or ({"tonic": a_key["tonic"], "mode": a_key["mode"]} if a_key.get("tonic") else {"tonic": spec.keys[0][0], "mode": spec.keys[0][1]})
    shift = 0
    if a_key.get("tonic") and key["tonic"] != a_key["tonic"]:
        shift = (theory.tonic_to_pc(key["tonic"]) - theory.tonic_to_pc(a_key["tonic"])) % 12
        shift = shift - 12 if shift > 6 else shift
    a = _transposed(analysis, shift) if shift else analysis
    chords = bar_chords(a, bars, key)
    rank_i = variant["timbre_rank"]
    lens = LENS[style]
    instruments: dict[str, str] = {}
    for tgt in set(lens.values()) | {"clap", "tambor", "perc", SECOND_HARMONY[style] or "harmony"}:
        palette = {r for r in [spec.instruments.get(tgt), *spec.variants.get(tgt, [])] if r} if tgt in ("bass", "kick", "snare") else None
        ref = _pick(ranked, tgt, rank_i if tgt in ("melody", "harmony", "guitarra", "violao", "teclado", "bass", "snare", "kick") else 0, palette)
        if ref:
            instruments[tgt] = ref
    _distinct_layers(instruments, ranked, [lens["harmony"], SECOND_HARMONY[style], lens["melody"]])
    b = Builder(a, style, profile, seed, mode, bars, bpm, key, chords, instruments, variant)
    rng = _rng(seed, "ids")
    used: set[str] = set()
    tracks: list[dict] = []

    def add(role: str, notes: list[dict]) -> None:
        if not notes or role not in instruments:
            return
        group = ROLE_GROUP[role]
        tid = new_id("trk", rng)
        while tid in used:
            tid = new_id("trk", rng)
        used.add(tid)
        tracks.append({"id": tid, "name": ROLE_NAMES.get(role, role), "role": role, "group": group, "instrument": {"ref": instruments[role], "params": {}},
                       "notes": notes[:8000], "mixer": dict(zip(("volume_db", "pan"), _mix_volume(spec.mix, role, group, analysis))) | {"mute": False, "solo": False},
                       "effects": _fx(spec, role, variant)})

    for role, notes in b.drums().items():
        add(role, notes)
    add("bass", b.bass())
    harm_ok = harmony_reliable(analysis)
    harm_role = lens["harmony"]
    h_reg = analysis.get("instruments", {}).get("harmony", {}).get("register", 62) if isinstance(analysis.get("instruments", {}).get("harmony"), dict) else 62
    lo = int(np.clip(h_reg - 9, 48, 64))
    if harm_ok:  # sem instrumento harmônico medido na referência não entra camada de acordes (seria acorde inventado)
        add(harm_role, b.harmony(harm_role, (lo, lo + 19)))
    second = SECOND_HARMONY[style]
    dense = (analysis.get("melody", {}).get("summary", {}).get("harmony_notes_per_bar") or 0) >= 6
    if harm_ok and second and (dense or variant.get("second_harmony")) and second in instruments:
        reg = (62, 79) if second == "cavaquinho" else (52, 72)
        add(second, b.harmony(second, reg, density_from_ref=False))
    add(lens["melody"], b.melody())
    if variant.get("pre_chorus_drop"):
        _apply_drop(tracks, b.sections)
    _ending(tracks, bars, chords, instruments)
    tracks = [t for t in tracks if t["notes"]]
    if not tracks:
        raise ReconstructionError("reconstruction_empty", "A referência não tem conteúdo musical suficiente para reconstruir.")
    parts = _parts(b.sections, bars)
    ref_meta = {"id": reference_id, "name": (reference_name or "")[:80], "mode": mode, "variant": BOX_LABELS[profile], "analysis_version": analysis.get("profile_version"),
                "similarity": b.similarity, "transposed": shift, "source_bpm": round(ref_bpm, 1),
                "instruments": {r: next((x for x in ranked.get(r, []) if x["ref"] == ref), {"ref": ref}) for r, ref in instruments.items() if any(t["role"] == r for t in tracks)}}
    doc = {
        "schema": "fb.beatbox/1",
        "meta": {"name": f"{spec.label} · {BOX_LABELS[profile]}", "style": style, "profile": profile, "seed": seed, "master_seed": master_seed, "slot": slot,
                 "generator_version": GENERATOR_VERSION, "kit": kit, "combination": None,
                 "progression": progression_meta(chords) if harm_ok else None, "reference": ref_meta | {"harmony_measured": harm_ok}},
        "tempo": {"bpm": round(bpm, 2), "time_signature": [4, 4], "swing": 0.0}, "key": key, "length_bars": bars, "tracks": tracks[:32],
        "master": {"volume_db": 0.0, "effects": master_chain(style)},
        "markers": [{"beat": p["start_bar"] * 4.0, "name": p["name"]} for p in parts][:64], "parts": parts[:32],
    }
    try:
        return validate_document(doc)
    except DocumentError as exc:
        raise ReconstructionError("generator_produced_invalid_document", str(exc)) from exc


def _parts(sections: list[dict], bars: int) -> list[dict]:
    out = []
    for s in sections:
        if s["start_bar"] >= bars:
            break
        out.append({"name": str(s.get("name") or s.get("label") or "Parte")[:40], "start_bar": int(s["start_bar"]), "length_bars": int(max(1, min(s["bars"], bars - s["start_bar"])))})
    while len(out) > 32:  # junta as menores
        i = min(range(len(out) - 1), key=lambda k: out[k]["length_bars"] + out[k + 1]["length_bars"])
        out[i]["length_bars"] += out[i + 1]["length_bars"]
        out.pop(i + 1)
    return out or [{"name": "Música", "start_bar": 0, "length_bars": bars}]


def _transposed(analysis: dict, shift: int) -> dict:
    """Transpõe as notas transcritas (baixo, melodia, acordes) — usado quando o usuário pede outro tom."""
    a = dict(analysis)
    t = dict(analysis["transcription"])
    t["bass"] = [n[:3] + [n[3] + shift] + n[4:] for n in t.get("bass", [])]
    t["melody"] = [n[:3] + [n[3] + shift] + n[4:] for n in t.get("melody", [])]
    t["harmony_notes"] = [n[:3] + [n[3] + shift] + n[4:] for n in t.get("harmony_notes", [])]
    t["bar_chords"] = [None if c is None else {"root": (c["root"] + shift) % 12, "quality": c["quality"]} for c in t.get("bar_chords", [])]
    a["transcription"] = t
    return a


def generate_from_reference(analysis: dict, *, style: str, master_seed: int, mode: str, catalog, user_samples: list[dict] | None = None,  # noqa: ANN001
                            kit: str | None = None, instruments: dict | None = None, bpm: float | None = None, key: dict | None = None,
                            reference_id: str | None = None, reference_name: str | None = None) -> list[dict]:
    """Exatamente quatro caixas, independentes e diferentes entre si."""
    if mode not in MODES:
        raise ReconstructionError("mode_invalid", "Modo inválido.")
    if style not in LENS:
        raise ReconstructionError("style_invalid", "Estilo inválido.")
    ranked = choose_instruments(analysis, style, catalog, user_samples, kit, instruments)
    docs = []
    seen: set[str] = set()
    for slot, profile in enumerate(PROFILE_ORDER, start=1):
        for attempt in range(4):
            seed = int(_rng(master_seed, slot, attempt).integers(1, 2**62))
            doc = reconstruct_box(analysis, style=style, profile=profile, slot=slot, seed=seed, master_seed=master_seed, mode=mode, ranked=ranked, bpm=bpm, key=key,
                                  kit=kit, reference_id=reference_id, reference_name=reference_name)
            h = notes_hash(doc)
            if h not in seen:
                seen.add(h)
                docs.append(doc)
                break
        else:
            raise ReconstructionError("not_distinct", "Não foi possível gerar quatro caixas diferentes.")
    return docs
