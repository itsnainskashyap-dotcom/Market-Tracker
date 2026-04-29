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
  // One-shot canonicalization of already-stored hashes so that the new
  // canonical-write path is consistent with historical data. All current
  // chains use hex hashes, which are case-insensitive on-chain. Running
  // LOWER() on every row is idempotent and safe to repeat across boots.
  await db.execute(
    sql`UPDATE sell_orders SET transaction_hash = LOWER(transaction_hash) WHERE transaction_hash IS NOT NULL AND transaction_hash <> LOWER(transaction_hash)`,
  );
  await db.execute(
    sql`UPDATE wallet_transactions SET tx_hash = LOWER(tx_hash) WHERE tx_hash IS NOT NULL AND tx_hash <> LOWER(tx_hash)`,
  );
  await db.execute(
    sql`UPDATE tx_hash_claims SET tx_hash = LOWER(tx_hash) WHERE tx_hash <> LOWER(tx_hash)`,
  );
  logger.info(
    "DB bootstrap completed (order_number_seq + tx_hash canonicalization)",
  );
}
