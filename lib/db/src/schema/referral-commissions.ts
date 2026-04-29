import {
  pgTable,
  serial,
  integer,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sellOrdersTable } from "./sell-orders";
import { referralCommissionStatusEnum } from "./enums";

export const referralCommissionsTable = pgTable("referral_commissions", {
  id: serial("id").primaryKey(),
  beneficiaryUserId: integer("beneficiary_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  sourceUserId: integer("source_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  sourceOrderId: integer("source_order_id")
    .notNull()
    .references(() => sellOrdersTable.id, { onDelete: "cascade" }),
  level: integer("level").notNull(),
  commissionPercent: numeric("commission_percent", {
    precision: 6,
    scale: 4,
  }).notNull(),
  sourceSoldUsdt: numeric("source_sold_usdt", {
    precision: 24,
    scale: 6,
  }).notNull(),
  commissionUsdt: numeric("commission_usdt", {
    precision: 24,
    scale: 6,
  }).notNull(),
  status: referralCommissionStatusEnum("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  creditedAt: timestamp("credited_at", { withTimezone: true }),
});

export type ReferralCommission = typeof referralCommissionsTable.$inferSelect;
export type InsertReferralCommission =
  typeof referralCommissionsTable.$inferInsert;
