"use client";

import { NextIcon, PauseIcon, PlayIcon, PrevIcon } from "./icons";
import { usePlayer, type PlayerRelease } from "./PlayerProvider";
import { SeekBar } from "./SeekBar";
import { PlayButton } from "./PlayButton";

/** Player panel and tracklist for one release. */
export function AudioPlayer({ release }: { release: PlayerRelease }) {
  const player = usePlayer();
  const playable = release.tracks.filter((t) => t.previewUrl);
  const mine = player.release?.id === release.id;
  const shown = (mine && player.track) || playable[0] || null;
  const index = playable.findIndex((t) => t.id === shown?.id);
  const playing = mine && (player.status === "playing" || player.status === "loading");

  return (
    <div>
      {shown ? (
        <section aria-label="Preview player" className="bg-panel p-4">
          <p className="truncate font-medium">{shown.title}{shown.mixName && <span className="text-mute"> ({shown.mixName})</span>}</p>
          <p className="truncate text-sm text-mute" role="status">
            {mine && player.status === "error" ? <span className="text-danger">This preview could not be loaded. Check your connection and press play to retry.</span>
              : mine && player.status === "loading" ? "Loading preview…" : shown.credit}
          </p>
          <div className="mt-2"><SeekBar active={mine} fallbackDuration={shown.duration} /></div>
          <div className="mt-1 flex items-center justify-center gap-6">
            <button type="button" className="grid size-11 place-items-center disabled:text-[#444]" aria-label="Previous track" disabled={!mine || index <= 0} onClick={() => player.step(-1)}><PrevIcon /></button>
            <button type="button" className="grid size-14 place-items-center rounded-full bg-acid text-ink" aria-label={playing ? "Pause" : "Play"} onClick={() => player.toggle(release, shown.id)}>
              {playing ? <PauseIcon className="size-6" /> : <PlayIcon className="size-6" />}
            </button>
            <button type="button" className="grid size-11 place-items-center disabled:text-[#444]" aria-label="Next track" disabled={!mine || index >= playable.length - 1} onClick={() => player.step(1)}><NextIcon /></button>
          </div>
        </section>
      ) : release.tracks.length > 0 && <p className="bg-panel p-4 text-sm text-mute">Audio previews are not available for this release yet.</p>}

      <h2 className="h-section mb-1 mt-8">Tracklist</h2>
      {release.tracks.length === 0 ? <p className="text-mute">The tracklist has not been announced yet.</p> : (
        <ol>
          {release.tracks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 border-b border-line py-3">
              <span className="w-5 text-sm tabular-nums text-mute">{t.number}</span>
              <div className="min-w-0 flex-1">
                <p className={`break-words ${player.trackId === t.id ? "text-acid" : ""}`}>{t.title}{t.mixName && <span className="text-mute"> ({t.mixName})</span>}</p>
                <p className="truncate text-sm text-mute">{t.credit}</p>
              </div>
              <PlayButton release={release} trackId={t.id} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
