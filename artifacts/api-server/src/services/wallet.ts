import {
  db,
  walletsTable,
  walletTransactionsTable,
  blockchainNetworksTable,
  notificationsTable,
  blockchainCheckLogsTable,
  type Wallet,
  type WalletTransaction,
} from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { BadRequest, NotFound } from "../lib/errors";
import { verifyTransaction } from "../blockchain";
import { getPlatformSettings } from "../lib/settings";

export async function getOrCreateWallet(userId: number): Promise<Wallet> {
  const rows = await db
    .select()
    .from(walletsTable)
    .where(eq(walletsTable.userId, userId))
    .limit(1);
  if (rows.length > 0) return rows[0];
  const inserted = await db
    .insert(walletsTable)
    .values({ userId })
    .returning();
  return inserted[0];
}

export interface RecheckWalletDepositResult {
  walletTx: WalletTransaction;
  message: string;
  apiKeyMissing: boolean;
}

export async function runWalletDepositCheck(
  walletTxId: number,
): Promise<RecheckWalletDepositResult> {
  const rows = await db
    .select()
    .from(walletTransactionsTable)
    .where(eq(walletTransactionsTable.id, walletTxId))
    .limit(1);
  if (rows.length === 0) throw new NotFound("Wallet transaction not found");
  const tx = rows[0];
  if (tx.type !== "DEPOSIT_PENDING" && tx.type !== "DEPOSIT_CONFIRMED") {
    throw new BadRequest("Not a deposit transaction");
  }
  if (!tx.txHash || !tx.networkId) {
    throw new BadRequest("Missing transaction hash or network");
  }
  if (tx.status === "CONFIRMED") {
    return {
      walletTx: tx,
      message: "Deposit already confirmed",
      apiKeyMissing: false,
    };
  }

  const networkRows = await db
    .select()
    .from(blockchainNetworksTable)
    .where(eq(blockchainNetworksTable.id, tx.networkId))
    .limit(1);
  if (networkRows.length === 0) throw new BadRequest("Network not found");
  const network = networkRows[0];
  const settings = await getPlatformSettings();

  const result = await verifyTransaction({
    chainKey: network.chainKey,
    txHash: tx.txHash,
    expectedToContract: network.tokenContractAddress,
    expectedReceiver: network.depositAddress,
    expectedAmount: tx.amountUsdt,
    amountTolerancePercent: settings.blockchainAmountTolerancePercent,
    requiredConfirmations: network.requiredConfirmations,
  });

  await db.insert(blockchainCheckLogsTable).values({
    walletTxId: tx.id,
    chainKey: network.chainKey,
    txHash: tx.txHash,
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

  const isMockBypass =
    settings.mockBlockchainVerification && !result.apiKeyMissing;
  if (!result.valid && !isMockBypass) {
    return {
      walletTx: tx,
      message: result.reason ?? "Awaiting confirmation",
      apiKeyMissing: result.apiKeyMissing,
    };
  }

  let updatedTx: WalletTransaction = tx;
  let alreadyConfirmed = false;
  await db.transaction(async (innerTx) => {
    // 1) Idempotently flip the wallet_tx from PENDING -> CONFIRMED. If 0 rows
    //    are returned, a concurrent verify already credited this deposit and
    //    we must NOT touch the wallet again.
    const flipped = await innerTx
      .update(walletTransactionsTable)
      .set({
        type: "DEPOSIT_CONFIRMED",
        status: "CONFIRMED",
      })
      .where(
        and(
          eq(walletTransactionsTable.id, tx.id),
          eq(walletTransactionsTable.status, "PENDING"),
        ),
      )
      .returning();
    if (flipped.length === 0) {
      const existing = await innerTx
        .select()
        .from(walletTransactionsTable)
        .where(eq(walletTransactionsTable.id, tx.id))
        .limit(1);
      updatedTx = existing[0] ?? tx;
      alreadyConfirmed = true;
      return;
    }
    // 2) Row-lock the wallet, then move pending -> available with SQL
    //    expressions in one atomic UPDATE. The non-negative CHECK constraint
    //    on the wallets table provides a hard backstop against any negative
    //    pending result.
    const lockedRows = await innerTx.execute(
      sql`SELECT id FROM ${walletsTable} WHERE id = ${tx.walletId} FOR UPDATE`,
    );
    if (lockedRows.rows.length === 0) throw new BadRequest("Wallet missing");
    await innerTx
      .update(walletsTable)
      .set({
        availableUsdt: sql`${walletsTable.availableUsdt} + ${tx.amountUsdt}::numeric`,
        pendingUsdt: sql`${walletsTable.pendingUsdt} - ${tx.amountUsdt}::numeric`,
        updatedAt: new Date(),
      })
      .where(eq(walletsTable.id, tx.walletId));
    // 3) Stamp the post-credit available balance on the ledger row for the
    //    user-visible "balance after" column.
    const refreshedWallet = await innerTx
      .select({ availableUsdt: walletsTable.availableUsdt })
      .from(walletsTable)
      .where(eq(walletsTable.id, tx.walletId))
      .limit(1);
    const stamped = await innerTx
      .update(walletTransactionsTable)
      .set({
        balanceAfterAvailable: refreshedWallet[0].availableUsdt,
      })
      .where(eq(walletTransactionsTable.id, tx.id))
      .returning();
    updatedTx = stamped[0];
    await innerTx.insert(notificationsTable).values({
      userId: tx.userId,
      type: "WALLET_DEPOSIT_CONFIRMED",
      title: "Deposit confirmed",
      message: `Deposit of ${tx.amountUsdt} USDT credited to your wallet`,
    });
  });
  if (alreadyConfirmed) {
    return {
      walletTx: updatedTx,
      message: "Deposit already confirmed",
      apiKeyMissing: result.apiKeyMissing,
    };
  }

  return {
    walletTx: updatedTx,
    message: isMockBypass && !result.valid
      ? "Confirmed via admin mock-verification toggle"
      : "Deposit confirmed",
    apiKeyMissing: result.apiKeyMissing,
  };
}
