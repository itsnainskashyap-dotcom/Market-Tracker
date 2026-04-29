import { Router, type IRouter } from "express";
import {
  db,
  walletsTable,
  sellOrdersTable,
  walletTransactionsTable,
  fundsTable,
} from "@workspace/db";
import { eq, desc, and, count, sql } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";
import { getOrCreateWallet } from "../services/wallet";
import { decimalMul } from "../lib/number";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const wallet = await getOrCreateWallet(userId);

    // Find best available rate for INR estimate
    const fundRows = await db
      .select({
        rate: fundsTable.exchangeRateInrPerUsdt,
      })
      .from(fundsTable)
      .where(eq(fundsTable.isActive, true))
      .orderBy(desc(fundsTable.exchangeRateInrPerUsdt))
      .limit(1);
    const bestRate = fundRows[0]?.rate ?? "0";
    const estimatedInr = decimalMul(wallet.availableUsdt, bestRate, 2);

    const pendingCount = await db
      .select({ c: count() })
      .from(sellOrdersTable)
      .where(
        and(
          eq(sellOrdersTable.userId, userId),
          sql`${sellOrdersTable.status} IN ('PENDING_PAYMENT', 'TX_SUBMITTED', 'BLOCKCHAIN_CHECKING', 'BLOCKCHAIN_CONFIRMED', 'PAYMENT_PROCESSING')`,
        ),
      );

    // Recent transactions: combine recent orders & wallet transactions
    const recentOrders = await db
      .select({
        id: sellOrdersTable.id,
        orderNumber: sellOrdersTable.orderNumber,
        sellAmountUsdt: sellOrdersTable.sellAmountUsdt,
        status: sellOrdersTable.status,
        createdAt: sellOrdersTable.createdAt,
      })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.userId, userId))
      .orderBy(desc(sellOrdersTable.createdAt))
      .limit(5);

    const recentWalletTx = await db
      .select({
        id: walletTransactionsTable.id,
        type: walletTransactionsTable.type,
        amountUsdt: walletTransactionsTable.amountUsdt,
        status: walletTransactionsTable.status,
        createdAt: walletTransactionsTable.createdAt,
      })
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.userId, userId))
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(5);

    const combined = [
      ...recentOrders.map((o) => ({
        id: o.id,
        kind: "order" as const,
        label: `Sell order ${o.orderNumber}`,
        amount: o.sellAmountUsdt,
        currency: "USDT",
        status: o.status,
        createdAt: o.createdAt,
      })),
      ...recentWalletTx.map((t) => ({
        id: t.id,
        kind: "wallet" as const,
        label: walletTxLabel(t.type),
        amount: t.amountUsdt,
        currency: "USDT",
        status: t.status,
        createdAt: t.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 10);

    return res.json({
      walletAvailableUsdt: wallet.availableUsdt,
      walletLockedUsdt: wallet.lockedUsdt,
      walletPendingUsdt: wallet.pendingUsdt,
      walletReferralUsdt: wallet.referralEarnedUsdt,
      estimatedInr,
      pendingOrderCount: pendingCount[0]?.c ?? 0,
      referralEarningUsdt: wallet.referralEarnedUsdt,
      recentTransactions: combined,
    });
  }),
);

function walletTxLabel(type: string): string {
  switch (type) {
    case "DEPOSIT_PENDING":
      return "Wallet deposit pending";
    case "DEPOSIT_CONFIRMED":
      return "Wallet deposit confirmed";
    case "SELL_LOCK":
      return "USDT locked for sell";
    case "SELL_DEBIT":
      return "USDT debited (sell complete)";
    case "SELL_RELEASE":
      return "USDT released (sell cancelled)";
    case "REFERRAL_COMMISSION":
      return "Referral commission";
    case "ADMIN_ADJUSTMENT":
      return "Admin balance adjustment";
    default:
      return type;
  }
}

export default router;
