"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReleaseDetailView, TrackView } from "@/lib/types";

export type PlayerRelease = Pick<ReleaseDetailView, "id" | "slug" | "title" | "coverUrl" | "tracks">;
type Status = "idle" | "loading" | "playing" | "paused" | "error";
type State = { release: PlayerRelease | null; trackId: string | null; status: Status };
type Player = State & {
  track: TrackView | null; queue: TrackView[];
  toggle: (release: PlayerRelease, trackId: string) => void;
  step: (delta: 1 | -1) => void;
  seek: (seconds: number) => void;
  close: () => void;
};
type Progress = { time: number; duration: number };

const PlayerContext = createContext<Player | null>(null);
// Time updates live in their own context so only progress bars re-render several times a second.
const ProgressContext = createContext<Progress>({ time: 0, duration: 0 });
export const usePlayer = () => { const p = useContext(PlayerContext); if (!p) throw new Error("PlayerProvider is missing"); return p; };
export const useProgress = () => useContext(ProgressContext);

/** Owns the single <audio> element, so only one stream can ever play and it survives navigation. */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<State>({ release: null, trackId: null, status: "idle" });
  const [progress, setProgress] = useState<Progress>({ time: 0, duration: 0 });
  const current = useRef(state);
  current.current = state;

  const queue = useMemo(() => state.release?.tracks.filter((t) => t.previewUrl) ?? [], [state.release]);
  const track = queue.find((t) => t.id === state.trackId) ?? null;

  const play = useCallback(() => {
    // play() must be called inside the tap handler on iOS.
    audio.current?.play().catch((error: DOMException) => {
      if (error.name === "AbortError") return;
      setState((s) => ({ ...s, status: error.name === "NotAllowedError" ? "paused" : "error" }));
    });
  }, []);

  const load = useCallback((release: PlayerRelease, next: TrackView) => {
    const el = audio.current;
    if (!el || !next.previewUrl) return;
    el.src = next.previewUrl;
    current.current = { release, trackId: next.id, status: "loading" };
    setState(current.current);
    setProgress({ time: 0, duration: next.duration ?? 0 });
    play();
  }, [play]);

  const toggle = useCallback((release: PlayerRelease, trackId: string) => {
    const el = audio.current;
    const next = release.tracks.find((t) => t.id === trackId);
    if (!el || !next?.previewUrl) return;
    if (current.current.trackId !== trackId || current.current.status === "error") load(release, next);
    else if (el.paused) play();
    else el.pause();
  }, [load, play]);

  const step = useCallback((delta: 1 | -1) => {
    const { release, trackId } = current.current;
    const list = release?.tracks.filter((t) => t.previewUrl) ?? [];
    const next = list[list.findIndex((t) => t.id === trackId) + delta];
    if (release && next) load(release, next);
  }, [load]);

  const seek = useCallback((seconds: number) => {
    const el = audio.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = Math.min(Math.max(seconds, 0), el.duration);
    setProgress((p) => ({ ...p, time: el.currentTime }));
  }, []);

  const close = useCallback(() => {
    const el = audio.current;
    if (el) { el.pause(); el.removeAttribute("src"); el.load(); }
    setState({ release: null, trackId: null, status: "idle" });
  }, []);

  useEffect(() => {
    const el = new Audio();
    el.preload = "metadata";
    audio.current = el;
    const status = (s: Status) => () => { if (el.getAttribute("src")) setState((prev) => ({ ...prev, status: s })); };
    const time = () => setProgress((p) => ({ time: el.currentTime, duration: Number.isFinite(el.duration) ? el.duration : p.duration }));
    const ended = () => {
      const { release, trackId } = current.current;
      const list = release?.tracks.filter((t) => t.previewUrl) ?? [];
      if (list[list.findIndex((t) => t.id === trackId) + 1]) step(1);
      else setState((prev) => ({ ...prev, status: "paused" }));
    };
    const handlers: [string, () => void][] = [
      ["playing", status("playing")], ["pause", () => { if (!el.ended) status("paused")(); }], ["waiting", status("loading")],
      ["error", status("error")], ["timeupdate", time], ["durationchange", time], ["ended", ended],
    ];
    handlers.forEach(([name, fn]) => el.addEventListener(name, fn));
    return () => { handlers.forEach(([name, fn]) => el.removeEventListener(name, fn)); el.pause(); el.removeAttribute("src"); };
  }, [step]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !track || !state.release) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.credit, album: state.release.title, artwork: state.release.coverUrl ? [{ src: state.release.coverUrl }] : [] });
    navigator.mediaSession.setActionHandler("play", play);
    navigator.mediaSession.setActionHandler("pause", () => audio.current?.pause());
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
  }, [track, state.release, play, step]);

  const value = useMemo<Player>(() => ({ ...state, track, queue, toggle, step, seek, close }), [state, track, queue, toggle, step, seek, close]);
  return (
    <PlayerContext.Provider value={value}>
      <ProgressContext.Provider value={progress}>{children}</ProgressContext.Provider>
    </PlayerContext.Provider>
  );
}
