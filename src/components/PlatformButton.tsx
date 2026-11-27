import { PLATFORMS } from "@/lib/platforms";
import type { LinkView } from "@/lib/types";
import { ExternalLink } from "./ExternalLink";

export function PlatformButton({ link, primary = false }: { link: LinkView; primary?: boolean }) {
  const label = link.label || PLATFORMS[link.platform].cta;
  return <ExternalLink href={link.url} className={`btn w-full ${primary ? "btn-acid cut" : "btn-line"}`}>{label}</ExternalLink>;
}
