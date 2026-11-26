export const PLATFORMS = {
  BEATPORT: { name: "Beatport", cta: "Buy on Beatport", hosts: ["beatport.com"] },
  SPOTIFY: { name: "Spotify", cta: "Listen on Spotify", hosts: ["open.spotify.com", "spotify.link"] },
  APPLE_MUSIC: { name: "Apple Music", cta: "Listen on Apple Music", hosts: ["music.apple.com"] },
  YOUTUBE_MUSIC: { name: "YouTube Music", cta: "Listen on YouTube Music", hosts: ["music.youtube.com"] },
  SOUNDCLOUD: { name: "SoundCloud", cta: "SoundCloud", hosts: ["soundcloud.com"] },
  BANDCAMP: { name: "Bandcamp", cta: "Bandcamp", hosts: ["bandcamp.com"] },
  DEEZER: { name: "Deezer", cta: "Deezer", hosts: ["deezer.com", "deezer.page.link"] },
  TRAXSOURCE: { name: "Traxsource", cta: "Traxsource", hosts: ["traxsource.com"] },
  AMAZON_MUSIC: { name: "Amazon Music", cta: "Amazon Music", hosts: ["music.amazon.com", "music.amazon.co.uk", "music.amazon.de", "music.amazon.pl"] },
  TIDAL: { name: "TIDAL", cta: "TIDAL", hosts: ["tidal.com"] },
  RELEASE_LINK: { name: "All platforms", cta: "All platforms", hosts: null },
  OTHER: { name: "Other", cta: "Open link", hosts: null },
} as const;

export type PlatformKey = keyof typeof PLATFORMS;
export const PLATFORM_KEYS = Object.keys(PLATFORMS) as PlatformKey[];
/** Shown as full-width buttons; everything else goes under "More platforms". */
export const PRIMARY_PLATFORMS: PlatformKey[] = ["BEATPORT", "SPOTIFY", "APPLE_MUSIC", "YOUTUBE_MUSIC"];

export function safeHttpsUrl(value: string): URL | null {
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
    return u;
  } catch {
    return null;
  }
}

export function platformUrlError(platform: PlatformKey, value: string): string | null {
  const url = safeHttpsUrl(value);
  if (!url) return "Нужна полная ссылка, начинающаяся с https://";
  const hosts: readonly string[] | null = PLATFORMS[platform].hosts;
  if (hosts && !hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) {
    return `Ссылка ${PLATFORMS[platform].name} должна вести на ${hosts[0]}`;
  }
  return null;
}
