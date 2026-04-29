import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { payoutMethodTypeEnum } from "./enums";

export const payoutMethodsTable = pgTable("payout_methods", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  type: payoutMethodTypeEnum("type").notNull(),
  label: text("label").notNull(),
  accountHolderName: text("account_holder_name").notNull(),
  // For BANK
  accountNumber: text("account_number"),
  ifsc: text("ifsc"),
  bankName: text("bank_name"),
  // For UPI
  upiId: text("upi_id"),
  phone: text("phone"),
  notes: text("notes"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type PayoutMethod = typeof payoutMethodsTable.$inferSelect;
export type InsertPayoutMethod = typeof payoutMethodsTable.$inferInsert;
