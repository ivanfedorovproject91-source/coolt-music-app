import type { Metadata } from "next";
import { Suspense } from "react";
import { data } from "@/static/lib/data";
import { Catalogue } from "./Catalogue";

export const metadata: Metadata = { title: "Releases" };

export default function ReleasesPage() {
  return <div className="shell pt-6"><h1 className="h-page mb-5">Releases</h1><Suspense fallback={<p className="text-mute">Loading…</p>}><Catalogue releases={data.releases} /></Suspense></div>;
}
