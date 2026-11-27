import Link from "next/link";
import { ArtistCard } from "@/components/ArtistCard";
import { EmptyState } from "@/components/EmptyState";
import { FeaturedRelease } from "@/components/FeaturedRelease";
import { Wordmark } from "@/components/Mark";
import { NotifyPanel } from "@/components/NotifyPanel";
import { ReleaseGrid } from "@/components/ReleaseGrid";
import { homeData } from "@/server/catalog";
import { getSite } from "@/server/settings";

function Section({ title, href, linkText, children }: { title: string; href?: string; linkText?: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <div className="mb-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <h2 className="h-section">{title}</h2>
        {href && <Link href={href} className="shrink-0 py-1 text-sm text-mute hover:text-white">{linkText}</Link>}
      </div>
      {children}
    </section>
  );
}

export default async function HomePage() {
  const [{ featured, latest, upcoming, artists }, site] = await Promise.all([homeData(), getSite()]);
  return (
    <div className="shell">
      <header className="pb-8 pt-6">
        <h1><Wordmark className="w-full max-w-md" /></h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xs font-display text-lg text-mute">{site.slogan}</p>
          <Link href="/releases" className="btn btn-line">Catalogue</Link>
        </div>
      </header>
      {featured ? <FeaturedRelease release={featured} /> : upcoming.length === 0 && <EmptyState title="First releases are on the way" text="The catalogue is empty for now. Turn on alerts and we will tell you when music lands." />}
      {latest.length > 0 && <Section title="Latest releases" href="/releases?tab=released" linkText="All releases"><ReleaseGrid releases={latest} /></Section>}
      {upcoming.length > 0 && <Section title="Upcoming" href="/releases?tab=upcoming" linkText="All upcoming"><ReleaseGrid releases={upcoming} /></Section>}
      {artists.length > 0 && (
        <Section title="Selected artists" href="/artists" linkText="All artists">
          <ul className="grid-releases">{artists.map((a) => <li key={a.slug} className="min-w-0"><ArtistCard artist={a} /></li>)}</ul>
        </Section>
      )}
      <div className="mt-14"><NotifyPanel /></div>
      <Link href="/releases" className="btn btn-acid cut mt-3 w-full">Explore the catalogue</Link>
    </div>
  );
}
