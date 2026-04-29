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
import { eq, and, inArray, sql } from "drizzle-orm";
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

  // Guard against races with admin approve / reject / user cancel: only
  // overwrite status from a non-terminal state. If the order has already
  // been approved/rejected/cancelled, the blockchain check result is logged
  // (above) but we never regress the order state.
  const updated = await db
    .update(sellOrdersTable)
    .set({
      status: nextStatus,
      confirmations,
      blockchainConfirmedAt,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(sellOrdersTable.id, order.id),
        inArray(sellOrdersTable.status, [
          "PENDING_PAYMENT",
          "TX_SUBMITTED",
          "BLOCKCHAIN_CHECKING",
          "BLOCKCHAIN_CONFIRMED",
          "FAILED_VERIFICATION",
        ]),
      ),
    )
    .returning();

  if (updated.length === 0) {
    // Order moved to a terminal state during the check — return the latest
    // server-side row so callers see the truth.
    const latest = await loadOrderOrFail(order.id);
    return {
      order: latest,
      message: "Order state changed during blockchain check; no status update applied",
      apiKeyMissing: result.apiKeyMissing,
    };
  }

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
  let updatedOrder: SellOrder | null = null;
  let orderForCommissions: SellOrder | undefined;

  await db.transaction(async (tx) => {
    // Atomic state transition: SELECT FOR UPDATE the order, then UPDATE it
    // gated by the allowed prior states. Two concurrent approvals can no
    // longer both pass the precheck — the second one will see the new status
    // and abort cleanly.
    const lockedRows = await tx
      .select()
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.id, input.orderId))
      .for("update")
      .limit(1);
    if (lockedRows.length === 0) throw new NotFound("Order not found");
    const order = lockedRows[0];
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
    orderForCommissions = order;

    // For internal-wallet orders we lock USDT at order creation; finalize debit here.
    // The wallet update is gated by `locked_usdt >= sellAmount` so no concurrent
    // path can produce a negative balance even if the same order is processed
    // twice.
    if (order.source === "INTERNAL_WALLET") {
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, order.userId))
        .for("update")
        .limit(1);
      if (walletRows.length === 0) throw new BadRequest("Wallet not found");
      const wallet = walletRows[0];
      const updatedWallet = await tx
        .update(walletsTable)
        .set({
          lockedUsdt: sql`${walletsTable.lockedUsdt} - ${order.sellAmountUsdt}::numeric`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(walletsTable.id, wallet.id),
            sql`${walletsTable.lockedUsdt} >= ${order.sellAmountUsdt}::numeric`,
          ),
        )
        .returning();
      if (updatedWallet.length === 0) {
        throw new Conflict(
          "Wallet locked balance changed; cannot finalize debit",
        );
      }
      await tx.insert(walletTransactionsTable).values({
        userId: order.userId,
        walletId: wallet.id,
        type: "SELL_DEBIT",
        status: "CONFIRMED",
        amountUsdt: `-${order.sellAmountUsdt}`,
        balanceAfterAvailable: updatedWallet[0].availableUsdt,
        balanceAfterLocked: updatedWallet[0].lockedUsdt,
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
      .where(
        and(
          eq(sellOrdersTable.id, order.id),
          inArray(sellOrdersTable.status, [
            "BLOCKCHAIN_CONFIRMED",
            "PAYMENT_PROCESSING",
          ]),
        ),
      )
      .returning();
    if (updated.length === 0) {
      // Another concurrent approval won the race; surface a clean conflict.
      throw new Conflict("Order status changed; please reload and retry");
    }
    updatedOrder = updated[0];

    await tx.insert(notificationsTable).values({
      userId: order.userId,
      type: "PAYMENT_APPROVED",
      title: "Payment approved",
      message: `Your INR payout for order ${order.orderNumber} has been approved`,
      relatedOrderId: order.id,
    });
  });

  // Credit referral commissions outside the main txn — idempotent at DB level
  // via the (source_order_id, level) unique index + ON CONFLICT DO NOTHING.
  if (orderForCommissions) {
    await creditReferralCommissionsForOrder({
      sourceUserId: orderForCommissions.userId,
      sourceOrderId: orderForCommissions.id,
      soldUsdt: orderForCommissions.sellAmountUsdt,
    });
  }

  if (!updatedOrder) throw new Error("Order update failed");
  return updatedOrder;
}

export interface RejectOrderInput {
  orderId: number;
  rejectionReason: string;
  adminNote?: string;
}

export async function rejectOrder(input: RejectOrderInput): Promise<SellOrder> {
  let updatedOrder: SellOrder | null = null;

  await db.transaction(async (tx) => {
    const lockedRows = await tx
      .select()
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.id, input.orderId))
      .for("update")
      .limit(1);
    if (lockedRows.length === 0) throw new NotFound("Order not found");
    const order = lockedRows[0];
    if (
      order.status === "PAYMENT_APPROVED" ||
      order.status === "REJECTED" ||
      order.status === "CANCELLED"
    ) {
      throw new Conflict(`Order is already ${order.status.toLowerCase()}`);
    }

    // Release locked USDT if internal-wallet order. The conditional WHERE
    // guarantees we never drop locked_usdt below zero even under concurrent
    // releases of the same order.
    if (order.source === "INTERNAL_WALLET") {
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, order.userId))
        .for("update")
        .limit(1);
      if (walletRows.length > 0) {
        const wallet = walletRows[0];
        const updatedWallet = await tx
          .update(walletsTable)
          .set({
            lockedUsdt: sql`${walletsTable.lockedUsdt} - ${order.sellAmountUsdt}::numeric`,
            availableUsdt: sql`${walletsTable.availableUsdt} + ${order.sellAmountUsdt}::numeric`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(walletsTable.id, wallet.id),
              sql`${walletsTable.lockedUsdt} >= ${order.sellAmountUsdt}::numeric`,
            ),
          )
          .returning();
        if (updatedWallet.length === 0) {
          throw new Conflict(
            "Wallet locked balance changed; cannot release lock",
          );
        }
        await tx.insert(walletTransactionsTable).values({
          userId: order.userId,
          walletId: wallet.id,
          type: "SELL_RELEASE",
          status: "CONFIRMED",
          amountUsdt: order.sellAmountUsdt,
          balanceAfterAvailable: updatedWallet[0].availableUsdt,
          balanceAfterLocked: updatedWallet[0].lockedUsdt,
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
      .where(
        and(
          eq(sellOrdersTable.id, order.id),
          inArray(sellOrdersTable.status, [
            "PENDING_PAYMENT",
            "TX_SUBMITTED",
            "BLOCKCHAIN_CHECKING",
            "BLOCKCHAIN_CONFIRMED",
            "PAYMENT_PROCESSING",
            "FAILED_VERIFICATION",
          ]),
        ),
      )
      .returning();
    if (updated.length === 0) {
      throw new Conflict("Order status changed; please reload and retry");
    }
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
