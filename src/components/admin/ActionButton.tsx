"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";

export function ActionButton({ body, children, confirm, primary }: { body: object; children: React.ReactNode; confirm?: string; primary?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const run = async () => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true); setMessage("");
    try {
      const result = await api<{ published?: number; notifications?: { sent: number } }>("/api/admin/notifications", "POST", body);
      if (result.published !== undefined) setMessage(`Опубликовано: ${result.published}, отправлено сообщений: ${result.notifications?.sent ?? 0}`);
      router.refresh();
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  };
  return <span><button type="button" className={`btn !min-h-10 !text-xs ${primary ? "btn-acid cut" : "btn-line"}`} disabled={busy} onClick={run}>{children}</button>{message && <span role="status" className="ml-2 text-sm text-mute">{message}</span>}</span>;
}
