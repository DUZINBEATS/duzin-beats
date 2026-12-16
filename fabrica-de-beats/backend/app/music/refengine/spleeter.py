"""Separação de fontes com o Spleeter 4 stems (Deezer) rodando em NumPy puro, sem TensorFlow.

Por que este modelo: o código e os modelos pré-treinados do Spleeter são distribuídos sob licença MIT ("Spleeter
source code and pre-trained models are available on github and distributed under a MIT license", Hennequin et al.,
JOSS 2020, doi:10.21105/joss.02154) e foram treinados em dados internos da Deezer, sem o MUSDB. É o separador com
voz cuja licença comercial está clara. A qualidade publicada é menor que a do Demucs (voz: SDR 6,55 dB no MUSDB18).

O que este módulo faz:
  1. `prepare_weights`: baixa o pacote oficial (release v1.4.0, SHA-256 fixo), lê o checkpoint do TensorFlow
     SEM TensorFlow (tabela SSTable + protobuf, lidos à mão) e grava só os pesos de inferência num `.npz`.
  2. `SpleeterModel`: a mesma rede do código oficial (`spleeter/model/functions/unet.py`, configuração
     `4stems.json`): uma U-Net por instrumento (voz, bateria, baixo, outros), convoluções 5x5 com passo 2,
     BatchNorm, ELU, conexões de atalho e máscara sigmoide. Entrada: magnitude da STFT (janela de Hann 4096,
     passo 1024), em blocos de 512 quadros (~11,9 s), 1536 faixas de frequência (até ~16,5 kHz, configuração
     "4stems-16kHz" do próprio Spleeter: os mesmos pesos).
  3. Máscaras por razão de potências (expoente 2), estendidas com zeros acima de 16,5 kHz, aplicadas à STFT
     complexa da mistura e invertidas.

Memória: os pesos ocupam 157 MB (float32), carregados só durante a análise; a separação é feita em fluxo,
bloco a bloco (veja `separate`).
"""
from __future__ import annotations

import hashlib
import os
import struct
import tarfile
import tempfile
import urllib.request
from pathlib import Path
from typing import Callable

import numpy as np

MODEL_URL = "https://github.com/deezer/spleeter/releases/download/v1.4.0/4stems.tar.gz"
MODEL_SHA256 = "3adb4a50ad4eb18c7c4d65fcf4cf2367a07d48408a5eb7d03cd20067429dfaa8"
WEIGHTS_FILE = "spleeter-4stems-v1.4.0.npz"
INSTRUMENTS = ("vocals", "drums", "bass", "other")
SAMPLE_RATE = 44100
FRAME, HOP = 4096, 1024
T_SEG = 512
F_BINS = 1536  # "4stems-16kHz": os mesmos pesos, mais faixas de frequência (a rede é toda convolucional)
EPSILON = 1e-10
BN_EPS = 1e-3  # padrão do BatchNormalization do Keras
WINDOW_COMPENSATION = 2.0 / 3.0
ENC_FILTERS = (16, 32, 64, 128, 256, 512)
LICENSE_NOTE = ("Spleeter (Deezer Research), código e modelos pré-treinados sob licença MIT. Hennequin, Khlif, Voituret e "
                "Moussallam, 'Spleeter: a fast and efficient music source separation tool with pre-trained models', "
                "Journal of Open Source Software 5(50), 2154, 2020.")

