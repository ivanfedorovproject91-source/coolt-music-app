"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "./ExternalLink";
import { useTelegram } from "./TelegramProvider";

type Me = { notificationsEnabled: boolean; canMessage: boolean };

export function NotifyPanel() {
  const { mode, authHeader, webApp, botUsername } = useTelegram();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const call = async (init?: RequestInit) => {
    const res = await fetch("/api/telegram/me", { ...init, headers: { Authorization: authHeader!, "Content-Type": "application/json" } });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Request failed");
    setMe(body);
  };

  useEffect(() => {
    if (authHeader) { setError(""); call().catch((e: Error) => setError(e.message)); }
  }, [authHeader]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (enabled: boolean, granted?: boolean) => {
    setError("");
    try { await call({ method: "PATCH", body: JSON.stringify({ notificationsEnabled: enabled, writeAccessGranted: granted }) }); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const toggle = () => {
    if (!me) return;
    setBusy(true);
    if (me.notificationsEnabled) return void save(false);
    // Telegram requires the user's explicit permission before a bot may write first.
    if (!me.canMessage && webApp?.isVersionAtLeast("6.9")) {
      return webApp.requestWriteAccess((granted) => {
        if (granted) void save(true, true);
        else { setBusy(false); setError("Alerts stay off because the bot is not allowed to message you."); }
      });
    }
    void save(true);
  };

  return (
    <section aria-label="Release alerts" className="bg-panel p-4">
      <h2 className="h-section">Release alerts</h2>
      {mode === "browser" ? (
        <>
          <p className="mt-1 text-sm text-mute">Open COOLT in Telegram to get a message when new music comes out.</p>
          {botUsername && <ExternalLink href={`https://t.me/${botUsername}`} className="btn btn-line mt-3">Open in Telegram</ExternalLink>}
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-mute">{me?.notificationsEnabled ? "On. You get one Telegram message per new release." : "Get one Telegram message when a new release is out."}</p>
          <button type="button" disabled={!me || busy} onClick={toggle} className={`btn mt-3 ${me?.notificationsEnabled ? "btn-line" : "btn-acid cut"}`}>
            {!me && !error ? "Loading…" : me?.notificationsEnabled ? "Turn off alerts" : "Notify me"}
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
