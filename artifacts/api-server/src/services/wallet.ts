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
import { eq } from "drizzle-orm";
import { BadRequest, NotFound } from "../lib/errors";
import { verifyTransaction } from "../blockchain";
import { getPlatformSettings } from "../lib/settings";
import { decimalAdd } from "../lib/number";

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
  await db.transaction(async (innerTx) => {
    const wallets = await innerTx
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.id, tx.walletId))
      .limit(1);
    if (wallets.length === 0) throw new BadRequest("Wallet missing");
    const wallet = wallets[0];
    const newAvailable = decimalAdd(wallet.availableUsdt, tx.amountUsdt);
    const newPending = decimalAdd(wallet.pendingUsdt, `-${tx.amountUsdt}`);
    await innerTx
      .update(walletsTable)
      .set({
        availableUsdt: newAvailable,
        pendingUsdt: newPending,
        updatedAt: new Date(),
      })
      .where(eq(walletsTable.id, wallet.id));
    const updated = await innerTx
      .update(walletTransactionsTable)
      .set({
        type: "DEPOSIT_CONFIRMED",
        status: "CONFIRMED",
        balanceAfterAvailable: newAvailable,
      })
      .where(eq(walletTransactionsTable.id, tx.id))
      .returning();
    updatedTx = updated[0];
    await innerTx.insert(notificationsTable).values({
      userId: tx.userId,
      type: "WALLET_DEPOSIT_CONFIRMED",
      title: "Deposit confirmed",
      message: `Deposit of ${tx.amountUsdt} USDT credited to your wallet`,
    });
  });

  return {
    walletTx: updatedTx,
    message: isMockBypass && !result.valid
      ? "Confirmed via admin mock-verification toggle"
      : "Deposit confirmed",
    apiKeyMissing: result.apiKeyMissing,
  };
}
