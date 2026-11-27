import Link from "next/link";
import type { ArtistCardView } from "@/lib/types";
import { Artwork } from "./Artwork";
import { DemoTag } from "./DemoTag";

export function ArtistCard({ artist }: { artist: ArtistCardView }) {
  return (
    <Link href={`/artists/${artist.slug}`} className="group block min-w-0">
      <div className="relative">
        <Artwork src={artist.photoUrl} alt={artist.name} className="grayscale transition group-hover:grayscale-0" />
        {artist.isDemo && <DemoTag className="absolute left-0 top-0" />}
      </div>
      <h3 className="mt-2.5 truncate text-[1.0625rem] font-medium group-hover:text-acid">{artist.name}</h3>
      <p className="truncate text-sm text-mute">{artist.style}</p>
    </Link>
  );
}
