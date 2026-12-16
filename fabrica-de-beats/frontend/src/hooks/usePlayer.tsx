import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { referenceApi, studioApi } from "../services/api";
import { errorMessage } from "../utils/errors";

interface PlayerState { key: string | null; playing: boolean; loading: boolean; time: number; duration: number; loop: boolean; volume: number; error: string | null }
export interface PlayerApi extends PlayerState {
  toggleBox(boxId: string, version: number): Promise<void>;
  playPreview(ref: string, pitch?: number): Promise<void>;
  togglePart(boxId: string, group: string, version: number): Promise<void>;
  toggleReference(refId: string): Promise<void>;
  stop(): void;
  setLoop(on: boolean): void;
  setVolume(v: number): void;
}
const PlayerContext = createContext<PlayerApi | null>(null);
export const boxKey = (boxId: string, version: number) => `${boxId}:${version}`;
export const partKey = (boxId: string, group: string, version: number) => `part:${boxId}:${version}:${group}`;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cache = useRef(new Map<string, string>());
  const raf = useRef(0);
  const request = useRef(0);
  const loopRef = useRef(true);
  const volumeRef = useRef(0.9);
  const [state, setState] = useState<PlayerState>({ key: null, playing: false, loading: false, time: 0, duration: 0, loop: true, volume: 0.9, error: null });

  const tick = useCallback(() => {
    const a = audioRef.current;
    if (a && !a.paused) {
      setState((s) => ({ ...s, time: a.currentTime }));
      raf.current = requestAnimationFrame(tick);
    }
  }, []);

  const audio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const a = new Audio();
      a.preload = "auto";
      a.addEventListener("ended", () => setState((s) => ({ ...s, playing: false, time: 0 })));
      audioRef.current = a;
    }
    return audioRef.current;
  }, []);

  const stop = useCallback(() => {
    request.current += 1;
    cancelAnimationFrame(raf.current);
    const a = audioRef.current;
    if (a) { a.pause(); a.currentTime = 0; }
    setState((s) => ({ ...s, key: null, playing: false, loading: false, time: 0 }));
  }, []);

  const start = useCallback(async (key: string, fetcher: () => Promise<Blob>, loop: boolean) => {
    const id = ++request.current;
    const a = audio();
    a.pause();
    cancelAnimationFrame(raf.current);
    setState((s) => ({ ...s, key, loading: true, playing: false, time: 0, error: null }));
    try {
      let url = cache.current.get(key);
      if (!url) {
        url = URL.createObjectURL(await fetcher());
        cache.current.set(key, url);
        if (cache.current.size > 16) {
          const oldest = cache.current.keys().next().value as string;
          URL.revokeObjectURL(cache.current.get(oldest) as string);
          cache.current.delete(oldest);
        }
      }
      if (id !== request.current) return; // outra reprodução foi pedida enquanto carregava
      a.src = url;
      a.loop = loop;
      a.volume = volumeRef.current;
      await a.play();
      setState((s) => ({ ...s, playing: true, loading: false, duration: Number.isFinite(a.duration) ? a.duration : 0 }));
      raf.current = requestAnimationFrame(tick);
    } catch (e) {
      if (id === request.current) setState((s) => ({ ...s, key: null, playing: false, loading: false, error: errorMessage(e) }));
    }
  }, [audio, tick]);

  const toggleBox = useCallback(async (boxId: string, version: number) => {
    const key = boxKey(boxId, version);
    if (state.key === key && (state.playing || state.loading)) { stop(); return; }
    await start(key, async () => (await studioApi.audio(boxId, version)).blob, loopRef.current);
  }, [start, stop, state.key, state.playing, state.loading]);

  const togglePart = useCallback(async (boxId: string, group: string, version: number) => {
    const key = partKey(boxId, group, version);
    if (state.key === key && (state.playing || state.loading)) { stop(); return; }
    await start(key, async () => (await studioApi.partAudio(boxId, group, version)).blob, loopRef.current);
  }, [start, stop, state.key, state.playing, state.loading]);

  const toggleReference = useCallback(async (refId: string) => {
    const key = `ref:${refId}`;
    if (state.key === key && (state.playing || state.loading)) { stop(); return; }
    await start(key, async () => (await referenceApi.audio(refId)).blob, false);
  }, [start, stop, state.key, state.playing, state.loading]);

  const playPreview = useCallback(async (ref: string, pitch?: number) => {
    await start(`preview:${ref}:${pitch ?? ""}`, async () => (await studioApi.preview(ref, pitch)).blob, false);
  }, [start]);

  const setLoop = useCallback((on: boolean) => { loopRef.current = on; if (audioRef.current) audioRef.current.loop = on; setState((s) => ({ ...s, loop: on })); }, []);
  const setVolume = useCallback((v: number) => { volumeRef.current = v; if (audioRef.current) audioRef.current.volume = v; setState((s) => ({ ...s, volume: v })); }, []);

  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    audioRef.current?.pause();
    cache.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const value = useMemo(() => ({ ...state, toggleBox, togglePart, toggleReference, playPreview, stop, setLoop, setVolume }), [state, toggleBox, togglePart, toggleReference, playPreview, stop, setLoop, setVolume]);
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer fora do PlayerProvider");
  return ctx;
}
