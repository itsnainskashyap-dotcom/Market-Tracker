import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

// Stores the direct referrer for each user. Multi-level commissions are derived
// by walking the chain (referrerId -> referrer's referrerId -> ...).
export const referralRelationsTable = pgTable(
  "referral_relations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    referrerId: integer("referrer_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    sourceIp: text("source_ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("referral_relations_user_id_unique").on(table.userId),
  ],
);

export type ReferralRelation = typeof referralRelationsTable.$inferSelect;
export type InsertReferralRelation = typeof referralRelationsTable.$inferInsert;
