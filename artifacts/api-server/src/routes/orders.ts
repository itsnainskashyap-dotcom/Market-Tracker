import { Router, type IRouter } from "express";
import {
  db,
  sellOrdersTable,
  fundsTable,
  blockchainNetworksTable,
  walletsTable,
  walletTransactionsTable,
  payoutMethodsTable,
  notificationsTable,
} from "@workspace/db";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";
import { BadRequest, Conflict, Forbidden, NotFound } from "../lib/errors";
import { generateOrderNumber } from "../lib/order-numbers";
import {
  decimalAdd,
  decimalGt,
  decimalGte,
  decimalLte,
  decimalMul,
  decimalSub,
} from "../lib/number";
import { getPlatformSettings } from "../lib/settings";
import { mapOrder } from "../lib/order-mapper";
import { runOrderBlockchainCheck } from "../services/orders";

const router: IRouter = Router();
router.use(requireAuth);

const orderCreateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});
const orderTxLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const status = (req.query.status as string | undefined)?.trim();
    const search = (req.query.search as string | undefined)?.trim();
    const filters = [eq(sellOrdersTable.userId, userId)];
    if (status) filters.push(sql`${sellOrdersTable.status} = ${status}`);
    if (search) {
      filters.push(
        or(
          ilike(sellOrdersTable.orderNumber, `%${search}%`),
          ilike(sellOrdersTable.transactionHash, `%${search}%`),
        )!,
      );
    }
    const rows = await db
      .select({
        order: sellOrdersTable,
        fund: {
          id: fundsTable.id,
          fundName: fundsTable.fundName,
          displayName: fundsTable.displayName,
        },
        network: {
          id: blockchainNetworksTable.id,
          chainKey: blockchainNetworksTable.chainKey,
          chainName: blockchainNetworksTable.chainName,
          explorerUrlPattern: blockchainNetworksTable.explorerUrlPattern,
        },
      })
      .from(sellOrdersTable)
      .leftJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
      .leftJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
      )
      .where(and(...filters))
      .orderBy(desc(sellOrdersTable.createdAt))
      .limit(200);
    res.json(
      rows.map((r) =>
        mapOrder(
          r.order,
          r.fund?.id ? r.fund : null,
          r.network?.id ? r.network : null,
        ),
      ),
    );
  }),
);

