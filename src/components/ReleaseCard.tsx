import Link from "next/link";
import { formatReleaseDate } from "@/lib/time";
import type { ReleaseCardView } from "@/lib/types";
import { Artwork } from "./Artwork";
import { DemoTag } from "./DemoTag";

export function ReleaseCard({ release, href }: { release: ReleaseCardView; href?: string }) {
  return (
    <Link href={href ?? `/releases/${release.slug}`} className="group block min-w-0">
      <div className="relative">
        <Artwork src={release.coverUrl} alt={`${release.title} cover`} />
        {release.isDemo && <DemoTag className="absolute left-0 top-0" />}
        {release.upcoming && <span className="absolute bottom-0 left-0 bg-acid px-2 py-1 text-xs font-bold text-ink">{formatReleaseDate(release.releaseLocal)}</span>}
      </div>
      <h3 className="mt-2.5 truncate text-[1.0625rem] font-medium leading-tight group-hover:text-acid">{release.title}</h3>
      <p className="truncate text-sm text-mute">{release.credit}</p>
      <p className="mt-0.5 truncate text-xs text-[#707070]">{[release.catalogNumber, release.genre].filter(Boolean).join(" / ")}</p>
    </Link>
  );
}
