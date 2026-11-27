import { notFound } from "next/navigation";
import { Artwork } from "@/components/Artwork";
import { DemoTag } from "@/components/DemoTag";
import { ExternalLink } from "@/components/ExternalLink";
import { ReleaseGrid } from "@/components/ReleaseGrid";
import { getPublicArtist } from "@/server/catalog";

export default async function ArtistPage({ params }: { params: Promise<{ slug: string }> }) {
  const artist = await getPublicArtist((await params).slug);
  if (!artist) notFound();
  return (
    <div className="shell pt-4">
      <div className="md:grid md:grid-cols-2 md:gap-10">
        <div className="relative"><Artwork src={artist.photoUrl} alt={artist.name} eager />{artist.isDemo && <DemoTag className="absolute left-0 top-0" />}</div>
        <div className="min-w-0">
          <h1 className="h-page mt-5 break-words md:mt-0">{artist.name}</h1>
          {artist.style && <p className="mt-2 text-acid">{artist.style}</p>}
          {artist.biography && <p className="mt-4 max-w-prose whitespace-pre-line leading-relaxed text-[#d0d0d0]">{artist.biography}</p>}
          {artist.socialLinks.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">{artist.socialLinks.map((l) => <li key={l.url}><ExternalLink href={l.url} className="btn btn-line">{l.label}</ExternalLink></li>)}</ul>
          )}
        </div>
      </div>
      <h2 className="h-section mb-4 mt-12 border-t border-line pt-4">Releases on COOLT</h2>
      {artist.releases.length ? <ReleaseGrid releases={artist.releases} /> : <p className="text-mute">No releases published yet.</p>}
    </div>
  );
}
