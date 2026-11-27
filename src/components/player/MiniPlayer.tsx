"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Artwork } from "../Artwork";
import { CloseIcon, PauseIcon, PlayIcon } from "./icons";
import { usePlayer, useProgress } from "./PlayerProvider";

export function MiniPlayer() {
  const player = usePlayer();
  const { time, duration } = useProgress();
  const pathname = usePathname();
  const { release, track } = player;
  // The release page already shows the full player for its own release.
  const visible = !!release && !!track && pathname !== `/releases/${release.slug}`;
  useEffect(() => { document.documentElement.style.setProperty("--player-h", visible ? "60px" : "0px"); }, [visible]);
  const playing = player.status === "playing" || player.status === "loading";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.2 }}
          data-testid="mini-player" className="fixed inset-x-0 z-30 bg-panel" style={{ bottom: "calc(var(--nav-h) + var(--safe-bottom))" }}>
          <div className="h-0.5 bg-line"><div className="h-full bg-acid" style={{ width: `${duration ? (time / duration) * 100 : 0}%` }} /></div>
          <div className="shell flex h-[58px] items-center gap-3">
            <Link href={`/releases/${release.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Artwork src={release.coverUrl} alt="" className="size-11 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{track.title}</span>
                <span className={`block truncate text-xs ${player.status === "error" ? "text-danger" : "text-mute"}`}>{player.status === "error" ? "Preview failed to load" : track.credit}</span>
              </span>
            </Link>
            <button type="button" className="grid size-11 place-items-center text-acid" aria-label={playing ? "Pause" : "Play"} onClick={() => player.toggle(release, track.id)}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
            <button type="button" className="grid size-11 place-items-center text-mute" aria-label="Close player" onClick={player.close}><CloseIcon className="size-4" /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