MIT_LICENSE = """MIT License

Copyright (c) 2019-present, Deezer SA.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""  # texto de https://github.com/deezer/spleeter/blob/master/LICENSE (gravado ao lado dos pesos convertidos)

Progress = Callable[[str], None]


class SpleeterError(RuntimeError):
    pass


# ============================================================================== leitura do checkpoint (sem TensorFlow)
def _varint(buf: bytes, pos: int) -> tuple[int, int]:
    result = shift = 0
    while True:
        b = buf[pos]
        pos += 1
        result |= (b & 0x7F) << shift
        if not b & 0x80:
            return result, pos
        shift += 7


def _snappy_decompress(data: bytes) -> bytes:
    """Descompressor Snappy (formato de bloco). Os blocos da tabela podem vir comprimidos."""
    n, pos = _varint(data, 0)
    out = bytearray()
    while pos < len(data):
        tag = data[pos]
        pos += 1
        kind = tag & 3
        if kind == 0:  # literal
            ln = tag >> 2
            if ln >= 60:
                extra = ln - 59
                ln = int.from_bytes(data[pos:pos + extra], "little")
                pos += extra
            ln += 1
            out += data[pos:pos + ln]
            pos += ln
            continue
        if kind == 1:
            ln = ((tag >> 2) & 7) + 4
            off = ((tag >> 5) << 8) | data[pos]
            pos += 1
        elif kind == 2:
            ln = (tag >> 2) + 1
            off = int.from_bytes(data[pos:pos + 2], "little")
            pos += 2
        else:
            ln = (tag >> 2) + 1
            off = int.from_bytes(data[pos:pos + 4], "little")
            pos += 4
        if off <= 0 or off > len(out):
            raise SpleeterError("Bloco comprimido inválido no checkpoint.")
        start = len(out) - off
        for i in range(ln):  # cópias podem se sobrepor
            out.append(out[start + i])
    if len(out) != n:
        raise SpleeterError("Tamanho descomprimido não confere no checkpoint.")
    return bytes(out)


def _block(table: bytes, offset: int, size: int) -> bytes:
    raw = table[offset:offset + size]
    kind = table[offset + size]  # trailer: 1 byte de tipo + 4 de CRC
    if kind == 0:
        return raw
    if kind == 1:
        return _snappy_decompress(raw)
    raise SpleeterError(f"Compressão desconhecida no checkpoint ({kind}).")


def _entries(block: bytes) -> list[tuple[bytes, bytes]]:
    n_restarts = struct.unpack_from("<I", block, len(block) - 4)[0]
    end = len(block) - 4 - 4 * n_restarts
    pos, key, out = 0, b"", []
    while pos < end:
        shared, pos = _varint(block, pos)
        non_shared, pos = _varint(block, pos)
        vlen, pos = _varint(block, pos)
        key = key[:shared] + block[pos:pos + non_shared]
        pos += non_shared
        out.append((key, block[pos:pos + vlen]))
        pos += vlen
    return out


def _proto_fields(buf: bytes) -> list[tuple[int, int, object]]:
    pos, out = 0, []
    while pos < len(buf):
        tag, pos = _varint(buf, pos)
        field, wire = tag >> 3, tag & 7
        if wire == 0:
            val, pos = _varint(buf, pos)
        elif wire == 2:
            ln, pos = _varint(buf, pos)
            val = buf[pos:pos + ln]
            pos += ln
        elif wire == 5:
            val = buf[pos:pos + 4]
            pos += 4
        elif wire == 1:
            val = buf[pos:pos + 8]
            pos += 8
        else:
            raise SpleeterError("Campo protobuf inesperado no checkpoint.")
        out.append((field, wire, val))
    return out


def read_checkpoint_index(index: bytes) -> dict[str, dict]:
    """Lê `model.index` (tabela ordenada no formato LevelDB do TensorFlow): nome -> tipo, forma, posição e tamanho."""
    if len(index) < 48 or struct.unpack_from("<Q", index, len(index) - 8)[0] != 0xDB4775248B80FB57:
        raise SpleeterError("model.index não é uma tabela do TensorFlow.")
    footer = index[len(index) - 48:]
    _, p = _varint(footer, 0)  # metaindex (offset)
    _, p = _varint(footer, p)  # metaindex (tamanho)
    idx_off, p = _varint(footer, p)
    idx_size, p = _varint(footer, p)
    tensors: dict[str, dict] = {}
    for _, handle in _entries(_block(index, idx_off, idx_size)):
        off, q = _varint(handle, 0)
        size, _ = _varint(handle, q)
        for key, value in _entries(_block(index, off, size)):
            if not key:  # cabeçalho do pacote
                continue
            entry = {"dtype": 0, "shape": [], "shard": 0, "offset": 0, "size": 0}
            for field, _, val in _proto_fields(value):
                if field == 1:
                    entry["dtype"] = val
                elif field == 2:
                    for f2, _, dim in _proto_fields(val):  # TensorShapeProto.dim
                        if f2 == 2:
                            entry["shape"].append(next((v for f3, _, v in _proto_fields(dim) if f3 == 1), 0))
                elif field == 3:
                    entry["shard"] = val
                elif field == 4:
                    entry["offset"] = val
                elif field == 5:
                    entry["size"] = val
            tensors[key.decode()] = entry
    return tensors


def _layer_names(stem: int) -> dict[str, list[str]]:
    """Nomes gerados pelo Keras na ordem de criação: por U-Net, 7 Conv2D, 6 Conv2DTranspose e 12 BatchNorm."""
    def name(base: str, i: int) -> str:
        return base if i == 0 else f"{base}_{i}"
    return {"conv": [name("conv2d", stem * 7 + k) for k in range(7)], "deconv": [name("conv2d_transpose", stem * 6 + k) for k in range(6)],
            "bn": [name("batch_normalization", stem * 12 + k) for k in range(12)]}


def convert_checkpoint(index: bytes, data_path: Path, out_path: Path) -> dict:
    """Converte o checkpoint oficial em `.npz` com os pesos de inferência e confere TODAS as formas esperadas."""
    tensors = read_checkpoint_index(index)
    arrays: dict[str, np.ndarray] = {}
    with open(data_path, "rb") as fh:
        def load(name: str, shape: tuple[int, ...]) -> np.ndarray:
            e = tensors.get(name)
            if e is None:
                raise SpleeterError(f"Peso ausente no checkpoint: {name}")
            if e["dtype"] != 1 or tuple(e["shape"]) != shape or e["size"] != 4 * int(np.prod(shape)):
                raise SpleeterError(f"Peso {name} com forma {e['shape']} (esperado {list(shape)}).")
            fh.seek(e["offset"])
            return np.frombuffer(fh.read(e["size"]), dtype="<f4").reshape(shape).copy()

        for s, inst in enumerate(INSTRUMENTS):
            names = _layer_names(s)
            cin = 2
            for k, cout in enumerate(ENC_FILTERS):
                arrays[f"{inst}/conv{k}/w"] = load(names["conv"][k] + "/kernel", (5, 5, cin, cout))
                arrays[f"{inst}/conv{k}/b"] = load(names["conv"][k] + "/bias", (cout,))
                cin = cout
            arrays[f"{inst}/out/w"] = load(names["conv"][6] + "/kernel", (4, 4, 1, 2))
            arrays[f"{inst}/out/b"] = load(names["conv"][6] + "/bias", (2,))
            dec_out = (256, 128, 64, 32, 16, 1)
            dec_in = (512, 512, 256, 128, 64, 32)
            for k in range(6):
                arrays[f"{inst}/deconv{k}/w"] = load(names["deconv"][k] + "/kernel", (5, 5, dec_out[k], dec_in[k]))
                arrays[f"{inst}/deconv{k}/b"] = load(names["deconv"][k] + "/bias", (dec_out[k],))
            for k, ch in enumerate((*ENC_FILTERS, *dec_out)):
                base = names["bn"][k]
                g, b = load(base + "/gamma", (ch,)), load(base + "/beta", (ch,))
                mean, var = load(base + "/moving_mean", (ch,)), load(base + "/moving_variance", (ch,))
                scale = g / np.sqrt(var + BN_EPS)
                arrays[f"{inst}/bn{k}/scale"] = scale.astype(np.float32)
                arrays[f"{inst}/bn{k}/shift"] = (b - mean * scale).astype(np.float32)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(".tmp.npz")
    np.savez(tmp, **arrays)
    os.replace(tmp, out_path)
    return {"tensors_in_checkpoint": len(tensors), "arrays_saved": len(arrays), "bytes": out_path.stat().st_size}


def prepare_weights(models_dir: Path, progress: Progress = print, url: str = MODEL_URL, sha256: str = MODEL_SHA256) -> Path:
    """Baixa (uma vez) o modelo oficial, confere o SHA-256, converte para `.npz` e apaga o pacote baixado."""
    target = Path(models_dir) / WEIGHTS_FILE
    if target.exists():
        return target
    Path(models_dir).mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=models_dir) as tmpd:
        tgz = Path(tmpd) / "4stems.tar.gz"
        progress(f"Baixando o modelo Spleeter 4 stems (146 MB) de {url}")
        h = hashlib.sha256()
        with urllib.request.urlopen(url, timeout=120) as r, open(tgz, "wb") as fh:  # noqa: S310 (URL fixa, hash conferido)
            while chunk := r.read(1 << 20):
                h.update(chunk)
                fh.write(chunk)
        if h.hexdigest() != sha256:
            raise SpleeterError(f"SHA-256 do modelo não confere ({h.hexdigest()}). Download corrompido ou arquivo diferente do oficial.")
        progress("Download conferido (SHA-256). Convertendo os pesos (sem TensorFlow)...")
        return convert_from_archive(tgz, target)


def convert_from_archive(tgz: Path, target: Path) -> Path:
    index = None
    data_path = Path(tempfile.mkdtemp(dir=target.parent)) / "model.data"
    try:
        with tarfile.open(tgz, "r:gz") as tar:
            for m in tar.getmembers():  # só lê os dois arquivos esperados; nada é extraído para o disco pelo tar
                base = os.path.basename(m.name)
                if not m.isfile() or base.startswith("._"):
                    continue
                if base == "model.index":
                    index = tar.extractfile(m).read()  # type: ignore[union-attr]
                elif base == "model.data-00000-of-00001":
                    src = tar.extractfile(m)
                    with open(data_path, "wb") as out:
                        while chunk := src.read(1 << 20):  # type: ignore[union-attr]
                            out.write(chunk)
        if index is None or not data_path.exists():
            raise SpleeterError("O pacote do modelo não tem model.index/model.data.")
        convert_checkpoint(index, data_path, target)
        target.with_name("spleeter-LICENSE.txt").write_text(LICENSE_NOTE + "\n\n" + MIT_LICENSE, encoding="utf-8")
        return target
    finally:
        if data_path.exists():
            data_path.unlink()
        data_path.parent.rmdir()


# ============================================================================== a rede (inferência em NumPy)
def _elu(x: np.ndarray) -> np.ndarray:
    neg = np.minimum(x, 0)
    np.expm1(neg, out=neg)
    return np.where(x > 0, x, neg).astype(np.float32, copy=False)


def _conv_s2(x: np.ndarray, w: np.ndarray, b: np.ndarray, rows_per_step: int = 32) -> np.ndarray:
    """Conv2D 5x5, passo 2, padding "same" do TensorFlow (1 antes, 2 depois). x: (H, W, Cin).

    A matriz de "patches" é montada em faixas de linhas (memória limitada a poucas dezenas de MB por faixa)."""
    h, wd, cin = x.shape
    xp = np.pad(x, ((1, 2), (1, 2), (0, 0)))
    oh, ow = h // 2, wd // 2
    s0, s1, s2 = xp.strides
    cols = np.lib.stride_tricks.as_strided(xp, (oh, ow, 5, 5, cin), (2 * s0, 2 * s1, s0, s1, s2), writeable=False)
    wm = w.reshape(25 * cin, -1)
    out = np.empty((oh, ow, wm.shape[1]), dtype=np.float32)
    for r in range(0, oh, rows_per_step):
        blk = cols[r:r + rows_per_step]
        out[r:r + rows_per_step] = (blk.reshape(-1, 25 * cin) @ wm).reshape(blk.shape[0], ow, -1)
    out += b
    return out


def _deconv_s2(x: np.ndarray, w: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Conv2DTranspose 5x5, passo 2, "same" (gradiente da conv acima): saída (2H, 2W, Cout). w: (5, 5, Cout, Cin)."""
    h, wd, cin = x.shape
    cout = w.shape[2]
    full = np.zeros((2 * h + 3, 2 * wd + 3, cout), dtype=np.float32)
    flat = x.reshape(h * wd, cin)
    for ky in range(5):
        for kx in range(5):
            full[ky:ky + 2 * h:2, kx:kx + 2 * wd:2] += (flat @ w[ky, kx].T).reshape(h, wd, cout)
    out = full[1:2 * h + 1, 1:2 * wd + 1]
    out += b
    return out


