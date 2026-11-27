import Link from "next/link";
import { formatReleaseDate } from "@/lib/time";
import type { ReleaseDetailView } from "@/lib/types";
import { Artwork } from "./Artwork";
import { DemoTag } from "./DemoTag";
import { AudioPlayer } from "./player/AudioPlayer";
import { PlatformList } from "./PlatformList";

/** Used by the public release page and by the admin preview. */
export function ReleaseView({ release, preview = false }: { release: ReleaseDetailView; preview?: boolean }) {
  const facts: [string, string | null][] = [
    ["Label", "COOLT"], ["Release date", formatReleaseDate(release.releaseLocal)], ["Genre", release.genre], ["Catalogue no.", release.catalogNumber],
  ];
  return (
    <article className="md:grid md:grid-cols-2 md:gap-10">
      <div className="min-w-0 md:sticky md:top-4 md:self-start">
        <div className="relative">
          <Artwork src={release.coverUrl} alt={`${release.title} cover`} eager />
          {release.isDemo && <DemoTag className="absolute left-0 top-0" />}
        </div>
      </div>
      <div className="min-w-0">
        <h1 className="h-page mt-5 break-words md:mt-0">{release.title}</h1>
        <p className="mt-2 text-lg">
          {preview ? <span className="text-acid">{release.credit}</span> : <Link href={`/artists/${release.artist.slug}`} className="text-acid hover:underline">{release.credit}</Link>}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-4">
          {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <div className="mt-5">
          {release.upcoming ? <p className="border-l-2 border-acid pl-3">Out on {formatReleaseDate(release.releaseLocal)}. Previews and store links appear on release.</p>
            : <PlatformList links={release.links} mainButton={!preview} />}
        </div>
        <div className="mt-6"><AudioPlayer release={release} /></div>
        {release.description && <p className="mt-8 max-w-prose whitespace-pre-line leading-relaxed text-[#d0d0d0]">{release.description}</p>}
      </div>
    </article>
  );
}
