import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  numeric,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./users";
import { walletsTable } from "./wallets";
import { sellOrdersTable } from "./sell-orders";
import { blockchainNetworksTable } from "./blockchain-networks";
import { walletTxTypeEnum, walletTxStatusEnum } from "./enums";

export const walletTransactionsTable = pgTable(
  "wallet_transactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    walletId: integer("wallet_id")
      .notNull()
      .references(() => walletsTable.id, { onDelete: "cascade" }),
    type: walletTxTypeEnum("type").notNull(),
    status: walletTxStatusEnum("status").notNull().default("CONFIRMED"),
    amountUsdt: numeric("amount_usdt", { precision: 24, scale: 6 }).notNull(),
    balanceAfterAvailable: numeric("balance_after_available", {
      precision: 24,
      scale: 6,
    }),
    balanceAfterLocked: numeric("balance_after_locked", {
      precision: 24,
      scale: 6,
    }),
    relatedOrderId: integer("related_order_id").references(
      () => sellOrdersTable.id,
      { onDelete: "set null" },
    ),
    txHash: text("tx_hash"),
    networkId: integer("network_id").references(
      () => blockchainNetworksTable.id,
      { onDelete: "set null" },
    ),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // DB-level guarantee that the same on-chain tx hash is never credited twice
    // (race-safe — application precheck alone is not enough). Partial unique:
    // applies only when tx_hash is present, so internal ledger entries with no
    // hash are unaffected.
    uniqueIndex("wallet_transactions_tx_hash_unique")
      .on(table.txHash)
      .where(sql`${table.txHash} IS NOT NULL`),
  ],
);

export type WalletTransaction = typeof walletTransactionsTable.$inferSelect;
export type InsertWalletTransaction =
  typeof walletTransactionsTable.$inferInsert;
