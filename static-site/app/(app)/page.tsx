import Link from "next/link";
import { ArtistCard } from "@/components/ArtistCard";
import { EmptyState } from "@/components/EmptyState";
import { ExternalLink } from "@/components/ExternalLink";
import { FeaturedRelease } from "@/components/FeaturedRelease";
import { Wordmark } from "@/components/Mark";
import { ReleaseGrid } from "@/components/ReleaseGrid";
import { ChannelPanel } from "@/static/components/ChannelPanel";
import { data } from "@/static/lib/data";

function Section({ title, href, linkText, children }: { title: string; href: string; linkText: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <div className="mb-4 flex items-baseline justify-between gap-4 border-t border-line pt-4"><h2 className="h-section">{title}</h2><Link href={href} className="shrink-0 py-1 text-sm text-mute hover:text-white">{linkText}</Link></div>
      {children}
    </section>
  );
}

export default function Home() {
  const released = data.releases.filter((r) => !r.upcoming);
  const upcoming = data.releases.filter((r) => r.upcoming).reverse();
  const featured = data.releases.find((r) => r.featured) ?? released[0];
  const latest = released.filter((r) => r !== featured).slice(0, 6);
  const next = upcoming.filter((r) => r !== featured);
  const artists = data.artists.filter((a) => a.featured).slice(0, 8);
  return (
    <div className="shell">
      <header className="pb-8 pt-6">
        <h1><Wordmark className="w-full max-w-md" /></h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xs font-display text-lg text-mute">{data.site.slogan}</p>
          <Link href="/releases" className="btn btn-line">Catalogue</Link>
        </div>
      </header>
      {featured ? <FeaturedRelease release={featured} /> : (
        <EmptyState title="The COOLT catalogue is coming" text="Releases will appear here soon. Until then, find the label on Beatport and Proton.">
          <div className="flex flex-wrap gap-2">{data.site.links.map((l, i) => <ExternalLink key={l.url} href={l.url} className={`btn ${i === 0 ? "btn-acid cut" : "btn-line"}`}>{l.label}</ExternalLink>)}</div>
        </EmptyState>
      )}
      {latest.length > 0 && <Section title="Latest releases" href="/releases?tab=released" linkText="All releases"><ReleaseGrid releases={latest} /></Section>}
      {next.length > 0 && <Section title="Upcoming" href="/releases?tab=upcoming" linkText="All upcoming"><ReleaseGrid releases={next} /></Section>}
      {artists.length > 0 && <Section title="Selected artists" href="/artists" linkText="All artists"><ul className="grid-releases">{artists.map((a) => <li key={a.slug} className="min-w-0"><ArtistCard artist={a} /></li>)}</ul></Section>}
      <div className="mt-14"><ChannelPanel channel={data.site.telegramChannel} /></div>
      {data.releases.length > 0 && <Link href="/releases" className="btn btn-acid cut mt-3 w-full">Explore the catalogue</Link>}
    </div>
  );
}
