import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <main className="shell pt-16">
      <EmptyState title="Page not found" text="It may have been moved, or the release is not public.">
        <Link href="/releases" className="btn btn-acid cut">Browse releases</Link>
      </EmptyState>
    </main>
  );
}
