import type { Metadata } from "next";
import { ExternalLink } from "@/components/ExternalLink";
import { Mark } from "@/components/Mark";
import { ChannelPanel } from "@/static/components/ChannelPanel";
import { data } from "@/static/lib/data";

export const metadata: Metadata = { title: "About" };

export default function About() {
  const { site } = data;
  return (
    <div className="shell pt-6">
      <Mark className="w-40 text-acid" />
      <h1 className="h-page mb-5 mt-8">About COOLT</h1>
      <p className="max-w-prose whitespace-pre-line text-lg leading-relaxed text-[#d0d0d0]">{site.about}</p>
      <ul className="mt-8 border-t border-line">
        {site.links.map((l) => <li key={l.url} className="border-b border-line"><ExternalLink href={l.url} className="flex min-h-14 items-center font-display text-lg hover:text-acid">{l.label}</ExternalLink></li>)}
        {site.contactEmail && <li className="border-b border-line"><a href={`mailto:${site.contactEmail}`} className="flex min-h-14 items-center break-all font-display text-lg hover:text-acid">{site.contactEmail}</a></li>}
      </ul>
      <div className="mt-8"><ChannelPanel channel={site.telegramChannel} /></div>
    </div>
  );
}
