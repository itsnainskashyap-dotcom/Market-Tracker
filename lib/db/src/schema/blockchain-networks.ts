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
import { chainKeyEnum } from "./enums";

export const blockchainNetworksTable = pgTable(
  "blockchain_networks",
  {
    id: serial("id").primaryKey(),
    chainName: text("chain_name").notNull(),
    chainKey: chainKeyEnum("chain_key").notNull(),
    tokenSymbol: text("token_symbol").notNull().default("USDT"),
    tokenContractAddress: text("token_contract_address").notNull(),
    depositAddress: text("deposit_address").notNull(),
    requiredConfirmations: integer("required_confirmations")
      .notNull()
      .default(1),
    minDeposit: numeric("min_deposit", { precision: 24, scale: 6 })
      .notNull()
      .default("0"),
    networkFeeNote: text("network_fee_note"),
    isActive: boolean("is_active").notNull().default(true),
    explorerUrlPattern: text("explorer_url_pattern").notNull(),
    networkSvgIcon: text("network_svg_icon"),
    priority: integer("priority").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("blockchain_networks_chain_key_unique").on(table.chainKey),
  ],
);

export type BlockchainNetwork = typeof blockchainNetworksTable.$inferSelect;
export type InsertBlockchainNetwork =
  typeof blockchainNetworksTable.$inferInsert;
