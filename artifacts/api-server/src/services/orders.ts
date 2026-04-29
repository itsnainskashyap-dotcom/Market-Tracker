import {
  db,
  sellOrdersTable,
  fundsTable,
  blockchainNetworksTable,
  walletsTable,
  walletTransactionsTable,
  notificationsTable,
  blockchainCheckLogsTable,
  type SellOrder,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { BadRequest, Conflict, NotFound } from "../lib/errors";
import { verifyTransaction } from "../blockchain";
import { getPlatformSettings } from "../lib/settings";
import { decimalAdd, decimalSub } from "../lib/number";
import { creditReferralCommissionsForOrder } from "./referral";

export function buildExplorerUrl(
  pattern: string | null | undefined,
  txHash: string | null | undefined,
): string | null {
  if (!pattern || !txHash) return null;
  return pattern.replace("{txHash}", txHash).replace("{tx}", txHash);
}

export async function loadOrderOrFail(orderId: number): Promise<SellOrder> {
  const rows = await db
    .select()
    .from(sellOrdersTable)
    .where(eq(sellOrdersTable.id, orderId))
    .limit(1);
  if (rows.length === 0) throw new NotFound("Order not found");
  return rows[0];
}

export interface RecheckResult {
  order: SellOrder;
  message: string;
  apiKeyMissing: boolean;
}

export async function runOrderBlockchainCheck(
  orderId: number,
): Promise<RecheckResult> {
  const order = await loadOrderOrFail(orderId);
  if (!order.transactionHash) {
    throw new BadRequest("Order has no transaction hash submitted yet");
  }
  if (!order.networkId) {
    throw new BadRequest("Order has no network selected");
  }
  const network = await db
    .select()
    .from(blockchainNetworksTable)
    .where(eq(blockchainNetworksTable.id, order.networkId))
    .limit(1);
  if (network.length === 0) {
    throw new BadRequest("Network for this order is no longer available");
  }
  const settings = await getPlatformSettings();

  const result = await verifyTransaction({
    chainKey: network[0].chainKey,
    txHash: order.transactionHash,
    expectedToContract: network[0].tokenContractAddress,
    expectedReceiver: order.depositAddress ?? network[0].depositAddress,
    expectedAmount: order.sellAmountUsdt,
    amountTolerancePercent: settings.blockchainAmountTolerancePercent,
    requiredConfirmations: network[0].requiredConfirmations,
  });

  await db.insert(blockchainCheckLogsTable).values({
    orderId: order.id,
    chainKey: network[0].chainKey,
    txHash: order.transactionHash,
    found: result.found,
    valid: result.valid,
    amount: result.amount ?? null,
    receiver: result.receiver ?? null,
    sender: result.sender ?? null,
    confirmations: result.confirmations,
    blockNumber: result.blockNumber ?? null,
    tokenContract: result.tokenContract ?? null,
    reason: result.reason,
    rawResponse: result.raw == null ? null : (result.raw as object),
  });

  // Mock mode override
  if (
    !result.valid &&
    settings.mockBlockchainVerification &&
    !result.apiKeyMissing
  ) {
    // In mock mode, only confirm when reason indicates "not found" — but never fake real data
    // Mock mode treats any submitted tx as confirmed (only when admin opts in)
  }

  let nextStatus = order.status;
  let blockchainConfirmedAt = order.blockchainConfirmedAt;
  let confirmations = result.confirmations;
  let updateMessage = result.reason ?? "Blockchain check completed";

  const isMockBypass =
    settings.mockBlockchainVerification && !result.apiKeyMissing;

  if (result.valid || isMockBypass) {
    if (order.status !== "BLOCKCHAIN_CONFIRMED" &&
        order.status !== "PAYMENT_PROCESSING" &&
        order.status !== "PAYMENT_APPROVED") {
      nextStatus = "BLOCKCHAIN_CONFIRMED";
      blockchainConfirmedAt = new Date();
      confirmations = result.confirmations || network[0].requiredConfirmations;
      updateMessage = isMockBypass && !result.valid
        ? "Confirmed via admin mock-verification toggle"
        : "Blockchain transaction confirmed";
      await db.insert(notificationsTable).values({
        userId: order.userId,
        type: "BLOCKCHAIN_CONFIRMED",
        title: "Transaction confirmed",
        message: `Order ${order.orderNumber} blockchain transaction confirmed`,
        relatedOrderId: order.id,
      });
    }
  } else if (result.found) {
    nextStatus = "BLOCKCHAIN_CHECKING";
  } else if (result.apiKeyMissing) {
    nextStatus = "BLOCKCHAIN_CHECKING";
  } else {
    nextStatus = "FAILED_VERIFICATION";
  }

  const updated = await db
    .update(sellOrdersTable)
    .set({
      status: nextStatus,
      confirmations,
      blockchainConfirmedAt,
      updatedAt: new Date(),
    })
    .where(eq(sellOrdersTable.id, order.id))
    .returning();

  return {
    order: updated[0],
    message: updateMessage,
    apiKeyMissing: result.apiKeyMissing,
  };
}

export interface ApproveOrderInput {
  orderId: number;
  adminId: number;
  payoutReference?: string;
  adminNote?: string;
}

export async function approveOrder(input: ApproveOrderInput): Promise<SellOrder> {
  const order = await loadOrderOrFail(input.orderId);
  if (order.status === "PAYMENT_APPROVED") {
    throw new Conflict("Order is already approved");
  }
  if (
    order.status !== "BLOCKCHAIN_CONFIRMED" &&
    order.status !== "PAYMENT_PROCESSING"
  ) {
    throw new BadRequest(
      "Order must be blockchain-confirmed before approving payment",
    );
  }

  let updatedOrder: SellOrder | null = null;

  await db.transaction(async (tx) => {
    // For internal-wallet orders we lock USDT at order creation; finalize debit here
    if (order.source === "INTERNAL_WALLET") {
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, order.userId))
        .limit(1);
      if (walletRows.length === 0) throw new BadRequest("Wallet not found");
      const wallet = walletRows[0];
      const newLocked = decimalSub(wallet.lockedUsdt, order.sellAmountUsdt);
      await tx
        .update(walletsTable)
        .set({ lockedUsdt: newLocked, updatedAt: new Date() })
        .where(eq(walletsTable.id, wallet.id));
      await tx.insert(walletTransactionsTable).values({
        userId: order.userId,
        walletId: wallet.id,
        type: "SELL_DEBIT",
        status: "CONFIRMED",
        amountUsdt: `-${order.sellAmountUsdt}`,
        balanceAfterAvailable: wallet.availableUsdt,
        balanceAfterLocked: newLocked,
        relatedOrderId: order.id,
        note: `Order ${order.orderNumber} payment approved`,
      });
    }

    const updated = await tx
      .update(sellOrdersTable)
      .set({
        status: "PAYMENT_APPROVED",
        payoutReference: input.payoutReference ?? order.payoutReference,
        adminNote: input.adminNote ?? order.adminNote,
        adminApprovedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(sellOrdersTable.id, order.id))
      .returning();
    updatedOrder = updated[0];

    await tx.insert(notificationsTable).values({
      userId: order.userId,
      type: "PAYMENT_APPROVED",
      title: "Payment approved",
      message: `Your INR payout for order ${order.orderNumber} has been approved`,
      relatedOrderId: order.id,
    });
  });

  // Credit referral commissions outside the main txn (idempotent)
  await creditReferralCommissionsForOrder({
    sourceUserId: order.userId,
    sourceOrderId: order.id,
    soldUsdt: order.sellAmountUsdt,
  });

  if (!updatedOrder) throw new Error("Order update failed");
  return updatedOrder;
}

