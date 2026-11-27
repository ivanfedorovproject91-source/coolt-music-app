"use client";

import { EmptyState } from "@/components/EmptyState";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shell pt-10">
      <EmptyState title="This page did not load" text="Check your connection and try again.">
        <button type="button" className="btn btn-acid cut" onClick={reset}>Try again</button>
      </EmptyState>
    </div>
  );
}
