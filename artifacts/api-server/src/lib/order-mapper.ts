import type { SellOrder, BlockchainNetwork, Fund } from "@workspace/db";
import { buildExplorerUrl } from "../services/orders";

export interface MaskedPayoutDetails {
  type: string | null;
  label: string | null;
  accountHolderName: string | null;
  accountNumberLast4: string | null;
  upiIdMasked: string | null;
  bankName: string | null;
}

export interface MappedOrder {
  id: number;
  orderNumber: string;
  userId: number;
  fundId: number;
  fundName: string;
  networkId: number | null;
  networkChainKey: string | null;
  networkChainName: string | null;
  sellAmountUsdt: string;
  exchangeRate: string;
  grossInr: string;
  feeAmountInr: string;
  finalPayoutInr: string;
  source: string;
  status: string;
  depositAddress: string | null;
  transactionHash: string | null;
  confirmations: number;
  adminNote: string | null;
  userNote: string | null;
  payoutReference: string | null;
  rejectionReason: string | null;
  explorerTxUrl: string | null;
  /** Always masked: only last4 / partial UPI shown. Use mapAdminOrder for raw. */
  payoutDetailsSnapshot: MaskedPayoutDetails | null;
  blockchainConfirmedAt: Date | null;
  adminApprovedAt: Date | null;
  createdAt: Date;
}

export interface AdminMappedOrder extends Omit<MappedOrder, "payoutDetailsSnapshot"> {
  /** Admin endpoints get the full payout details for processing payouts. */
  payoutDetailsSnapshot: unknown;
}

function last4(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  return value.length <= 4 ? `••${value}` : `••${value.slice(-4)}`;
}

function maskUpi(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const at = value.indexOf("@");
  if (at <= 0) return `••${value.slice(-2)}`;
  const local = value.slice(0, at);
  const handle = value.slice(at);
  const visible = local.length <= 2 ? local[0] ?? "" : local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(1, local.length - visible.length))}${handle}`;
}

export function maskPayoutSnapshot(snap: unknown): MaskedPayoutDetails | null {
  if (!snap || typeof snap !== "object") return null;
  const s = snap as Record<string, unknown>;
  return {
    type: typeof s["type"] === "string" ? (s["type"] as string) : null,
    label: typeof s["label"] === "string" ? (s["label"] as string) : null,
    accountHolderName:
      typeof s["accountHolderName"] === "string"
        ? (s["accountHolderName"] as string)
        : null,
    accountNumberLast4: last4(s["accountNumber"]),
    upiIdMasked: maskUpi(s["upiId"]),
    bankName: typeof s["bankName"] === "string" ? (s["bankName"] as string) : null,
  };
}

function buildBaseOrder(
  order: SellOrder,
  fund: Pick<Fund, "id" | "fundName" | "displayName"> | null,
  network: Pick<
    BlockchainNetwork,
    "id" | "chainKey" | "chainName" | "explorerUrlPattern"
  > | null,
) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    fundId: order.fundId,
    fundName: fund?.displayName ?? fund?.fundName ?? "",
    networkId: order.networkId,
    networkChainKey: network?.chainKey ?? null,
    networkChainName: network?.chainName ?? null,
    sellAmountUsdt: order.sellAmountUsdt,
    exchangeRate: order.exchangeRate,
    grossInr: order.grossInr,
    feeAmountInr: order.feeAmountInr,
    finalPayoutInr: order.finalPayoutInr,
    source: order.source,
    status: order.status,
    depositAddress: order.depositAddress,
    transactionHash: order.transactionHash,
    confirmations: order.confirmations,
    adminNote: order.adminNote,
    userNote: order.userNote,
    payoutReference: order.payoutReference,
    rejectionReason: order.rejectionReason,
    explorerTxUrl: buildExplorerUrl(
      network?.explorerUrlPattern,
      order.transactionHash,
    ),
    blockchainConfirmedAt: order.blockchainConfirmedAt,
    adminApprovedAt: order.adminApprovedAt,
    createdAt: order.createdAt,
  };
}

/** User-facing mapper: payout details are masked (never leaks full account # / UPI). */
export function mapOrder(
  order: SellOrder,
  fund: Pick<Fund, "id" | "fundName" | "displayName"> | null,
  network: Pick<
    BlockchainNetwork,
    "id" | "chainKey" | "chainName" | "explorerUrlPattern"
  > | null,
): MappedOrder {
  return {
    ...buildBaseOrder(order, fund, network),
    payoutDetailsSnapshot: maskPayoutSnapshot(order.payoutDetailsSnapshot),
  };
}

/** Admin mapper: full unmasked payout details for processing the actual payout. */
export function mapAdminOrder(
  order: SellOrder,
  fund: Pick<Fund, "id" | "fundName" | "displayName"> | null,
  network: Pick<
    BlockchainNetwork,
    "id" | "chainKey" | "chainName" | "explorerUrlPattern"
  > | null,
): AdminMappedOrder {
  return {
    ...buildBaseOrder(order, fund, network),
    payoutDetailsSnapshot: order.payoutDetailsSnapshot,
  };
}
