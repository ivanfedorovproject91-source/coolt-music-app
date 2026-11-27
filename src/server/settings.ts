import "server-only";
import { siteSchema, type SiteSettings } from "@/lib/validation";
import { DEFAULT_TIMEZONE } from "@/lib/time";
import { db } from "./db";

export const DEFAULT_SITE: SiteSettings = {
  slogan: "Independent electronic music.",
  about: "COOLT is an independent electronic music label.",
  links: [
    { label: "Beatport", url: "https://www.beatport.com/label/coolt-records/103109" },
    { label: "Proton", url: "https://www.protonradio.com/labels/3004/coolt-records/releases" },
  ],
  contactEmail: "", timezone: DEFAULT_TIMEZONE,
};

export async function getSite(): Promise<SiteSettings> {
  const row = await db.setting.findUnique({ where: { key: "site" } });
  const parsed = siteSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT_SITE;
}
