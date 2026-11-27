"use client";

import { useState } from "react";
import { api } from "./api";
import { Label } from "./ui";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/admin/login", "POST", { email: form.get("email"), password: form.get("password") });
      window.location.href = "/admin";
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <form method="post" onSubmit={submit} className="mt-8 space-y-4">
      <Label text="Email"><input className="field" name="email" type="email" autoComplete="username" required /></Label>
      <Label text="Пароль"><input className="field" name="password" type="password" autoComplete="current-password" required /></Label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button className="btn btn-acid cut w-full" disabled={busy}>{busy ? "Входим…" : "Войти"}</button>
    </form>
  );
}
