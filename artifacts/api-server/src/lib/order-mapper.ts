import type { SellOrder, BlockchainNetwork, Fund } from "@workspace/db";
import { buildExplorerUrl } from "../services/orders";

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
  payoutDetailsSnapshot: unknown;
  blockchainConfirmedAt: Date | null;
  adminApprovedAt: Date | null;
  createdAt: Date;
}

export function mapOrder(
  order: SellOrder,
  fund: Pick<Fund, "id" | "fundName" | "displayName"> | null,
  network: Pick<
    BlockchainNetwork,
    "id" | "chainKey" | "chainName" | "explorerUrlPattern"
  > | null,
): MappedOrder {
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
    payoutDetailsSnapshot: order.payoutDetailsSnapshot,
    blockchainConfirmedAt: order.blockchainConfirmedAt,
    adminApprovedAt: order.adminApprovedAt,
    createdAt: order.createdAt,
  };
}
