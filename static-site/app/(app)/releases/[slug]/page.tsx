import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { ReleaseView } from "@/components/ReleaseView";
import { ChannelPanel } from "@/static/components/ChannelPanel";
import { data } from "@/static/lib/data";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
// A static export needs at least one path, so an empty catalogue gets a placeholder.
export const generateStaticParams = () => (data.releases.length ? data.releases.map((r) => ({ slug: r.slug })) : [{ slug: "none" }]);
const find = async (p: Props["params"]) => { const { slug } = await p; return data.releases.find((r) => r.slug === slug); };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await find(params);
  return { title: r ? `${r.credit} — ${r.title}` : "Release" };
}

export default async function ReleasePage({ params }: Props) {
  const release = await find(params);
  if (!release) return <div className="shell pt-10"><EmptyState title="No release here" /></div>;
  return <div className="shell pt-4"><ReleaseView release={release} />{release.upcoming && <div className="mt-8"><ChannelPanel channel={data.site.telegramChannel} /></div>}</div>;
}
