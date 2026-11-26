import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export function audit(actor: string, action: string, entity: string, entityId?: string, meta: Prisma.InputJsonValue = {}) {
  return db.auditLog.create({ data: { actor, action, entity, entityId, meta } });
}
