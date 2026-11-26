import type { PlatformKey } from "./platforms";

export type ReleaseStatusKey = "DRAFT" | "SCHEDULED" | "RELEASED" | "ARCHIVED";

export type TrackView = { id: string; number: number; title: string; mixName: string | null; credit: string; duration: number | null; previewUrl: string | null };
export type LinkView = { platform: PlatformKey; url: string; label: string | null };

export type ReleaseCardView = {
  id: string; slug: string; title: string; credit: string; coverUrl: string | null;
  releaseLocal: string | null; genre: string | null; catalogNumber: string | null; upcoming: boolean; isDemo: boolean;
};

export type ReleaseDetailView = ReleaseCardView & {
  description: string; artist: { name: string; slug: string }; tracks: TrackView[]; links: LinkView[];
};

export type SocialLink = { label: string; url: string };
export type ArtistCardView = { slug: string; name: string; style: string; photoUrl: string | null; isDemo: boolean };
