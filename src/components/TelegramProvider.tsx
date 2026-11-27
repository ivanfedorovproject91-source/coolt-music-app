"use client";

import Script from "next/script";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type Button = { setParams(p: { text?: string; color?: string; text_color?: string }): void; show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
export type WebApp = {
  initData: string; initDataUnsafe: { start_param?: string }; platform: string; version: string;
  ready(): void; expand(): void; isVersionAtLeast(v: string): boolean;
  setHeaderColor(c: string): void; setBackgroundColor(c: string): void; setBottomBarColor?(c: string): void;
  openLink(url: string): void; openTelegramLink(url: string): void;
  requestWriteAccess(cb: (granted: boolean) => void): void;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  MainButton: Button;
};
declare global { interface Window { Telegram?: { WebApp: WebApp } } }

type Mode = "loading" | "telegram" | "demo" | "browser";
type Ctx = { mode: Mode; webApp: WebApp | null; botUsername: string; authHeader: string | null; openExternal: (url: string) => void };
const TelegramContext = createContext<Ctx>({ mode: "browser", webApp: null, botUsername: "", authHeader: null, openExternal: (u) => window.open(u, "_blank", "noopener,noreferrer") });
export const useTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children, demoMode, botUsername }: { children: React.ReactNode; demoMode: boolean; botUsername: string }) {
  const [webApp, setWebApp] = useState<WebApp | null>(null);
  const [settled, setSettled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const depth = useRef(0);
  const lastPath = useRef(pathname);

  const init = useCallback(() => {
    const app = window.Telegram?.WebApp;
    setSettled(true);
    // The SDK also loads in ordinary browsers; initData is only present inside Telegram.
    if (!app?.initData) return;
    app.ready();
    app.expand();
    if (app.isVersionAtLeast("6.1")) { app.setHeaderColor("#0a0a0a"); app.setBackgroundColor("#0a0a0a"); }
    if (app.isVersionAtLeast("7.10")) app.setBottomBarColor?.("#0a0a0a");
    setWebApp(app);
    const start = app.initDataUnsafe.start_param;
    if (start && /^[a-z0-9-]{1,80}$/.test(start) && !sessionStorageFlag("coolt-start")) {
      // push, not replace: Back must return to Home instead of leaving the app.
      router.push(`/releases/${start}`);
    }
  }, [router]);

  useEffect(() => { const t = setTimeout(() => setSettled(true), 4000); return () => clearTimeout(t); }, []);
  useEffect(() => { if (window.Telegram) init(); }, [init]);

  useEffect(() => {
    if (lastPath.current !== pathname) { depth.current += 1; lastPath.current = pathname; }
  }, [pathname]);

  useEffect(() => {
    if (!webApp?.isVersionAtLeast("6.1")) return;
    if (pathname === "/") { webApp.BackButton.hide(); return; }
    const back = () => {
      if (depth.current > 0) { depth.current -= 2; router.back(); }
      else router.push(pathname.split("/").slice(0, -1).join("/") || "/");
    };
    webApp.BackButton.onClick(back);
    webApp.BackButton.show();
    return () => webApp.BackButton.offClick(back);
  }, [webApp, pathname, router]);

  const value = useMemo<Ctx>(() => ({
    mode: webApp ? "telegram" : !settled ? "loading" : demoMode ? "demo" : "browser",
    webApp, botUsername,
    authHeader: webApp ? `tma ${webApp.initData}` : demoMode && settled ? "demo" : null,
    openExternal: (url) => (webApp ? webApp.openLink(url) : void window.open(url, "_blank", "noopener,noreferrer")),
  }), [webApp, settled, demoMode, botUsername]);

  return (
    <TelegramContext.Provider value={value}>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onReady={init} onError={() => setSettled(true)} />
      {value.mode === "demo" && <div className="shell pt-2 text-xs text-acid">Demo mode: running outside Telegram</div>}
      {children}
    </TelegramContext.Provider>
  );
}

function sessionStorageFlag(key: string): boolean {
  try {
    const seen = sessionStorage.getItem(key) === "1";
    sessionStorage.setItem(key, "1");
    return seen;
  } catch {
    return false;
  }
}
