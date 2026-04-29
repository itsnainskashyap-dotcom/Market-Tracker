import { Router, type IRouter } from "express";
import {
  db,
  walletTransactionsTable,
  blockchainNetworksTable,
  walletsTable,
  sellOrdersTable,
  txHashClaimsTable,
} from "@workspace/db";
import { desc, eq, sql } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";
import {
  BadRequest,
  Conflict,
  Forbidden,
  NotFound,
  isUniqueViolation,
} from "../lib/errors";
import { getOrCreateWallet, runWalletDepositCheck } from "../services/wallet";
import { getPlatformSettings } from "../lib/settings";
import { buildExplorerUrl } from "../services/orders";
import { canonicalizeTxHash } from "../lib/tx-hash";

const router: IRouter = Router();
router.use(requireAuth);

const depositLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const wallet = await getOrCreateWallet(userId);
    return res.json(wallet);
  }),
);

router.get(
  "/transactions",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const rows = await db
      .select({
        tx: walletTransactionsTable,
        network: {
          id: blockchainNetworksTable.id,
          chainKey: blockchainNetworksTable.chainKey,
          explorerUrlPattern: blockchainNetworksTable.explorerUrlPattern,
        },
        order: {
          id: sellOrdersTable.id,
          orderNumber: sellOrdersTable.orderNumber,
        },
      })
      .from(walletTransactionsTable)
      .leftJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, walletTransactionsTable.networkId),
      )
      .leftJoin(
        sellOrdersTable,
        eq(sellOrdersTable.id, walletTransactionsTable.relatedOrderId),
      )
      .where(eq(walletTransactionsTable.userId, userId))
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(200);
    return res.json(
      rows.map((r) => ({
        id: r.tx.id,
        userId: r.tx.userId,
        type: r.tx.type,
        status: r.tx.status,
        amountUsdt: r.tx.amountUsdt,
        balanceAfterAvailable: r.tx.balanceAfterAvailable,
        relatedOrderId: r.tx.relatedOrderId,
        relatedOrderNumber: r.order?.orderNumber ?? null,
        txHash: r.tx.txHash,
        networkChainKey: r.network?.chainKey ?? null,
        explorerTxUrl: buildExplorerUrl(
          r.network?.explorerUrlPattern,
          r.tx.txHash,
        ),
        note: r.tx.note,
        createdAt: r.tx.createdAt,
      })),
    );
  }),
);

router.post(
  "/deposits",
  depositLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const body = req.body as {
      networkId?: number;
      transactionHash?: string;
      amountUsdt?: number;
    };
    if (!body.networkId) throw new BadRequest("networkId is required");
    if (!body.transactionHash?.trim())
      throw new BadRequest("transactionHash is required");
    if (!body.amountUsdt || body.amountUsdt <= 0)
      throw new BadRequest("amountUsdt must be positive");
    const txHashCanonical = canonicalizeTxHash(body.transactionHash);
    const settings = await getPlatformSettings();
    if (body.amountUsdt < settings.minWalletDepositUsdt) {
      throw new BadRequest(
        `Minimum deposit is ${settings.minWalletDepositUsdt} USDT`,
      );
    }
    if (body.amountUsdt > settings.maxWalletDepositUsdt) {
      throw new BadRequest(
        `Maximum deposit is ${settings.maxWalletDepositUsdt} USDT`,
      );
    }
    const networkRows = await db
      .select()
      .from(blockchainNetworksTable)
      .where(eq(blockchainNetworksTable.id, body.networkId))
      .limit(1);
    if (networkRows.length === 0 || !networkRows[0].isActive) {
      throw new BadRequest("Network is not available");
    }
    // Reject reuse of tx hash anywhere (defense-in-depth; the canonical
    // claim insert below is the binding guard).
    const dupOrder = await db
      .select({ id: sellOrdersTable.id })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.transactionHash, txHashCanonical))
      .limit(1);
    if (dupOrder.length > 0) {
      throw new Conflict("This transaction hash has already been used");
    }
    const dupTx = await db
      .select({ id: walletTransactionsTable.id })
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.txHash, txHashCanonical))
      .limit(1);
    if (dupTx.length > 0) {
      throw new Conflict("This transaction hash is already submitted");
    }

    const wallet = await getOrCreateWallet(userId);
    const amountStr = body.amountUsdt.toString();
    const txHashTrimmed = txHashCanonical;
    const networkIdNum = body.networkId;
    // Atomic: claim the global tx hash, row-lock the wallet, increment pending
    // with a SQL expression, and insert the wallet_transactions row inside
    // the same transaction. If the global claim insert fails (a sell order or
    // earlier deposit already claimed this hash) the entire transaction
    // rolls back — no orphaned pending balance and no double-credit possible.
    let inserted: { id: number }[];
    try {
      inserted = await db.transaction(async (tx) => {
        await tx.insert(txHashClaimsTable).values({
          txHash: txHashTrimmed,
          networkId: networkIdNum,
          claimType: "WALLET_DEPOSIT",
          claimRefId: 0, // backfilled below
          userId,
        });
        const lockedRows = await tx.execute(
          sql`SELECT id FROM ${walletsTable} WHERE id = ${wallet.id} FOR UPDATE`,
        );
        if (lockedRows.rows.length === 0) {
          throw new BadRequest("Wallet missing");
        }
        await tx
          .update(walletsTable)
          .set({
            pendingUsdt: sql`${walletsTable.pendingUsdt} + ${amountStr}::numeric`,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id));
        const ins = await tx
          .insert(walletTransactionsTable)
          .values({
            userId,
            walletId: wallet.id,
            type: "DEPOSIT_PENDING",
            status: "PENDING",
            amountUsdt: amountStr,
            txHash: txHashTrimmed,
            networkId: networkIdNum,
            note: `Deposit submitted on ${networkRows[0].chainKey}`,
          })
          .returning();
        await tx
          .update(txHashClaimsTable)
          .set({ claimRefId: ins[0].id })
          .where(eq(txHashClaimsTable.txHash, txHashTrimmed));
        return ins;
      });
    } catch (err) {
      if (err instanceof Conflict) throw err;
      if (
        isUniqueViolation(err, "tx_hash_claims_tx_hash_unique") ||
        isUniqueViolation(err, "wallet_transactions_tx_hash_unique") ||
        isUniqueViolation(err, "sell_orders_transaction_hash_unique")
      ) {
        throw new Conflict("This transaction hash has already been used");
      }
      throw err;
    }

    // Try to verify immediately
    try {
      await runWalletDepositCheck(inserted[0].id);
    } catch (err) {
      // ignore — user can retry
    }
    const refreshed = await db
      .select()
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.id, inserted[0].id))
      .limit(1);
    return res.json(refreshed[0]);
  }),
);

router.post(
  "/deposits/:walletTxId/recheck",
  depositLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const walletTxId = Number(req.params.walletTxId);
    const rows = await db
      .select()
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.id, walletTxId))
      .limit(1);
    if (rows.length === 0) throw new NotFound("Wallet transaction not found");
    if (rows[0].userId !== userId) throw new Forbidden();
    const result = await runWalletDepositCheck(walletTxId);
    return res.json(result.walletTx);
  }),
);

export default router;
