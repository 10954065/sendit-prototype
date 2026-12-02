import "server-only";
import { getDb, type Database } from "@/server/db";
import { auditLogs } from "@/server/db/schema";

export interface AuditEntry {
  actorId: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  justification?: string;
  metadata?: Record<string, unknown>;
}

export async function audit(entry: AuditEntry, tx: Pick<Database, "insert"> = getDb()): Promise<void> {
  await tx.insert(auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    justification: entry.justification,
    metadata: entry.metadata,
  });
}
