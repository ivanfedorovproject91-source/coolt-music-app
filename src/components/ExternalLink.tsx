"use client";

import { useTelegram } from "./TelegramProvider";

/** A real anchor (works without JS); inside Telegram it opens through the WebApp API. */
export function ExternalLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { webApp, openExternal } = useTelegram();
  return (
    <a {...rest} href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (webApp) { e.preventDefault(); openExternal(href); } }}>
      {children}
    </a>
  );
}
