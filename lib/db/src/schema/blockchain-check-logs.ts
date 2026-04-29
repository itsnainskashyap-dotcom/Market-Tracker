import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  timestamp,
  numeric,
  jsonb,
} from "drizzle-orm/pg-core";
import { sellOrdersTable } from "./sell-orders";
import { walletTransactionsTable } from "./wallet-transactions";
import { chainKeyEnum } from "./enums";

export const blockchainCheckLogsTable = pgTable("blockchain_check_logs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => sellOrdersTable.id, {
    onDelete: "set null",
  }),
  walletTxId: integer("wallet_tx_id").references(
    () => walletTransactionsTable.id,
    { onDelete: "set null" },
  ),
  chainKey: chainKeyEnum("chain_key").notNull(),
  txHash: text("tx_hash").notNull(),
  found: boolean("found").notNull().default(false),
  valid: boolean("valid").notNull().default(false),
  amount: numeric("amount", { precision: 24, scale: 6 }),
  receiver: text("receiver"),
  sender: text("sender"),
  confirmations: integer("confirmations"),
  blockNumber: text("block_number"),
  tokenContract: text("token_contract"),
  reason: text("reason"),
  rawResponse: jsonb("raw_response"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type BlockchainCheckLog = typeof blockchainCheckLogsTable.$inferSelect;
export type InsertBlockchainCheckLog =
  typeof blockchainCheckLogsTable.$inferInsert;
