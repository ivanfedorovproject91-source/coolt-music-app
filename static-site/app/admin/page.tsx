import type { Metadata } from "next";
import { AdminApp } from "./AdminApp";

// This page deliberately has no Telegram or other third-party scripts: it handles a GitHub key.
export const metadata: Metadata = { title: "Админка", robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return <AdminApp />;
}
