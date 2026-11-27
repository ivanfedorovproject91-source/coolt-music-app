import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { NotifyPanel } from "@/components/NotifyPanel";
import { ReleaseView } from "@/components/ReleaseView";
import { getPublicRelease } from "@/server/catalog";

const load = cache((slug: string) => getPublicRelease(slug));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const release = await load((await params).slug);
  return { title: release ? `${release.credit} — ${release.title}` : "Release not found" };
}

export default async function ReleasePage({ params }: Props) {
  const release = await load((await params).slug);
  if (!release) notFound();
  return (
    <div className="shell pt-4">
      <ReleaseView release={release} />
      {release.upcoming && <div className="mt-8"><NotifyPanel /></div>}
    </div>
  );
}
