import Link from "next/link";
import { formatReleaseDate } from "@/lib/time";
import type { ReleaseDetailView } from "@/lib/types";
import { Artwork } from "./Artwork";
import { DemoTag } from "./DemoTag";
import { PlayButton } from "./player/PlayButton";

export function FeaturedRelease({ release }: { release: ReleaseDetailView }) {
  const first = release.tracks.findIndex((t) => t.previewUrl);
  return (
    <section aria-label="Featured release" className="md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-end md:gap-8">
      <div className="flex gap-2">
        <Link href={`/releases/${release.slug}`} className="relative block min-w-0 flex-1">
          <Artwork src={release.coverUrl} alt={`${release.title} cover`} eager />
          {release.isDemo && <DemoTag className="absolute left-0 top-0" />}
        </Link>
        {release.catalogNumber && <span className="spine self-end">{release.catalogNumber}</span>}
      </div>
      <div className="mt-4 min-w-0">
        <p className="text-sm text-acid">{release.upcoming ? `Coming ${formatReleaseDate(release.releaseLocal)}` : "Featured release"}</p>
        <h2 className="mt-1 break-words text-[clamp(2rem,9vw,3.5rem)] font-medium leading-[0.98]">{release.title}</h2>
        <p className="mt-2 text-lg text-mute">{release.credit}</p>
        <div className="mt-5 flex items-center gap-3">
          <Link href={`/releases/${release.slug}`} className="btn btn-acid cut">View release</Link>
          {first >= 0 && <PlayButton release={release} trackId={release.tracks[first]!.id} size="lg" />}
        </div>
      </div>
    </section>
  );
}
