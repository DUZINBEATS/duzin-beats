"""Gera os arquivos SVG do logotipo da Fábrica de Beats (texto convertido em CURVAS: não depende de fonte instalada).

Uso: python make_logo.py CAMINHO/Poppins-Bold.ttf [pasta_saida]
A fonte Poppins Bold (SIL Open Font License) é usada só para desenhar as letras; o SVG final é vetor puro.
"""
from __future__ import annotations

import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

INK, FOG = "#101A2E", "#E8ECF5"
BOX = ["#2F5BFF", "#F2B705", "#E5387A", "#13A37F"]  # as quatro cores das Beat Boxes
TOPS = [64, 44, 54, 30]  # alturas diferentes: telhado de fábrica (dente de serra) e barras de equalizador


def mark(x: float = 0, y: float = 0, dark: bool = False) -> str:
    badge = f'<rect x="4" y="4" width="120" height="120" rx="26" fill="{"#16233B" if dark else INK}"' + (' stroke="#3A4A6B" stroke-width="2"/>' if dark else "/>")
    bars = []
    for i, (color, top) in enumerate(zip(BOX, TOPS)):
        bx = 15 + 26 * i
        pts = f"{bx + 2},{top + 14} {bx + 18},{top + 2} {bx + 18},98 {bx + 2},98"
        bars.append(f'<polygon points="{pts}" fill="{color}" stroke="{color}" stroke-width="4" stroke-linejoin="round"/>')
    floor = f'<rect x="15" y="105" width="98" height="5" rx="2.5" fill="{FOG}"/>'
    return f'<g transform="translate({x} {y})">{badge}{"".join(bars)}{floor}</g>'


class Outliner:
    def __init__(self, font_path: str) -> None:
        self.font = TTFont(font_path)
        self.glyphs = self.font.getGlyphSet()
        self.cmap = self.font.getBestCmap()
        self.upm = self.font["head"].unitsPerEm
        self.hmtx = self.font["hmtx"]

    def path(self, text: str, size: float, x: float, baseline: float, tracking: float = 0.0) -> tuple[str, float]:
        scale, cursor, parts = size / self.upm, x, []
        for ch in text:
            name = self.cmap[ord(ch)]
            pen = SVGPathPen(self.glyphs)
            self.glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, cursor, baseline)))
            parts.append(pen.getCommands())
            cursor += self.hmtx[name][0] * scale + tracking * size
        return " ".join(p for p in parts if p), cursor - x


def build(font_path: str, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    o = Outliner(font_path)
    l1, w1 = o.path("Fábrica", 54, 152, 56, -0.012)
    l2, w2 = o.path("de Beats", 54, 152, 112, -0.012)
    width = int(152 + max(w1, w2) + 8)
    for name, fg, dark in (("logo-horizontal.svg", INK, False), ("logo-horizontal-dark.svg", FOG, True)):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 128" width="{width}" height="128" role="img" aria-label="Fábrica de Beats">'
               f'<title>Fábrica de Beats</title>{mark(0, 0, dark)}<path d="{l1}" fill="{fg}"/><path d="{l2}" fill="{fg}"/></svg>')
        (out / name).write_text(svg, encoding="utf-8")
    symbol = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Fábrica de Beats"><title>Fábrica de Beats</title>{mark()}</svg>'
    (out / "logo-mark.svg").write_text(symbol, encoding="utf-8")
    # versão para ícone/favicon: o selo ocupa todo o quadrado (cantos arredondados maiores)
    (out / "favicon.svg").write_text(symbol.replace('rx="26"', 'rx="30"').replace('width="128" height="128" role', 'width="64" height="64" role'), encoding="utf-8")
    print("SVGs gerados em", out, f"(largura do logotipo horizontal: {width})")


if __name__ == "__main__":
    build(sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "."))
