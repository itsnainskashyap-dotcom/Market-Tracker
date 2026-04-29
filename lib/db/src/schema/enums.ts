import { pgEnum } from "drizzle-orm/pg-core";

export const orderStatusEnum = pgEnum("order_status", [
  "DRAFT",
  "PENDING_PAYMENT",
  "TX_SUBMITTED",
  "BLOCKCHAIN_CHECKING",
  "BLOCKCHAIN_CONFIRMED",
  "PAYMENT_PROCESSING",
  "PAYMENT_APPROVED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED",
  "FAILED_VERIFICATION",
]);

export const orderSourceEnum = pgEnum("order_source", [
  "EXTERNAL_DEPOSIT",
  "INTERNAL_WALLET",
]);

export const walletTxTypeEnum = pgEnum("wallet_tx_type", [
  "DEPOSIT_PENDING",
  "DEPOSIT_CONFIRMED",
  "SELL_LOCK",
  "SELL_DEBIT",
  "SELL_RELEASE",
  "REFERRAL_COMMISSION",
  "ADMIN_ADJUSTMENT",
]);

export const walletTxStatusEnum = pgEnum("wallet_tx_status", [
  "PENDING",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
]);

export const referralCommissionStatusEnum = pgEnum(
  "referral_commission_status",
  ["PENDING", "CREDITED", "CANCELLED"],
);

export const kycStatusEnum = pgEnum("kyc_status", [
  "NOT_REQUIRED",
  "PENDING",
  "VERIFIED",
  "REJECTED",
]);

export const payoutMethodTypeEnum = pgEnum("payout_method_type", [
  "BANK",
  "UPI",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "ORDER_PLACED",
  "TX_SUBMITTED",
  "BLOCKCHAIN_CONFIRMED",
  "PAYMENT_APPROVED",
  "ORDER_REJECTED",
  "WALLET_DEPOSIT_CONFIRMED",
  "REFERRAL_COMMISSION_CREDITED",
  "GENERAL",
]);

export const chainKeyEnum = pgEnum("chain_key", [
  "TRC20",
  "ERC20",
  "BEP20",
  "POLYGON",
  "ARBITRUM",
  "OPTIMISM",
]);

export const supportTicketStatusEnum = pgEnum("support_ticket_status", [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
]);
