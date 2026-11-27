import type { Metadata } from "next";
import { ArtistCard } from "@/components/ArtistCard";
import { EmptyState } from "@/components/EmptyState";
import { data } from "@/static/lib/data";

export const metadata: Metadata = { title: "Artists" };

export default function Artists() {
  return (
    <div className="shell pt-6">
      <h1 className="h-page mb-6">Artists</h1>
      {data.artists.length ? <ul className="grid-releases">{data.artists.map((a) => <li key={a.slug} className="min-w-0"><ArtistCard artist={a} /></li>)}</ul> : <EmptyState title="No artists yet" text="Artist profiles will appear here." />}
    </div>
  );
}
