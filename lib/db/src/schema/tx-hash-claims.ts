import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { blockchainNetworksTable } from "./blockchain-networks";

// Single canonical claim table that prevents the same on-chain transaction
// hash from being reused across both wallet deposits and external sell
// orders. Both flows insert into this table inside their writing
// transaction; the unique index on tx_hash makes any second claim fail
// with a duplicate-key error which is mapped to a 409 Conflict by the
// caller. The per-table unique indexes on wallet_transactions.tx_hash and
// sell_orders.transaction_hash remain in place as defense in depth.
export const txHashClaimsTable = pgTable(
  "tx_hash_claims",
  {
    id: serial("id").primaryKey(),
    txHash: text("tx_hash").notNull(),
    networkId: integer("network_id")
      .notNull()
      .references(() => blockchainNetworksTable.id),
    claimType: text("claim_type").notNull(), // 'WALLET_DEPOSIT' | 'SELL_ORDER'
    claimRefId: integer("claim_ref_id").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tx_hash_claims_tx_hash_unique").on(table.txHash),
  ],
);

export type TxHashClaim = typeof txHashClaimsTable.$inferSelect;
export type InsertTxHashClaim = typeof txHashClaimsTable.$inferInsert;
