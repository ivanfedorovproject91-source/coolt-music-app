import type { Metadata } from "next";
import { ArtistCard } from "@/components/ArtistCard";
import { EmptyState } from "@/components/EmptyState";
import { listPublicArtists } from "@/server/catalog";

export const metadata: Metadata = { title: "Artists" };

export default async function ArtistsPage() {
  const artists = await listPublicArtists();
  return (
    <div className="shell pt-6">
      <h1 className="h-page mb-6">Artists</h1>
      {artists.length ? <ul className="grid-releases">{artists.map((a) => <li key={a.slug} className="min-w-0"><ArtistCard artist={a} /></li>)}</ul>
        : <EmptyState title="No artists yet" text="Artist profiles will appear here." />}
    </div>
  );
}
