import type { ReleaseCardView } from "@/lib/types";
import { ReleaseCard } from "./ReleaseCard";

export function ReleaseGrid({ releases }: { releases: ReleaseCardView[] }) {
  return <ul className="grid-releases">{releases.map((r) => <li key={r.id} className="min-w-0"><ReleaseCard release={r} /></li>)}</ul>;
}
