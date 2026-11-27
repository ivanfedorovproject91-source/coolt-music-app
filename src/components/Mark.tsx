// Set only by the GitHub Pages build, which is served from a sub-folder.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The linked OO from the COOLT wordmark, tinted with the current text colour. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-block aspect-[835/441] bg-current ${className}`}
      style={{ mask: `url(${BASE}/brand/coolt-mark.png) center / contain no-repeat`, WebkitMask: `url(${BASE}/brand/coolt-mark.png) center / contain no-repeat` }} />
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${BASE}/brand/coolt-logo.png`} alt="COOLT" width={1200} height={268} className={`h-auto ${className}`} />;
}
