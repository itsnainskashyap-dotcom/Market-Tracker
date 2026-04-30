import { db, fundsTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

// Canonical, idempotent fund seed run on every server boot.
// We only INSERT funds that don't yet exist — never UPDATE — so admin edits
// to rates / fees / limits via the dashboard are preserved across restarts.
const CANONICAL_FUNDS = [
  {
    fundName: "rat-fund",
    displayName: "Rat Fund",
    description: "Highest rate. Premium tier with VIP-grade payouts.",
    exchangeRateInrPerUsdt: "125.00",
    minSellUsdt: "10",
    maxSellUsdt: "1000000",
    feePercentage: "0.25",
    priority: 50,
  },
  {
    fundName: "mix-fund",
    displayName: "Mix Fund",
    description: "Balanced rate with quick payout (under 30 minutes).",
    exchangeRateInrPerUsdt: "115.00",
    minSellUsdt: "10",
    maxSellUsdt: "500000",
    feePercentage: "0.50",
    priority: 40,
  },
  {
    fundName: "stock-fund",
    displayName: "Stock Fund",
    description: "Standard rate. Reliable settlement within an hour.",
    exchangeRateInrPerUsdt: "108.00",
    minSellUsdt: "10",
    maxSellUsdt: "300000",
    feePercentage: "0.50",
    priority: 30,
  },
  {
    fundName: "game-fund",
    displayName: "Game Fund",
    description: "Quick-flip pool tuned for small/frequent sells.",
    exchangeRateInrPerUsdt: "105.00",
    minSellUsdt: "5",
    maxSellUsdt: "100000",
    feePercentage: "0.75",
    priority: 20,
  },
  {
    fundName: "cash-deposit",
    displayName: "Cash Deposit",
    description: "Cash deposit pool with on-demand INR payout.",
    exchangeRateInrPerUsdt: "97.00",
    minSellUsdt: "10",
    maxSellUsdt: "200000",
    feePercentage: "1.00",
    priority: 10,
  },
] as const;

async function ensureCanonicalFunds(): Promise<void> {
  // Use atomic INSERT ... ON CONFLICT DO NOTHING (against the unique
  // index on funds.fund_name) so concurrent autoscale instance boots cannot
  // race and crash on a duplicate-key violation. RETURNING tells us which
  // rows were actually created vs. already present.
  for (const f of CANONICAL_FUNDS) {
    const inserted = await db
      .insert(fundsTable)
      .values({ ...f, isActive: true })
      .onConflictDoNothing({ target: fundsTable.fundName })
      .returning({ id: fundsTable.id });
    if (inserted.length > 0) {
      logger.info(
        { fundName: f.fundName, id: inserted[0].id },
        "bootstrap: created canonical fund",
      );
    }
  }
}

// Idempotent DB bootstrap that runs on every API server start.
// Currently ensures the Postgres sequence used by generateOrderNumber()
// exists. Drizzle's schema-push lifecycle does not yet create this object,
// so we guarantee its presence here. CREATE SEQUENCE IF NOT EXISTS is a
// no-op when the object already exists, so it is safe to run on every
// boot and across concurrent processes.
export async function bootstrapDb(): Promise<void> {
  await db.execute(
    sql`CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1 INCREMENT BY 1`,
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
  await ensureCanonicalFunds();
  logger.info(
    "DB bootstrap completed (order_number_seq + tx_hash canonicalization + canonical funds)",
  );
}
