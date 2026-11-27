import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { platformUrlError, safeHttpsUrl } from "@/lib/platforms";
import { zonedToUtc } from "@/lib/time";
import { releaseSchema } from "@/lib/validation";
import { hashPassword, secretEquals, verifyPassword } from "@/server/crypto";
import { parseCsv } from "@/server/integrations/csv";
import { verifyInitData } from "@/server/telegram-init-data";
import { sniffAudio } from "@/server/uploads";

describe("timezones", () => {
  const iso = (v: string, tz = "Europe/Warsaw") => zonedToUtc(v, tz).toISOString();
  it("handles winter and summer offsets", () => {
    expect(iso("2026-12-04T00:00")).toBe("2026-12-03T23:00:00.000Z");
    expect(iso("2027-07-02T10:00")).toBe("2027-07-02T08:00:00.000Z");
    expect(iso("2027-07-02T10:00", "UTC")).toBe("2027-07-02T10:00:00.000Z");
  });
  it("resolves DST gap and overlap deterministically", () => {
    expect(iso("2027-03-28T02:30")).toBe("2027-03-28T01:30:00.000Z");
    expect(iso("2027-10-31T02:30")).toBe("2027-10-31T00:30:00.000Z");
  });
  it("rejects impossible dates", () => {
    expect(() => zonedToUtc("2027-02-30T10:00", "UTC")).toThrow();
    expect(() => zonedToUtc("2027-01-01T25:00", "UTC")).toThrow();
  });
});

describe("Telegram initData", () => {
  const token = "123456:test-token-not-real";
  const now = Date.parse("2026-11-27T10:00:00Z");
  const sign = (fields: Record<string, string>, key = token) => {
    const check = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join("\n");
    const secret = createHmac("sha256", "WebAppData").update(key).digest();
    return new URLSearchParams({ ...fields, hash: createHmac("sha256", secret).update(check).digest("hex") }).toString();
  };
  const fields = { auth_date: String(now / 1000 - 60), query_id: "AA", user: JSON.stringify({ id: 42, first_name: "Ola" }) };
  it("accepts a correct signature", () => expect(verifyInitData(sign(fields), token, 86400, now)?.id).toBe(42));
  it("rejects tampering, another bot, stale data and missing hash", () => {
    expect(verifyInitData(sign(fields).replace("Ola", "Eve"), token, 86400, now)).toBeNull();
    expect(verifyInitData(sign(fields, "999:other"), token, 86400, now)).toBeNull();
    expect(verifyInitData(sign({ ...fields, auth_date: String(now / 1000 - 90000) }), token, 86400, now)).toBeNull();
    expect(verifyInitData("user=%7B%22id%22%3A1%7D", token, 86400, now)).toBeNull();
    expect(verifyInitData(sign(fields), "", 86400, now)).toBeNull();
  });
});

describe("input validation", () => {
  it("only allows https and the platform's own host", () => {
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("http://beatport.com/x")).toBeNull();
    expect(safeHttpsUrl("https://user:pw@beatport.com/x")).toBeNull();
    expect(platformUrlError("BEATPORT", "https://www.beatport.com/release/x/1")).toBeNull();
    expect(platformUrlError("BEATPORT", "https://beatport.com.evil.example/x")).toBeTruthy();
    expect(platformUrlError("BEATPORT", "https://evilbeatport.com/x")).toBeTruthy();
  });
  it("requires date, cover and tracks before scheduling", () => {
    const result = releaseSchema.safeParse({ title: "x", artistId: "a", timezone: "Europe/Warsaw", status: "SCHEDULED", tracks: [], links: [] });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["releaseLocal", "tracks", "coverKey"]));
  });
  it("rejects path traversal in storage keys", () => {
    expect(releaseSchema.safeParse({ title: "x", artistId: "a", timezone: "UTC", status: "DRAFT", coverKey: "covers/../../etc/passwd", tracks: [], links: [] }).success).toBe(false);
  });
  it("detects audio by content", () => {
    expect(sniffAudio(Buffer.concat([Buffer.from("ID3"), Buffer.alloc(32)]))?.ext).toBe("mp3");
    expect(sniffAudio(Buffer.from("<html><script>alert(1)</script></html>"))).toBeNull();
  });
  it("parses quoted CSV", () => {
    expect(parseCsv('title,artist\r\n"A, ""B""\nC",D\r\n')).toEqual([{ title: 'A, "B"\nC', artist: "D" }]);
  });
});

describe("secrets", () => {
  it("hashes passwords and never matches an empty secret", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
    expect(secretEquals("", "")).toBe(false);
    expect(secretEquals("a", "a")).toBe(true);
  });
});
