import { useEffect, useRef } from "react";

/** Waveform REAL: desenha os picos medidos no áudio renderizado pelo servidor (não é decoração). */
export function Waveform({ peaks, progress, label }: { peaks: number[]; progress: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const color = getComputedStyle(canvas).getPropertyValue("--box").trim() || "#2F5BFF";
      const n = peaks.length || 1;
      const bar = w / n;
      for (let i = 0; i < n; i++) {
        const amp = Math.max(1, (peaks[i] ?? 0) * (h * 0.46));
        ctx.globalAlpha = i / n <= progress ? 1 : 0.38;
        ctx.fillStyle = color;
        ctx.fillRect(i * bar, h / 2 - amp, Math.max(bar - 0.6, 0.6), amp * 2);
      }
      ctx.globalAlpha = 1;
      if (progress > 0 && progress < 1) { ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--ink").trim() || "#101A2E"; ctx.fillRect(progress * w - 1, 0, 2, h); }
    };
    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [peaks, progress]);

  return <canvas ref={ref} className="wave" role="img" aria-label={label} />;
}
