import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  numeric,
  uniqueIndex,
  jsonb,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { fundsTable } from "./funds";
import { blockchainNetworksTable } from "./blockchain-networks";
import { orderStatusEnum, orderSourceEnum } from "./enums";

export const sellOrdersTable = pgTable(
  "sell_orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    fundId: integer("fund_id")
      .notNull()
      .references(() => fundsTable.id, { onDelete: "restrict" }),
    networkId: integer("network_id").references(
      () => blockchainNetworksTable.id,
      { onDelete: "set null" },
    ),
    sellAmountUsdt: numeric("sell_amount_usdt", {
      precision: 24,
      scale: 6,
    }).notNull(),
    exchangeRate: numeric("exchange_rate", {
      precision: 18,
      scale: 4,
    }).notNull(),
    grossInr: numeric("gross_inr", { precision: 24, scale: 2 }).notNull(),
    feeAmountInr: numeric("fee_amount_inr", { precision: 24, scale: 2 })
      .notNull()
      .default("0"),
    finalPayoutInr: numeric("final_payout_inr", {
      precision: 24,
      scale: 2,
    }).notNull(),
    source: orderSourceEnum("source").notNull().default("EXTERNAL_DEPOSIT"),
    paymentMode: text("payment_mode"),
    payoutDetailsSnapshot: jsonb("payout_details_snapshot"),
    depositAddress: text("deposit_address"),
    transactionHash: text("transaction_hash"),
    confirmations: integer("confirmations").notNull().default(0),
    status: orderStatusEnum("status").notNull().default("PENDING_PAYMENT"),
    adminNote: text("admin_note"),
    userNote: text("user_note"),
    payoutReference: text("payout_reference"),
    payoutProofUrl: text("payout_proof_url"),
    rejectionReason: text("rejection_reason"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    blockchainConfirmedAt: timestamp("blockchain_confirmed_at", {
      withTimezone: true,
    }),
    adminApprovedAt: timestamp("admin_approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("sell_orders_order_number_unique").on(table.orderNumber),
    // Prevent duplicate transaction hash use across all orders.
    uniqueIndex("sell_orders_transaction_hash_unique").on(table.transactionHash),
  ],
);

export type SellOrder = typeof sellOrdersTable.$inferSelect;
export type InsertSellOrder = typeof sellOrdersTable.$inferInsert;