router.post(
  "/",
  orderCreateLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const body = (req.body ?? {}) as {
      fundId?: number;
      sellAmountUsdt?: number;
      source?: string;
      payoutMethodId?: number | null;
      userNote?: string;
    };
    if (!body.fundId) throw new BadRequest("fundId is required");
    if (!body.source) throw new BadRequest("source is required");
    if (body.source !== "EXTERNAL_DEPOSIT" && body.source !== "INTERNAL_WALLET") {
      throw new BadRequest("source must be EXTERNAL_DEPOSIT or INTERNAL_WALLET");
    }
    if (body.sellAmountUsdt == null || body.sellAmountUsdt <= 0) {
      throw new BadRequest("sellAmountUsdt must be positive");
    }
    const fundRows = await db
      .select()
      .from(fundsTable)
      .where(eq(fundsTable.id, body.fundId))
      .limit(1);
    if (fundRows.length === 0 || !fundRows[0].isActive) {
      throw new BadRequest("Selected fund is not available");
    }
    const fund = fundRows[0];
    const sellAmount = body.sellAmountUsdt.toString();
    if (!decimalGte(sellAmount, fund.minSellUsdt)) {
      throw new BadRequest(`Minimum sell amount is ${fund.minSellUsdt} USDT`);
    }
    if (
      decimalGt(fund.maxSellUsdt, "0") &&
      !decimalLte(sellAmount, fund.maxSellUsdt)
    ) {
      throw new BadRequest(`Maximum sell amount is ${fund.maxSellUsdt} USDT`);
    }

    const grossInr = decimalMul(sellAmount, fund.exchangeRateInrPerUsdt, 2);
    const feeFraction = Number(fund.feePercentage) / 100;
    const feeAmountInr = decimalMul(grossInr, feeFraction, 2);
    const finalPayoutInr = decimalSub(grossInr, feeAmountInr);

    let payoutSnapshot: unknown = null;
    if (body.payoutMethodId) {
      const pm = await db
        .select()
        .from(payoutMethodsTable)
        .where(
          and(
            eq(payoutMethodsTable.id, body.payoutMethodId),
            eq(payoutMethodsTable.userId, userId),
          ),
        )
        .limit(1);
      if (pm.length === 0)
        throw new BadRequest("Selected payout method not found");
      const m = pm[0];
      payoutSnapshot = {
        type: m.type,
        label: m.label,
        accountHolderName: m.accountHolderName,
        accountNumber: m.accountNumber,
        ifsc: m.ifsc,
        bankName: m.bankName,
        upiId: m.upiId,
        phone: m.phone,
      };
    }

    const settings = await getPlatformSettings();
    const expiresAt = new Date(
      Date.now() + settings.orderExpiryMinutes * 60 * 1000,
    );

    const orderNumber = await generateOrderNumber();

    let createdOrderId = 0;
    await db.transaction(async (tx) => {
      // For internal wallet, lock the USDT now
      if (body.source === "INTERNAL_WALLET") {
        const walletRows = await tx
          .select()
          .from(walletsTable)
          .where(eq(walletsTable.userId, userId))
          .limit(1);
        if (walletRows.length === 0)
          throw new BadRequest("Wallet not initialized");
        const wallet = walletRows[0];
        if (!decimalGte(wallet.availableUsdt, sellAmount)) {
          throw new Conflict("Insufficient wallet balance");
        }
        const newAvailable = decimalSub(wallet.availableUsdt, sellAmount);
        const newLocked = decimalAdd(wallet.lockedUsdt, sellAmount);
        await tx
          .update(walletsTable)
          .set({
            availableUsdt: newAvailable,
            lockedUsdt: newLocked,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id));
        await tx.insert(walletTransactionsTable).values({
          userId,
          walletId: wallet.id,
          type: "SELL_LOCK",
          status: "CONFIRMED",
          amountUsdt: `-${sellAmount}`,
          balanceAfterAvailable: newAvailable,
          balanceAfterLocked: newLocked,
          note: `Locked for sell order ${orderNumber}`,
        });
      }

      const inserted = await tx
        .insert(sellOrdersTable)
        .values({
          orderNumber,
          userId,
          fundId: fund.id,
          sellAmountUsdt: sellAmount,
          exchangeRate: fund.exchangeRateInrPerUsdt,
          grossInr,
          feeAmountInr,
          finalPayoutInr,
          source: body.source as "EXTERNAL_DEPOSIT" | "INTERNAL_WALLET",
          payoutDetailsSnapshot: payoutSnapshot,
          userNote: body.userNote ?? null,
          status:
            body.source === "INTERNAL_WALLET"
              ? "BLOCKCHAIN_CONFIRMED"
              : "PENDING_PAYMENT",
          expiresAt,
        })
        .returning({ id: sellOrdersTable.id });
      createdOrderId = inserted[0].id;
      await tx.insert(notificationsTable).values({
        userId,
        type: "ORDER_PLACED",
        title: "Order placed",
        message: `Order ${orderNumber} created for ${sellAmount} USDT`,
        relatedOrderId: createdOrderId,
      });
    });

    const orderRow = await db
      .select({
        order: sellOrdersTable,
        fund: {
          id: fundsTable.id,
          fundName: fundsTable.fundName,
          displayName: fundsTable.displayName,
        },
        network: {
          id: blockchainNetworksTable.id,
          chainKey: blockchainNetworksTable.chainKey,
          chainName: blockchainNetworksTable.chainName,
          explorerUrlPattern: blockchainNetworksTable.explorerUrlPattern,
        },
      })
      .from(sellOrdersTable)
      .leftJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
      .leftJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
      )
      .where(eq(sellOrdersTable.id, createdOrderId))
      .limit(1);
    const r = orderRow[0];
    return res.json(
      mapOrder(r.order, r.fund?.id ? r.fund : null, r.network?.id ? r.network : null),
    );
  }),
);

async function loadUserOrder(userId: number, orderId: number, isAdmin = false) {
  const rows = await db
    .select({
      order: sellOrdersTable,
      fund: {
        id: fundsTable.id,
        fundName: fundsTable.fundName,
        displayName: fundsTable.displayName,
      },
      network: {
        id: blockchainNetworksTable.id,
        chainKey: blockchainNetworksTable.chainKey,
        chainName: blockchainNetworksTable.chainName,
        explorerUrlPattern: blockchainNetworksTable.explorerUrlPattern,
      },
    })
    .from(sellOrdersTable)
    .leftJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
    .leftJoin(
      blockchainNetworksTable,
      eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
    )
    .where(eq(sellOrdersTable.id, orderId))
    .limit(1);
  if (rows.length === 0) throw new NotFound("Order not found");
  const r = rows[0];
  if (!isAdmin && r.order.userId !== userId) {
    throw new Forbidden("You do not have access to this order");
  }
  return r;
}

router.get(
  "/:orderId",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const r = await loadUserOrder(userId, orderId);
    return res.json(
      mapOrder(r.order, r.fund?.id ? r.fund : null, r.network?.id ? r.network : null),
    );
  }),
);

router.post(
  "/:orderId/select-network",
  orderTxLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { networkId?: number };
    if (!body.networkId) throw new BadRequest("networkId is required");
    const r = await loadUserOrder(userId, orderId);
    if (r.order.source !== "EXTERNAL_DEPOSIT") {
      throw new BadRequest("Network selection only applies to external deposits");
    }
    if (r.order.status !== "PENDING_PAYMENT") {
      throw new BadRequest(`Cannot change network for order in status ${r.order.status}`);
    }
    const networkRows = await db
      .select()
      .from(blockchainNetworksTable)
      .where(eq(blockchainNetworksTable.id, body.networkId))
      .limit(1);
    if (networkRows.length === 0 || !networkRows[0].isActive) {
      throw new BadRequest("Network is not available");
    }
    const network = networkRows[0];
    const updated = await db
      .update(sellOrdersTable)
      .set({
        networkId: network.id,
        depositAddress: network.depositAddress,
        updatedAt: new Date(),
      })
      .where(eq(sellOrdersTable.id, orderId))
      .returning();
    return res.json(
      mapOrder(updated[0], r.fund?.id ? r.fund : null, {
        id: network.id,
        chainKey: network.chainKey,
        chainName: network.chainName,
        explorerUrlPattern: network.explorerUrlPattern,
      }),
    );
  }),
);

