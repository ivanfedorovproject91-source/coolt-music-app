"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";

/** Square artwork with loading, missing and failed states. */
export function Artwork({ src, alt, className = "", eager = false }: { src: string | null; alt: string; className?: string; eager?: boolean }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // The image may finish before hydration attaches onLoad.
    const img = ref.current;
    setState(img?.complete ? (img.naturalWidth ? "ok" : "error") : "loading");
  }, [src]);
  const missing = !src || state === "error";
  return (
    <div className={`relative aspect-square overflow-hidden bg-panel ${!missing && state === "loading" ? "skeleton" : ""} ${className}`}>
      {missing ? (
        <div role="img" aria-label={`${alt} (no artwork)`} className="absolute inset-0 grid place-items-center text-[#333]"><Mark className="w-3/5" /></div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={ref} src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setState("ok")} onError={() => setState("error")}
          className="absolute inset-0 size-full object-cover" />
      )}
    </div>
  );
}
