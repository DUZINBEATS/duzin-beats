"""Teoria musical básica: notas, escalas, acordes e distância entre tonalidades."""
from __future__ import annotations

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
_FLATS = {"DB": "C#", "EB": "D#", "GB": "F#", "AB": "G#", "BB": "A#"}

SCALES: dict[str, list[int]] = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "harmonic_minor": [0, 2, 3, 5, 7, 8, 11],
    "phrygian": [0, 1, 3, 5, 7, 8, 10],
    "phrygian_dominant": [0, 1, 4, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "pentatonic_minor": [0, 3, 5, 7, 10],
    "pentatonic_major": [0, 2, 4, 7, 9],
    "blues": [0, 3, 5, 6, 7, 10],
}
CHORDS: dict[str, list[int]] = {
    "maj": [0, 4, 7], "min": [0, 3, 7], "dim": [0, 3, 6], "sus4": [0, 5, 7],
    "maj7": [0, 4, 7, 11], "min7": [0, 3, 7, 10], "dom7": [0, 4, 7, 10], "m7b5": [0, 3, 6, 10], "min9": [0, 3, 7, 10, 14],
}
VALID_TONICS = tuple(NOTE_NAMES)
MODE_FAMILY = {"major": "major", "minor": "minor", "harmonic_minor": "minor", "phrygian": "minor",
               "phrygian_dominant": "minor", "dorian": "minor", "pentatonic_minor": "minor",
               "pentatonic_major": "major", "blues": "minor"}


def tonic_to_pc(tonic: str) -> int:
    name = tonic.strip().upper().replace("♯", "#").replace("♭", "B")
    name = _FLATS.get(name, name)
    if name not in NOTE_NAMES:
        raise ValueError("tonic_invalid")
    return NOTE_NAMES.index(name)


def midi_to_hz(pitch: float) -> float:
    return 440.0 * 2.0 ** ((pitch - 69.0) / 12.0)


def midi_name(pitch: int) -> str:
    return f"{NOTE_NAMES[pitch % 12]}{pitch // 12 - 1}"


def scale_pitches(tonic_pc: int, mode: str, low: int, high: int) -> list[int]:
    steps = SCALES[mode]
    return [p for p in range(low, high + 1) if (p - tonic_pc) % 12 in steps]


def degree_chord(tonic_pc: int, mode: str, degree: int, quality: str | None, octave_root: int = 3) -> tuple[int, str, list[int]]:
    """Acorde do grau `degree` (1..7) da escala. Retorna (pitch da fundamental, qualidade, notas MIDI)."""
    steps = SCALES[mode if len(SCALES[mode]) == 7 else MODE_FAMILY[mode]]
    root_pc = (tonic_pc + steps[(degree - 1) % 7]) % 12
    if quality is None:
        third = (steps[(degree + 1) % 7] - steps[(degree - 1) % 7]) % 12
        fifth = (steps[(degree + 3) % 7] - steps[(degree - 1) % 7]) % 12
        quality = "maj" if (third, fifth) == (4, 7) else "min" if (third, fifth) == (3, 7) else "dim" if (third, fifth) == (3, 6) else "maj"
    root = 12 * (octave_root + 1) + root_pc
    return root, quality, [root + i for i in CHORDS[quality]]


def semitone_shift(from_key: tuple[str, str], to_key: tuple[str, str]) -> int:
    """Menor deslocamento (-6..+5) para levar a tonalidade `from_key` até a tônica de `to_key`."""
    shift = (tonic_to_pc(to_key[0]) - tonic_to_pc(from_key[0])) % 12
    return shift - 12 if shift > 5 else shift


def key_compatibility(a: dict | None, b: dict | None) -> dict:
    """Avalia se duas tonalidades combinam sem transposição (mesma tonalidade ou relativas)."""
    if not a or not b:
        return {"compatible": True, "relation": "unknown", "semitone_shift": 0}
    shift = semitone_shift((a["tonic"], a["mode"]), (b["tonic"], b["mode"]))
    fa, fb = MODE_FAMILY[a["mode"]], MODE_FAMILY[b["mode"]]
    if shift == 0 and fa == fb:
        return {"compatible": True, "relation": "same", "semitone_shift": 0}
    rel = (tonic_to_pc(b["tonic"]) - tonic_to_pc(a["tonic"])) % 12
    if fa != fb and ((fa == "minor" and rel == 3) or (fa == "major" and rel == 9)):
        return {"compatible": True, "relation": "relative", "semitone_shift": 0}
    return {"compatible": False, "relation": "distant", "semitone_shift": shift}
