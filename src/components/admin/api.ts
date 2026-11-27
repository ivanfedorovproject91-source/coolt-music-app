"use client";

export type Issue = { path: string; message: string };
export class ApiError extends Error { constructor(message: string, public issues: Issue[] = []) { super(message); } }

export async function api<T = { id: string }>(url: string, method: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: body instanceof FormData || body === undefined ? undefined : { "Content-Type": "application/json" }, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError("Нет связи с сервером. Проверьте интернет и повторите.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !url.endsWith("/login")) { window.location.href = "/admin/login"; throw new ApiError("Сессия истекла"); }
  if (!res.ok) throw new ApiError(data.error ?? (res.status === 413 ? "Файл слишком большой для сервера" : `Ошибка ${res.status}`), data.issues);
  return data as T;
}
