import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { walletsTable } from "./wallets";
import { sellOrdersTable } from "./sell-orders";
import { blockchainNetworksTable } from "./blockchain-networks";
import { walletTxTypeEnum, walletTxStatusEnum } from "./enums";

export const walletTransactionsTable = pgTable("wallet_transactions", {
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
});

export type WalletTransaction = typeof walletTransactionsTable.$inferSelect;
export type InsertWalletTransaction =
  typeof walletTransactionsTable.$inferInsert;