def _out_conv(x: np.ndarray, w: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Conv2D final 4x4 com dilatação 2, "same" (3 de cada lado), 1 -> 2 canais, sigmoide."""
    from scipy.special import expit

    h, wd, _ = x.shape
    xp = np.pad(x[:, :, 0], ((3, 3), (3, 3)))
    out = np.zeros((h, wd, 2), dtype=np.float32)
    for ky in range(4):
        for kx in range(4):
            out += xp[2 * ky:2 * ky + h, 2 * kx:2 * kx + wd, None] * w[ky, kx, 0]
    out += b
    return expit(out).astype(np.float32, copy=False)


class SpleeterModel:
    def __init__(self, weights_path: Path) -> None:
        with np.load(weights_path) as z:
            self.w = {k: np.asarray(z[k], dtype=np.float32) for k in z.files}
        missing = [f"{i}/out/w" for i in INSTRUMENTS if f"{i}/out/w" not in self.w]
        if missing:
            raise SpleeterError(f"Arquivo de pesos incompleto: {missing}")

    def _bn(self, inst: str, k: int, x: np.ndarray) -> np.ndarray:
        x *= self.w[f"{inst}/bn{k}/scale"]
        x += self.w[f"{inst}/bn{k}/shift"]
        return x

    def unet(self, inst: str, mag: np.ndarray) -> np.ndarray:
        """mag: (T, F, 2) magnitude. Devolve a estimativa de magnitude do instrumento (máscara sigmoide x entrada).

        Igual a `apply_unet` do código oficial: o atalho (skip) leva a saída da convolução ANTES do BatchNorm, e o
        decodificador começa na saída crua da 6ª convolução."""
        w = self.w
        skips = []
        x = mag
        for k in range(6):
            conv = _conv_s2(x, w[f"{inst}/conv{k}/w"], w[f"{inst}/conv{k}/b"])
            skips.append(conv)
            if k < 5:
                x = _elu(self._bn(inst, k, conv.copy()))
        x = skips[5]
        for k in range(6):
            up = _deconv_s2(x, w[f"{inst}/deconv{k}/w"], w[f"{inst}/deconv{k}/b"])
            up = self._bn(inst, 6 + k, _elu(up))
            x = np.concatenate([skips[4 - k], up], axis=-1) if k < 5 else up
        return _out_conv(x, w[f"{inst}/out/w"], w[f"{inst}/out/b"]) * mag


# ============================================================================== STFT e separação
def _hann(n: int) -> np.ndarray:
    return (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(n) / n)).astype(np.float32)  # periódica, como tf.signal


def load_model(weights_path: Path) -> SpleeterModel:
    """Carrega os pesos (157 MB). Sem cache global: o servidor de 4 GB não fica com o modelo na memória entre análises."""
    return SpleeterModel(Path(weights_path))


def separate(stereo: np.ndarray, model: SpleeterModel, progress: Callable[[float], None] | None = None,
             keep: tuple[str, ...] = INSTRUMENTS, mono: tuple[str, ...] = ()) -> dict[str, np.ndarray]:
    """stereo: (2, n) float32 a 44,1 kHz. Devolve {instrumento: (n, 2) float32} (ou (n,) para os de `mono`).

    Mesmo cálculo do Spleeter oficial (4096 zeros antes, STFT Hann 4096/1024, blocos de 512 quadros, máscaras por
    razão de potências com expoente 2, inversa com compensação 2/3), mas feito em fluxo: cada bloco de ~11,9 s é
    transformado, mascarado e devolvido ao tempo por sobreposição-soma. Memória: as saídas e um bloco (sem cópia da
    entrada)."""
    if stereo.ndim != 2 or stereo.shape[0] != 2:
        raise SpleeterError("A separação espera áudio estéreo (2, n).")
    unknown = set(keep) - set(INSTRUMENTS)
    if unknown:
        raise SpleeterError(f"Instrumentos desconhecidos: {sorted(unknown)}")
    n = stereo.shape[1]
    n_frames = -(-(n + FRAME) // HOP)
    total = (n_frames - 1) * HOP + FRAME
    win = _hann(FRAME)
    out = {inst: np.zeros((total,) if inst in mono else (total, 2), dtype=np.float32) for inst in keep}
    n_seg = -(-n_frames // T_SEG)
    for s in range(n_seg):
        a, b = s * T_SEG, min(n_frames, (s + 1) * T_SEG)
        m = b - a
        # trecho da entrada que estes quadros cobrem (o sinal "começa" FRAME amostras depois do zero, como no oficial)
        span = (m - 1) * HOP + FRAME
        lo = a * HOP - FRAME
        buf = np.zeros((2, span), dtype=np.float32)
        src_a, src_b = max(0, lo), min(n, lo + span)
        if src_b > src_a:
            buf[:, src_a - lo:src_b - lo] = stereo[:, src_a:src_b]
        z = np.empty((m, FRAME // 2 + 1, 2), dtype=np.complex64)
        for c in range(2):
            col = buf[c]
            frames = np.lib.stride_tricks.as_strided(col, (m, FRAME), (HOP * col.strides[0], col.strides[0]), writeable=False)
            z[:, :, c] = np.fft.rfft(frames * win, axis=1)
        del buf
        mag = np.zeros((T_SEG, F_BINS, 2), dtype=np.float32)
        mag[:m] = np.abs(z[:, :F_BINS])
        power = {}
        total_power = np.full((T_SEG, F_BINS, 2), EPSILON, dtype=np.float32)
        for inst in INSTRUMENTS:
            est = model.unet(inst, mag)
            np.square(est, out=est)
            total_power += est
            if inst in keep:
                power[inst] = est
            del est
        del mag
        for inst in keep:
            mask = (power.pop(inst) + EPSILON / len(INSTRUMENTS)) / total_power
            zm = np.zeros_like(z)
            zm[:, :F_BINS] = z[:, :F_BINS] * mask[:m]  # acima de F_BINS a máscara é zero ("zeros", como no oficial)
            del mask
            dst = out[inst]
            for c in range(2):
                fr = np.fft.irfft(zm[:, :, c], n=FRAME, axis=1).astype(np.float32)
                fr *= win * WINDOW_COMPENSATION
                if inst in mono:
                    fr *= 0.5
                for i in range(m):
                    p = (a + i) * HOP
                    if inst in mono:
                        dst[p:p + FRAME] += fr[i]
                    else:
                        dst[p:p + FRAME, c] += fr[i]
            del zm
        del z, total_power
        if progress:
            progress((s + 1) / n_seg)
    return {inst: np.ascontiguousarray(out.pop(inst)[FRAME:FRAME + n]) for inst in list(keep)}


def describe() -> dict:
    return {"name": "spleeter:4stems", "license": LICENSE_NOTE, "url": MODEL_URL, "sha256": MODEL_SHA256}