router.post(
  "/:orderId/submit-tx",
  orderTxLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { transactionHash?: string };
    const txHash = body.transactionHash?.trim();
    if (!txHash) throw new BadRequest("transactionHash is required");
    const r = await loadUserOrder(userId, orderId);
    if (r.order.source !== "EXTERNAL_DEPOSIT") {
      throw new BadRequest("Transaction submission only applies to external deposits");
    }
    if (!r.order.networkId) throw new BadRequest("Select a network first");
    if (
      r.order.status === "PAYMENT_APPROVED" ||
      r.order.status === "REJECTED" ||
      r.order.status === "CANCELLED"
    ) {
      throw new Conflict("Order is closed");
    }
    // Validate uniqueness via DB constraint; precheck for nicer error
    const existing = await db
      .select({ id: sellOrdersTable.id })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.transactionHash, txHash))
      .limit(1);
    if (existing.length > 0 && existing[0].id !== orderId) {
      throw new Conflict("This transaction hash is already used by another order");
    }
    await db
      .update(sellOrdersTable)
      .set({
        transactionHash: txHash,
        status: "TX_SUBMITTED",
        updatedAt: new Date(),
      })
      .where(eq(sellOrdersTable.id, orderId));
    await db.insert(notificationsTable).values({
      userId,
      type: "TX_SUBMITTED",
      title: "Transaction submitted",
      message: `Transaction submitted for order ${r.order.orderNumber}. Verifying on blockchain.`,
      relatedOrderId: orderId,
    });

    // Trigger an immediate verification attempt
    try {
      await runOrderBlockchainCheck(orderId);
    } catch (err) {
      // Non-fatal: keep order in TX_SUBMITTED, user can retry
    }

    const refreshed = await loadUserOrder(userId, orderId);
    return res.json(
      mapOrder(
        refreshed.order,
        refreshed.fund?.id ? refreshed.fund : null,
        refreshed.network?.id ? refreshed.network : null,
      ),
    );
  }),
);

router.post(
  "/:orderId/recheck",
  orderTxLimiter,
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    await loadUserOrder(userId, orderId); // access check
    await runOrderBlockchainCheck(orderId);
    const refreshed = await loadUserOrder(userId, orderId);
    return res.json(
      mapOrder(
        refreshed.order,
        refreshed.fund?.id ? refreshed.fund : null,
        refreshed.network?.id ? refreshed.network : null,
      ),
    );
  }),
);

router.post(
  "/:orderId/cancel",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const r = await loadUserOrder(userId, orderId);
    if (
      r.order.status === "PAYMENT_APPROVED" ||
      r.order.status === "REJECTED" ||
      r.order.status === "CANCELLED"
    ) {
      throw new Conflict("Order is already closed");
    }
    if (
      r.order.status !== "PENDING_PAYMENT" &&
      r.order.status !== "TX_SUBMITTED" &&
      r.order.status !== "FAILED_VERIFICATION" &&
      r.order.source !== "INTERNAL_WALLET"
    ) {
      throw new BadRequest(
        "Cannot cancel an order that is being processed for payout",
      );
    }
    await db.transaction(async (tx) => {
      // Release locked USDT for internal wallet
      if (r.order.source === "INTERNAL_WALLET") {
        const wallets = await tx
          .select()
          .from(walletsTable)
          .where(eq(walletsTable.userId, userId))
          .limit(1);
        if (wallets.length > 0) {
          const w = wallets[0];
          const newLocked = decimalSub(w.lockedUsdt, r.order.sellAmountUsdt);
          const newAvailable = decimalAdd(
            w.availableUsdt,
            r.order.sellAmountUsdt,
          );
          await tx
            .update(walletsTable)
            .set({
              lockedUsdt: newLocked,
              availableUsdt: newAvailable,
              updatedAt: new Date(),
            })
            .where(eq(walletsTable.id, w.id));
          await tx.insert(walletTransactionsTable).values({
            userId,
            walletId: w.id,
            type: "SELL_RELEASE",
            status: "CONFIRMED",
            amountUsdt: r.order.sellAmountUsdt,
            balanceAfterAvailable: newAvailable,
            balanceAfterLocked: newLocked,
            relatedOrderId: r.order.id,
            note: `Order ${r.order.orderNumber} cancelled — released lock`,
          });
        }
      }
      await tx
        .update(sellOrdersTable)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(eq(sellOrdersTable.id, orderId));
    });
    const refreshed = await loadUserOrder(userId, orderId);
    return res.json(
      mapOrder(
        refreshed.order,
        refreshed.fund?.id ? refreshed.fund : null,
        refreshed.network?.id ? refreshed.network : null,
      ),
    );
  }),
);

export default router;
