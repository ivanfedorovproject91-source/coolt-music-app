"use client";

import { formatDuration } from "@/lib/time";
import { usePlayer, useProgress } from "./PlayerProvider";

export function SeekBar({ active = true, fallbackDuration = null }: { active?: boolean; fallbackDuration?: number | null }) {
  const { seek } = usePlayer();
  const progress = useProgress();
  const time = active ? progress.time : 0;
  const duration = active ? progress.duration : (fallbackDuration ?? 0);
  const percent = duration > 0 ? Math.min((time / duration) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-3 text-xs tabular-nums text-mute">
      <span className="w-9" data-testid="player-time">{formatDuration(time)}</span>
      <input type="range" className="seek" min={0} max={duration || 1} step={0.1} value={Math.min(time, duration || 1)} disabled={!active || !duration}
        onChange={(e) => seek(Number(e.target.value))} aria-label="Seek" aria-valuetext={`${formatDuration(time)} of ${formatDuration(duration)}`}
        style={{ "--p": `${percent}%` } as React.CSSProperties} />
      <span className="w-9 text-right" data-testid="player-duration">{formatDuration(duration || null)}</span>
    </div>
  );
}