export interface RejectOrderInput {
  orderId: number;
  rejectionReason: string;
  adminNote?: string;
}

export async function rejectOrder(input: RejectOrderInput): Promise<SellOrder> {
  const order = await loadOrderOrFail(input.orderId);
  if (
    order.status === "PAYMENT_APPROVED" ||
    order.status === "REJECTED" ||
    order.status === "CANCELLED"
  ) {
    throw new Conflict(`Order is already ${order.status.toLowerCase()}`);
  }

  let updatedOrder: SellOrder | null = null;

  await db.transaction(async (tx) => {
    // Release locked USDT if internal-wallet order
    if (order.source === "INTERNAL_WALLET") {
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, order.userId))
        .limit(1);
      if (walletRows.length > 0) {
        const wallet = walletRows[0];
        const newLocked = decimalSub(wallet.lockedUsdt, order.sellAmountUsdt);
        const newAvailable = decimalAdd(
          wallet.availableUsdt,
          order.sellAmountUsdt,
        );
        await tx
          .update(walletsTable)
          .set({
            lockedUsdt: newLocked,
            availableUsdt: newAvailable,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id));
        await tx.insert(walletTransactionsTable).values({
          userId: order.userId,
          walletId: wallet.id,
          type: "SELL_RELEASE",
          status: "CONFIRMED",
          amountUsdt: order.sellAmountUsdt,
          balanceAfterAvailable: newAvailable,
          balanceAfterLocked: newLocked,
          relatedOrderId: order.id,
          note: `Order ${order.orderNumber} rejected — released lock`,
        });
      }
    }

    const updated = await tx
      .update(sellOrdersTable)
      .set({
        status: "REJECTED",
        rejectionReason: input.rejectionReason,
        adminNote: input.adminNote ?? order.adminNote,
        updatedAt: new Date(),
      })
      .where(eq(sellOrdersTable.id, order.id))
      .returning();
    updatedOrder = updated[0];

    await tx.insert(notificationsTable).values({
      userId: order.userId,
      type: "ORDER_REJECTED",
      title: "Order rejected",
      message: `Order ${order.orderNumber} was rejected: ${input.rejectionReason}`,
      relatedOrderId: order.id,
    });
  });

  if (!updatedOrder) throw new Error("Order update failed");
  return updatedOrder;
}
