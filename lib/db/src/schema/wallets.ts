import {
  pgTable,
  serial,
  integer,
  timestamp,
  numeric,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./users";

export const walletsTable = pgTable(
  "wallets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    availableUsdt: numeric("available_usdt", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    lockedUsdt: numeric("locked_usdt", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    pendingUsdt: numeric("pending_usdt", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    referralEarnedUsdt: numeric("referral_earned_usdt", {
      precision: 24,
      scale: 6,
    })
      .notNull()
      .default("0"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("wallets_user_id_unique").on(table.userId),
    // Hard DB invariants: balances may never go negative. Any code path that
    // would produce a negative balance will fail with a check_violation error
    // (no silent corruption of the ledger).
    check(
      "wallets_available_nonneg",
      sql`${table.availableUsdt} >= 0`,
    ),
    check("wallets_locked_nonneg", sql`${table.lockedUsdt} >= 0`),
    check("wallets_pending_nonneg", sql`${table.pendingUsdt} >= 0`),
    check(
      "wallets_referral_earned_nonneg",
      sql`${table.referralEarnedUsdt} >= 0`,
    ),
  ],
);

export type Wallet = typeof walletsTable.$inferSelect;
export type InsertWallet = typeof walletsTable.$inferInsert;
