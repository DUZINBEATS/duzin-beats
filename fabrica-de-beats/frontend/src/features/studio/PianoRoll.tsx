import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Note } from "../../types/api";
import { midiName } from "../../utils/format";

const ROW = 14, BEAT = 30, LABEL = 44;

interface Drag { index: number; mode: "move" | "resize"; startBeat: number; startPitch: number; orig: Note }

/** Piano Roll em canvas. Clique vazio = nova nota; arrastar = mover; borda direita = alongar; Alt/botão direito/Delete = apagar. */
export function PianoRoll({ notes, lengthBeats, grid, zoom, onChange, label }: { notes: Note[]; lengthBeats: number; grid: number; zoom: number; onChange: (n: Note[]) => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Note[]>(notes);
  const [selected, setSelected] = useState<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const changed = useRef(false);
  useEffect(() => { setDraft(notes); setSelected(null); }, [notes]);

  const range = useMemo(() => {
    const ps = notes.map((n) => n.p);
    const lo = ps.length ? Math.min(...ps) : 48, hi = ps.length ? Math.max(...ps) : 72;
    return { lo: Math.max(0, Math.min(lo - 4, 48)), hi: Math.min(127, Math.max(hi + 4, 72)) };
  }, [notes]);
  const beatW = BEAT * zoom;
  const width = LABEL + lengthBeats * beatW;
  const height = (range.hi - range.lo + 1) * ROW;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // músicas inteiras (até 160 compassos) passam do limite de canvas do navegador (~32 mil px por lado):
    // a resolução interna cai o necessário para o desenho não sumir
    const dpr = Math.min(window.devicePixelRatio || 1, 32000 / width, Math.sqrt(2.5e8 / (width * height)));
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(canvas);
    const ink = css.getPropertyValue("--ink").trim() || "#101A2E", line = css.getPropertyValue("--line").trim() || "#D5D9E0", box = css.getPropertyValue("--box").trim() || "#2F5BFF", fog = css.getPropertyValue("--fog").trim() || "#EDEFF2";
    ctx.clearRect(0, 0, width, height);
    for (let p = range.hi; p >= range.lo; p--) {
      const y = (range.hi - p) * ROW;
      const black = [1, 3, 6, 8, 10].includes(p % 12);
      ctx.fillStyle = black ? fog : "transparent"; ctx.fillRect(LABEL, y, width - LABEL, ROW);
      if (p % 12 === 0 || p === range.hi) { ctx.fillStyle = ink; ctx.globalAlpha = 0.7; ctx.font = "10px system-ui, sans-serif"; ctx.fillText(midiName(p), 4, y + ROW - 3); ctx.globalAlpha = 1; }
    }
    for (let b = 0; b <= lengthBeats; b += grid) {
      const x = LABEL + b * beatW;
      ctx.strokeStyle = line; ctx.globalAlpha = b % 4 === 0 ? 1 : b % 1 === 0 ? 0.7 : 0.35; ctx.lineWidth = b % 4 === 0 ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    draft.forEach((n, i) => {
      const x = LABEL + n.s * beatW, y = (range.hi - n.p) * ROW, w = Math.max(n.d * beatW - 1, 3);
      ctx.fillStyle = box; ctx.globalAlpha = 0.35 + 0.65 * (n.v / 127);
      ctx.fillRect(x, y + 1, w, ROW - 2);
      ctx.globalAlpha = 1;
      if (i === selected) { ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(x, y + 1, w, ROW - 2); }
    });
  }, [draft, selected, range, width, height, grid, beatW, lengthBeats]);

  const snap = (v: number) => Math.round(v / grid) * grid;
  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const beat = (e.clientX - r.left - LABEL) / beatW, pitch = range.hi - Math.floor((e.clientY - r.top) / ROW);
    return { beat, pitch: Math.max(range.lo, Math.min(range.hi, pitch)) };
  };
  const commit = (next: Note[]) => { const sorted = [...next].sort((a, b) => a.s - b.s || a.p - b.p); setDraft(sorted); onChange(sorted); };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.focus();
    const { beat, pitch } = pos(e);
    if (beat < 0) return;
    const hit = draft.findIndex((n) => n.p === pitch && beat >= n.s && beat < n.s + n.d);
    if (hit >= 0) {
      if (e.button === 2 || e.altKey) { commit(draft.filter((_, i) => i !== hit)); setSelected(null); return; }
      setSelected(hit);
      const n = draft[hit] as Note;
      drag.current = { index: hit, mode: beat > n.s + n.d - 0.2 ? "resize" : "move", startBeat: beat, startPitch: pitch, orig: n };
      changed.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (e.button === 0) {
      const s = Math.max(0, Math.min(lengthBeats - grid, snap(beat)));
      const next = [...draft, { s, d: grid, p: pitch, v: 100 }];
      commit(next);
      setSelected(next.length - 1);
    }
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const { beat, pitch } = pos(e);
    const next = draft.map((n, i) => {
      if (i !== d.index) return n;
      if (d.mode === "resize") return { ...n, d: Math.max(grid, Math.min(lengthBeats - n.s, snap(d.orig.d + beat - d.startBeat))) };
      return { ...n, s: Math.max(0, Math.min(lengthBeats - n.d, snap(d.orig.s + beat - d.startBeat))), p: Math.max(0, Math.min(127, d.orig.p + pitch - d.startPitch)) };
    });
    changed.current = true;
    setDraft(next);
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (drag.current && changed.current) onChange([...draft].sort((a, b) => a.s - b.s || a.p - b.p));
    drag.current = null;
  };
  const key = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if ((e.key === "Delete" || e.key === "Backspace") && selected !== null) { e.preventDefault(); commit(draft.filter((_, i) => i !== selected)); setSelected(null); }
  };

  return (
    <div className="roll-scroll">
      <canvas ref={ref} className="roll" tabIndex={0} role="application" aria-label={label} style={{ width, height }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onKeyDown={key} onContextMenu={(e) => e.preventDefault()} />
    </div>
  );
}
