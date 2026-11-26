export const DEFAULT_TIMEZONE = "Europe/Warsaw";
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function wallClock(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(instant).map((p) => [p.type, p.value]),
  );
  return Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!);
}

/**
 * Converts "YYYY-MM-DDTHH:mm" in an IANA zone to an absolute instant.
 * DST: a skipped local time moves forward by the gap; a repeated one resolves to the first occurrence.
 */
export function zonedToUtc(local: string, timeZone: string): Date {
  const m = LOCAL_RE.exec(local);
  if (!m) throw new Error("Invalid local date-time");
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const target = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(target);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) throw new Error("Invalid calendar date");
  const day = 86_400_000;
  const offsets = [...new Set([target - day, target + day].map((t) => wallClock(t, timeZone) - t))];
  const exact = offsets.map((o) => target - o).filter((t) => wallClock(t, timeZone) === target);
  if (exact.length) return new Date(Math.min(...exact));
  return new Date(target - Math.min(...offsets));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Formats the calendar date the label chose, independent of the viewer's timezone. */
export function formatReleaseDate(local: string | null): string {
  const m = local ? LOCAL_RE.exec(local) : null;
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "Date to be announced";
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "–:––";
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
