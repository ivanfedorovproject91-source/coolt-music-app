import { PrismaPg } from "@prisma/adapter-pg";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
if (!email || password.length < 12) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters).");
  process.exit(1);
}
// Same format as src/server/crypto.ts (that module is server-only and cannot be imported here).
const salt = randomBytes(16);
const passwordHash = `scrypt$${salt.toString("base64")}$${scryptSync(password, salt, 64).toString("base64")}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const admin = await db.adminUser.upsert({ where: { email }, create: { email, passwordHash }, update: { passwordHash } });
await db.adminSession.deleteMany({ where: { adminId: admin.id } });
console.log(`Admin ready: ${email}`);
await db.$disconnect();
