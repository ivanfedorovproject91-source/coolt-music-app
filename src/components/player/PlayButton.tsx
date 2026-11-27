"use client";

import { PauseIcon, PlayIcon } from "./icons";
import { usePlayer, type PlayerRelease } from "./PlayerProvider";

export function PlayButton({ release, trackId, size = "md" }: { release: PlayerRelease; trackId: string; size?: "md" | "lg" }) {
  const player = usePlayer();
  const track = release.tracks.find((t) => t.id === trackId);
  const active = player.trackId === trackId;
  const playing = active && (player.status === "playing" || player.status === "loading");
  return (
    <button type="button" disabled={!track?.previewUrl} onClick={() => player.toggle(release, trackId)}
      aria-label={track?.previewUrl ? `${playing ? "Pause" : "Play"} preview of ${track.title}` : `No preview for ${track?.title}`}
      className={`grid shrink-0 place-items-center rounded-full border transition ${size === "lg" ? "size-12" : "size-11"} ${active ? "border-acid bg-acid text-ink" : "border-[#444] hover:border-white"} disabled:cursor-default disabled:border-line disabled:text-[#555] disabled:hover:border-line`}>
      {playing ? <PauseIcon /> : <PlayIcon />}
    </button>
  );
}
