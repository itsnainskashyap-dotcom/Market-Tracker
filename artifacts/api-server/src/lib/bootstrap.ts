import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

// Idempotent DB bootstrap that runs on every API server start.
// Currently ensures the Postgres sequence used by generateOrderNumber()
// exists. Drizzle's schema-push lifecycle does not yet create this object,
// so we guarantee its presence here. CREATE SEQUENCE IF NOT EXISTS is a
// no-op when the object already exists, so it is safe to run on every
// boot and across concurrent processes.
export async function bootstrapDb(): Promise<void> {
  await db.execute(
    sql`CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1000 INCREMENT BY 1`,
  );
  logger.info("DB bootstrap completed (order_number_seq ensured)");
}
