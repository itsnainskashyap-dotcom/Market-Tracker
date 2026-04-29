import {
  pgTable,
  serial,
  integer,
  timestamp,
  numeric,
  uniqueIndex,
} from "drizzle-orm/pg-core";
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
  (table) => [uniqueIndex("wallets_user_id_unique").on(table.userId)],
);

export type Wallet = typeof walletsTable.$inferSelect;
export type InsertWallet = typeof walletsTable.$inferInsert;
