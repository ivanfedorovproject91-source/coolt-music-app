/** Minimal GitHub Contents API client. The token is only ever sent to api.github.com. */
const REPO = process.env.NEXT_PUBLIC_REPO!;

export class GitHubError extends Error { constructor(public status: number, message: string) { super(message); } }

async function api(token: string, path: string, init?: RequestInit) {
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init, cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  }).catch(() => { throw new GitHubError(0, "Нет связи с GitHub. Проверьте интернет и повторите."); });
  if (res.ok) return res.json();
  const messages: Record<number, string> = {
    401: "Ключ не подходит или его срок истёк.",
    403: "У ключа нет прав. Нужно разрешение Contents: Read and write для этого репозитория.",
    404: "Репозиторий не найден или ключу не дан к нему доступ.",
    409: "Каталог изменился в другом месте. Нажмите «Загрузить заново» и повторите правку.",
    422: "GitHub отклонил запись. Нажмите «Загрузить заново» и повторите.",
  };
  throw new GitHubError(res.status, messages[res.status] ?? `Ошибка GitHub ${res.status}`);
}

const encode = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

export async function readCatalog<T>(token: string): Promise<{ data: T; sha: string }> {
  const file = await api(token, "/contents/content/catalog.json?ref=main");
  const bytes = Uint8Array.from(atob(file.content.replace(/\n/g, "")), (c) => c.charCodeAt(0));
  return { data: JSON.parse(new TextDecoder().decode(bytes)) as T, sha: file.sha };
}

export async function writeCatalog(token: string, data: unknown, sha: string): Promise<string> {
  const result = await api(token, "/contents/content/catalog.json", {
    method: "PUT",
    body: JSON.stringify({ message: "content: update catalogue", branch: "main", sha, content: encode(new TextEncoder().encode(`${JSON.stringify(data, null, 2)}\n`)) }),
  });
  return result.content.sha;
}

export async function uploadMedia(token: string, file: string, bytes: Uint8Array) {
  await api(token, `/contents/content/media/${file}`, { method: "PUT", body: JSON.stringify({ message: `content: upload ${file}`, branch: "main", content: encode(bytes) }) });
}

export const rawMediaUrl = (file: string) => `https://raw.githubusercontent.com/${REPO}/main/content/media/${file}`;
export const repoName = REPO;
