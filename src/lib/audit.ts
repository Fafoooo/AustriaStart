import "server-only";
import { db } from "./db";

/** Audit log. Never put personal data (names, emails, ID numbers) in `details`. */
export async function audit(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId?: string | null,
  details?: string,
): Promise<void> {
  await db.auditLog.create({
    data: { actorId, action, entityType, entityId: entityId ?? null, details: details ?? null },
  });
}
