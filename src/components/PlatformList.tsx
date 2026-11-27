"use client";

import { useEffect, useId, useState } from "react";
import { PRIMARY_PLATFORMS } from "@/lib/platforms";
import type { LinkView } from "@/lib/types";
import { PlatformButton } from "./PlatformButton";
import { useTelegram } from "./TelegramProvider";

/** Only links that exist are rendered. */
export function PlatformList({ links, mainButton = true }: { links: LinkView[]; mainButton?: boolean }) {
  const [open, setOpen] = useState(false);
  const { webApp, openExternal } = useTelegram();
  const id = useId();
  const beatport = links.find((l) => l.platform === "BEATPORT");
  const primary = links.filter((l) => PRIMARY_PLATFORMS.includes(l.platform));
  const more = links.filter((l) => !PRIMARY_PLATFORMS.includes(l.platform));

  useEffect(() => {
    if (!webApp || !beatport || !mainButton) return;
    const click = () => openExternal(beatport.url);
    webApp.MainButton.setParams({ text: "BUY ON BEATPORT", color: "#d9f34a", text_color: "#0a0a0a" });
    webApp.MainButton.onClick(click);
    webApp.MainButton.show();
    return () => { webApp.MainButton.offClick(click); webApp.MainButton.hide(); };
  }, [webApp, beatport, openExternal, mainButton]);

  if (!links.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {primary.map((l) => <PlatformButton key={l.platform} link={l} primary={l.platform === "BEATPORT"} />)}
      {more.length > 0 && (primary.length ? (
        <>
          <button type="button" className="btn btn-line w-full" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{open ? "Fewer platforms" : "More platforms"}</button>
          <div id={id} hidden={!open} className="flex-col gap-2 [&:not([hidden])]:flex">{more.map((l) => <PlatformButton key={l.platform} link={l} />)}</div>
        </>
      ) : more.map((l) => <PlatformButton key={l.platform} link={l} />))}
    </div>
  );
}
