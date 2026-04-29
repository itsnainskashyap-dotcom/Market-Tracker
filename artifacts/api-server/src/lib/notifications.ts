import { db, notificationsTable } from "@workspace/db";
import type { InsertNotification } from "@workspace/db";

export async function createNotification(
  payload: Omit<InsertNotification, "id" | "createdAt">,
): Promise<void> {
  await db.insert(notificationsTable).values(payload);
}
