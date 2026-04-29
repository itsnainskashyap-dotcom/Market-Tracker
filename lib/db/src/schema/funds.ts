import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const fundsTable = pgTable(
  "funds",
  {
    id: serial("id").primaryKey(),
    fundName: text("fund_name").notNull(),
    displayName: text("display_name").notNull(),
    description: text("description"),
    fundSvgIcon: text("fund_svg_icon"),
    exchangeRateInrPerUsdt: numeric("exchange_rate_inr_per_usdt", {
      precision: 18,
      scale: 4,
    }).notNull(),
    minSellUsdt: numeric("min_sell_usdt", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    maxSellUsdt: numeric("max_sell_usdt", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    feePercentage: numeric("fee_percentage", { precision: 6, scale: 4 })
      .notNull()
      .default("0"),
    isActive: boolean("is_active").notNull().default(true),
    priority: integer("priority").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("funds_fund_name_unique").on(table.fundName)],
);

export type Fund = typeof fundsTable.$inferSelect;
export type InsertFund = typeof fundsTable.$inferInsert;
