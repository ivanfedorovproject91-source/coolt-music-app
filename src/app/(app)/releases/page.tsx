import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { FilterPanel } from "@/components/FilterPanel";
import { ReleaseGrid } from "@/components/ReleaseGrid";
import { CATALOG_TABS, filterOptions, searchReleases } from "@/server/catalog";

export const metadata: Metadata = { title: "Releases" };
const PAGE = 24;

export default async function ReleasesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const get = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");
  const page = Math.min(Math.max(parseInt(get("page")) || 1, 1), 40);
  const year = /^\d{4}$/.test(get("year")) ? Number(get("year")) : undefined;
  const tab = CATALOG_TABS.find((t) => t === get("tab")) ?? "all";
  const [{ releases, total }, options] = await Promise.all([
    searchReleases({ q: get("q"), genre: get("genre") || undefined, year, tab, sort: get("sort") === "oldest" ? "oldest" : "newest", take: page * PAGE }),
    filterOptions(),
  ]);
  const filtered = !!(get("q") || get("genre") || year || tab !== "all");
  const more = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
  more.set("page", String(page + 1));

  return (
    <div className="shell pt-6">
      <h1 className="h-page mb-5">Releases</h1>
      <FilterPanel genres={options.genres} years={options.years} />
      {releases.length ? (
        <div className="mt-3">
          <ReleaseGrid releases={releases} />
          {total > releases.length && <Link scroll={false} href={`/releases?${more}`} className="btn btn-line mt-10 w-full">Show more</Link>}
        </div>
      ) : (
        <EmptyState title={filtered ? "Nothing matches" : "The catalogue is empty"} text={filtered ? "Try another search or clear the filters." : "Releases will appear here as soon as they are published."}>
          {filtered && <a href="/releases" className="btn btn-line">Clear filters</a>}
        </EmptyState>
      )}
    </div>
  );
}
