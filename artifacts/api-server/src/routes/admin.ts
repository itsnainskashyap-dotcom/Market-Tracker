import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  walletsTable,
  walletTransactionsTable,
  fundsTable,
  blockchainNetworksTable,
  sellOrdersTable,
  userProfilesTable,
  referralRelationsTable,
  referralCommissionsTable,
  adminActionLogsTable,
  notificationsTable,
} from "@workspace/db";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, requireAdmin, type AuthedRequest } from "../auth/middleware";
import { BadRequest, NotFound } from "../lib/errors";
import {
  approveOrder,
  rejectOrder,
  runOrderBlockchainCheck,
  buildExplorerUrl,
} from "../services/orders";
import { mapAdminOrder } from "../lib/order-mapper";
import {
  getPlatformSettings,
  updatePlatformSettings,
} from "../lib/settings";
import { decimalAdd, decimalSub } from "../lib/number";

const router: IRouter = Router();
router.use(requireAuth, requireAdmin);

async function logAdminAction(
  adminId: number,
  action: string,
  targetType: string,
  targetId: string | number | null,
  details?: unknown,
) {
  await db.insert(adminActionLogsTable).values({
    adminId,
    action,
    targetType,
    targetId: targetId == null ? null : String(targetId),
    details: details ?? null,
  });
}

// ----- Overview -----
router.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    const [{ totalUsers }] = await db
      .select({ totalUsers: count() })
      .from(usersTable);
    const [{ totalSold, totalInr }] = await db
      .select({
        totalSold: sql<string>`COALESCE(SUM(${sellOrdersTable.sellAmountUsdt}),0)::text`,
        totalInr: sql<string>`COALESCE(SUM(${sellOrdersTable.finalPayoutInr}),0)::text`,
      })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.status, "PAYMENT_APPROVED"));
    const [{ pendingPayoutAmt }] = await db
      .select({
        pendingPayoutAmt: sql<string>`COALESCE(SUM(${sellOrdersTable.finalPayoutInr}),0)::text`,
      })
      .from(sellOrdersTable)
      .where(
        sql`${sellOrdersTable.status} IN ('BLOCKCHAIN_CONFIRMED','PAYMENT_PROCESSING')`,
      );
    const [{ pendingBlock }] = await db
      .select({ pendingBlock: count() })
      .from(sellOrdersTable)
      .where(
        sql`${sellOrdersTable.status} IN ('TX_SUBMITTED','BLOCKCHAIN_CHECKING')`,
      );
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [{ todays }] = await db
      .select({ todays: count() })
      .from(sellOrdersTable)
      .where(gte(sellOrdersTable.createdAt, startOfDay));
    const [{ refTotal }] = await db
      .select({
        refTotal: sql<string>`COALESCE(SUM(${referralCommissionsTable.commissionUsdt}),0)::text`,
      })
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.status, "CREDITED"));

    const fundUsage = await db
      .select({
        fundName: fundsTable.fundName,
        c: count(),
      })
      .from(sellOrdersTable)
      .innerJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
      .groupBy(fundsTable.fundName)
      .orderBy(desc(count()))
      .limit(1);

    const networkUsage = await db
      .select({
        chainKey: blockchainNetworksTable.chainKey,
        c: count(),
      })
      .from(sellOrdersTable)
      .innerJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
      )
      .groupBy(blockchainNetworksTable.chainKey)
      .orderBy(desc(count()))
      .limit(1);

    return res.json({
      totalUsers,
      totalUsdtSold: totalSold,
      totalInrPaid: totalInr,
      pendingPayoutAmountInr: pendingPayoutAmt,
      pendingBlockchainConfirmations: pendingBlock,
      todaysOrderCount: todays,
      referralCommissionsCreditedUsdt: refTotal,
      mostUsedFundName: fundUsage[0]?.fundName ?? null,
      mostUsedNetworkChainKey: networkUsage[0]?.chainKey ?? null,
    });
  }),
);

// ----- Orders -----
router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const status = (req.query.status as string | undefined)?.trim();
    const search = (req.query.search as string | undefined)?.trim();
    const networkId = req.query.networkId
      ? Number(req.query.networkId)
      : undefined;
    const fundId = req.query.fundId ? Number(req.query.fundId) : undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;

    const filters: ReturnType<typeof eq>[] = [];
    if (status) filters.push(sql`${sellOrdersTable.status} = ${status}` as unknown as ReturnType<typeof eq>);
    if (networkId) filters.push(eq(sellOrdersTable.networkId, networkId));
    if (fundId) filters.push(eq(sellOrdersTable.fundId, fundId));
    if (dateFrom) filters.push(gte(sellOrdersTable.createdAt, new Date(dateFrom)));
    if (dateTo) filters.push(lte(sellOrdersTable.createdAt, new Date(dateTo)));
    if (search) {
      filters.push(
        or(
          ilike(sellOrdersTable.orderNumber, `%${search}%`),
          ilike(sellOrdersTable.transactionHash, `%${search}%`),
          ilike(usersTable.email, `%${search}%`),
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
        userEmail: usersTable.email,
        userName: usersTable.name,
      })
      .from(sellOrdersTable)
      .innerJoin(usersTable, eq(usersTable.id, sellOrdersTable.userId))
      .leftJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
      .leftJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
      )
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(sellOrdersTable.createdAt))
      .limit(500);

    return res.json(
      rows.map((r) => {
        const base = mapAdminOrder(
          r.order,
          r.fund?.id ? r.fund : null,
          r.network?.id ? r.network : null,
        );
        return {
          ...base,
          user: {
            id: r.order.userId,
            email: r.userEmail,
            name: r.userName,
            isAdmin: false,
            referralCode: "",
          },
        };
      }),
    );
  }),
);

router.get(
  "/orders/:orderId",
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.orderId);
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
        user: {
          id: usersTable.id,
          email: usersTable.email,
          name: usersTable.name,
          isAdmin: usersTable.isAdmin,
          isSuspended: usersTable.isSuspended,
          kycStatus: usersTable.kycStatus,
        },
        referralCode: userProfilesTable.referralCode,
      })
      .from(sellOrdersTable)
      .innerJoin(usersTable, eq(usersTable.id, sellOrdersTable.userId))
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .leftJoin(fundsTable, eq(fundsTable.id, sellOrdersTable.fundId))
      .leftJoin(
        blockchainNetworksTable,
        eq(blockchainNetworksTable.id, sellOrdersTable.networkId),
      )
      .where(eq(sellOrdersTable.id, orderId))
      .limit(1);
    if (rows.length === 0) throw new NotFound();
    const r = rows[0];
    const base = mapAdminOrder(
      r.order,
      r.fund?.id ? r.fund : null,
      r.network?.id ? r.network : null,
    );
    const commissions = await db
      .select()
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.sourceOrderId, orderId));
    return res.json({
      ...base,
      user: {
        id: r.user.id,
        email: r.user.email,
        name: r.user.name,
        isAdmin: r.user.isAdmin,
        isSuspended: r.user.isSuspended,
        kycStatus: r.user.kycStatus,
        referralCode: r.referralCode ?? "",
      },
      referralCommissions: commissions,
    });
  }),
);

router.post(
  "/orders/:orderId/recheck",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const result = await runOrderBlockchainCheck(orderId);
    await logAdminAction(adminId, "order.recheck", "order", orderId, {
      message: result.message,
      apiKeyMissing: result.apiKeyMissing,
    });
    return res.json({ ...result.order, message: result.message });
  }),
);

router.post(
  "/orders/:orderId/mark-processing",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { adminNote?: string };
    // Strict transition guard: only BLOCKCHAIN_CONFIRMED orders can move to
    // PAYMENT_PROCESSING. Without this, a stale admin action could resurrect
    // an already-approved/rejected/cancelled order and trigger duplicate
    // downstream payout work.
    const updated = await db
      .update(sellOrdersTable)
      .set({
        status: "PAYMENT_PROCESSING",
        adminNote: body.adminNote ?? undefined,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(sellOrdersTable.id, orderId),
          eq(sellOrdersTable.status, "BLOCKCHAIN_CONFIRMED"),
        ),
      )
      .returning();
    if (updated.length === 0) {
      // Differentiate "missing" from "wrong state" for the caller.
      const exists = await db
        .select({ id: sellOrdersTable.id })
        .from(sellOrdersTable)
        .where(eq(sellOrdersTable.id, orderId))
        .limit(1);
      if (exists.length === 0) throw new NotFound();
      throw new BadRequest(
        "Order must be in BLOCKCHAIN_CONFIRMED state to mark processing",
      );
    }
    await logAdminAction(adminId, "order.mark-processing", "order", orderId);
    return res.json(updated[0]);
  }),
);

router.post(
  "/orders/:orderId/approve",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { payoutReference?: string; adminNote?: string };
    const updated = await approveOrder({
      orderId,
      adminId,
      payoutReference: body.payoutReference,
      adminNote: body.adminNote,
    });
    await logAdminAction(adminId, "order.approve", "order", orderId, body);
    return res.json(updated);
  }),
);

router.post(
  "/orders/:orderId/reject",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { rejectionReason?: string; adminNote?: string };
    if (!body.rejectionReason?.trim()) {
      throw new BadRequest("rejectionReason is required");
    }
    const updated = await rejectOrder({
      orderId,
      rejectionReason: body.rejectionReason.trim(),
      adminNote: body.adminNote,
    });
    await logAdminAction(adminId, "order.reject", "order", orderId, body);
    return res.json(updated);
  }),
);

router.post(
  "/orders/:orderId/note",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const orderId = Number(req.params.orderId);
    const body = req.body as { adminNote?: string };
    const updated = await db
      .update(sellOrdersTable)
      .set({ adminNote: body.adminNote ?? null, updatedAt: new Date() })
      .where(eq(sellOrdersTable.id, orderId))
      .returning();
    if (updated.length === 0) throw new NotFound();
    await logAdminAction(adminId, "order.note", "order", orderId, body);
    return res.json(updated[0]);
  }),
);

// ----- Users -----
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const search = (req.query.search as string | undefined)?.trim();
    const filters = search
      ? [
          or(
            ilike(usersTable.email, `%${search}%`),
            ilike(usersTable.name, `%${search}%`),
          )!,
        ]
      : [];
    const rows = await db
      .select({
        u: usersTable,
        p: userProfilesTable,
        wallet: walletsTable,
      })
      .from(usersTable)
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .leftJoin(walletsTable, eq(walletsTable.userId, usersTable.id))
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(usersTable.createdAt))
      .limit(500);
    const userIds = rows.map((r) => r.u.id);
    const orderStats = userIds.length
      ? await db
          .select({
            userId: sellOrdersTable.userId,
            c: count(),
            sold: sql<string>`COALESCE(SUM(${sellOrdersTable.sellAmountUsdt}),0)::text`,
          })
          .from(sellOrdersTable)
          .where(inArray(sellOrdersTable.userId, userIds))
          .groupBy(sellOrdersTable.userId)
      : [];
    const statsMap = new Map(
      orderStats.map((s) => [s.userId, { c: s.c, sold: s.sold }]),
    );
    return res.json(
      rows.map((r) => ({
        id: r.u.id,
        email: r.u.email,
        name: r.u.name,
        isAdmin: r.u.isAdmin,
        isSuspended: r.u.isSuspended,
        kycStatus: r.u.kycStatus,
        referralCode: r.p?.referralCode ?? "",
        availableUsdt: r.wallet?.availableUsdt ?? "0",
        lockedUsdt: r.wallet?.lockedUsdt ?? "0",
        totalOrders: statsMap.get(r.u.id)?.c ?? 0,
        totalSoldUsdt: statsMap.get(r.u.id)?.sold ?? "0",
        createdAt: r.u.createdAt,
      })),
    );
  }),
);

router.get(
  "/users/:userId",
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const rows = await db
      .select({
        u: usersTable,
        p: userProfilesTable,
        wallet: walletsTable,
      })
      .from(usersTable)
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .leftJoin(walletsTable, eq(walletsTable.userId, usersTable.id))
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (rows.length === 0) throw new NotFound();
    const r = rows[0];

    const orderRows = await db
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
      .where(eq(sellOrdersTable.userId, userId))
      .orderBy(desc(sellOrdersTable.createdAt))
      .limit(50);

    const walletTxs = await db
      .select({
        tx: walletTransactionsTable,
        network: {
          chainKey: blockchainNetworksTable.chainKey,
          explorerUrlPattern: blockchainNetworksTable.explorerUrlPattern,
        },
        order: { orderNumber: sellOrdersTable.orderNumber },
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
      .limit(50);

    const commissions = await db
      .select()
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.beneficiaryUserId, userId))
      .orderBy(desc(referralCommissionsTable.createdAt))
      .limit(50);

    const totalOrders = await db
      .select({
        c: count(),
        sold: sql<string>`COALESCE(SUM(${sellOrdersTable.sellAmountUsdt}),0)::text`,
      })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.userId, userId));

    return res.json({
      user: {
        id: r.u.id,
        email: r.u.email,
        name: r.u.name,
        isAdmin: r.u.isAdmin,
        isSuspended: r.u.isSuspended,
        kycStatus: r.u.kycStatus,
        referralCode: r.p?.referralCode ?? "",
        availableUsdt: r.wallet?.availableUsdt ?? "0",
        lockedUsdt: r.wallet?.lockedUsdt ?? "0",
        totalOrders: totalOrders[0]?.c ?? 0,
        totalSoldUsdt: totalOrders[0]?.sold ?? "0",
        createdAt: r.u.createdAt,
      },
      wallet: r.wallet ?? {
        id: 0,
        userId,
        availableUsdt: "0",
        lockedUsdt: "0",
        pendingUsdt: "0",
        referralEarnedUsdt: "0",
      },
      orders: orderRows.map((or) =>
        mapAdminOrder(or.order, or.fund?.id ? or.fund : null, or.network?.id ? or.network : null),
      ),
      walletTransactions: walletTxs.map((wt) => ({
        id: wt.tx.id,
        userId: wt.tx.userId,
        type: wt.tx.type,
        status: wt.tx.status,
        amountUsdt: wt.tx.amountUsdt,
        balanceAfterAvailable: wt.tx.balanceAfterAvailable,
        relatedOrderId: wt.tx.relatedOrderId,
        relatedOrderNumber: wt.order?.orderNumber ?? null,
        txHash: wt.tx.txHash,
        networkChainKey: wt.network?.chainKey ?? null,
        explorerTxUrl: buildExplorerUrl(
          wt.network?.explorerUrlPattern,
          wt.tx.txHash,
        ),
        note: wt.tx.note,
        createdAt: wt.tx.createdAt,
      })),
      commissions,
    });
  }),
);

router.post(
  "/users/:userId/suspend",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const userId = Number(req.params.userId);
    const body = req.body as { suspended?: boolean; adminNote?: string };
    if (typeof body.suspended !== "boolean") throw new BadRequest("suspended is required");
    if (userId === adminId && body.suspended) {
      throw new BadRequest("You cannot suspend your own admin account");
    }
    const updated = await db
      .update(usersTable)
      .set({ isSuspended: body.suspended, updatedAt: new Date() })
      .where(eq(usersTable.id, userId))
      .returning();
    if (updated.length === 0) throw new NotFound();
    await logAdminAction(
      adminId,
      body.suspended ? "user.suspend" : "user.unsuspend",
      "user",
      userId,
      body,
    );
    return res.json({
      id: updated[0].id,
      email: updated[0].email,
      name: updated[0].name,
      isAdmin: updated[0].isAdmin,
      isSuspended: updated[0].isSuspended,
      kycStatus: updated[0].kycStatus,
      referralCode: "",
      availableUsdt: "0",
      lockedUsdt: "0",
      totalOrders: 0,
      totalSoldUsdt: "0",
      createdAt: updated[0].createdAt,
    });
  }),
);

router.post(
  "/users/:userId/wallet-adjust",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const userId = Number(req.params.userId);
    const body = req.body as { amountUsdt?: number; reason?: string };
    if (!body.amountUsdt || body.amountUsdt === 0)
      throw new BadRequest("amountUsdt must be non-zero");
    if (!body.reason?.trim()) throw new BadRequest("reason is required");

    const amountStr = body.amountUsdt.toString();
    const isCredit = body.amountUsdt > 0;
    const debitAmount = (-body.amountUsdt).toString();
    const reason = body.reason.trim();

    // Run the entire adjust as one transaction with a row lock on the wallet
    // and a conditional WHERE on the debit path. Combined with the wallet
    // CHECK (available_usdt >= 0) constraint, balances cannot go negative
    // even under concurrent admin adjustments.
    const updatedWallet = await db.transaction(async (tx) => {
      const wallets = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId))
        .for("update")
        .limit(1);
      let wallet = wallets[0];
      if (!wallet) {
        const inserted = await tx
          .insert(walletsTable)
          .values({ userId })
          .returning();
        wallet = inserted[0];
      }

      let updated;
      if (isCredit) {
        updated = await tx
          .update(walletsTable)
          .set({
            availableUsdt: sql`${walletsTable.availableUsdt} + ${amountStr}::numeric`,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id))
          .returning();
      } else {
        updated = await tx
          .update(walletsTable)
          .set({
            availableUsdt: sql`${walletsTable.availableUsdt} - ${debitAmount}::numeric`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(walletsTable.id, wallet.id),
              sql`${walletsTable.availableUsdt} >= ${debitAmount}::numeric`,
            ),
          )
          .returning();
        if (updated.length === 0) {
          throw new BadRequest("Insufficient available balance for debit");
        }
      }
      const w = updated[0];

      await tx.insert(walletTransactionsTable).values({
        userId,
        walletId: w.id,
        type: "ADMIN_ADJUSTMENT",
        status: "CONFIRMED",
        amountUsdt: amountStr,
        balanceAfterAvailable: w.availableUsdt,
        note: reason,
      });
      await tx.insert(notificationsTable).values({
        userId,
        type: "GENERAL",
        title: "Wallet adjusted by admin",
        message: `${isCredit ? "Credited" : "Debited"} ${Math.abs(body.amountUsdt!)} USDT — ${reason}`,
      });
      return w;
    });

    await logAdminAction(adminId, "wallet.adjust", "user", userId, body);
    return res.json(updatedWallet);
  }),
);

// ----- Funds -----
router.get(
  "/funds",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(fundsTable)
      .orderBy(desc(fundsTable.priority), asc(fundsTable.id));
    return res.json(rows);
  }),
);

router.post(
  "/funds",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const body = req.body as Record<string, unknown>;
    if (!body.fundName || !body.displayName || !body.exchangeRateInrPerUsdt) {
      throw new BadRequest(
        "fundName, displayName and exchangeRateInrPerUsdt are required",
      );
    }
    const inserted = await db
      .insert(fundsTable)
      .values({
        fundName: String(body.fundName),
        displayName: String(body.displayName),
        description: (body.description as string | null) ?? null,
        fundSvgIcon: (body.fundSvgIcon as string | null) ?? null,
        exchangeRateInrPerUsdt: String(body.exchangeRateInrPerUsdt),
        minSellUsdt: String(body.minSellUsdt ?? "0"),
        maxSellUsdt: String(body.maxSellUsdt ?? "0"),
        feePercentage: String(body.feePercentage ?? "0"),
        isActive: body.isActive == null ? true : Boolean(body.isActive),
        priority: Number(body.priority ?? 0),
      })
      .returning();
    await logAdminAction(adminId, "fund.create", "fund", inserted[0].id, body);
    return res.json(inserted[0]);
  }),
);

router.patch(
  "/funds/:id",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    const body = req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.fundName != null) patch.fundName = String(body.fundName);
    if (body.displayName != null) patch.displayName = String(body.displayName);
    if (body.description !== undefined)
      patch.description = body.description == null ? null : String(body.description);
    if (body.fundSvgIcon !== undefined)
      patch.fundSvgIcon =
        body.fundSvgIcon == null ? null : String(body.fundSvgIcon);
    if (body.exchangeRateInrPerUsdt != null)
      patch.exchangeRateInrPerUsdt = String(body.exchangeRateInrPerUsdt);
    if (body.minSellUsdt != null) patch.minSellUsdt = String(body.minSellUsdt);
    if (body.maxSellUsdt != null) patch.maxSellUsdt = String(body.maxSellUsdt);
    if (body.feePercentage != null)
      patch.feePercentage = String(body.feePercentage);
    if (body.isActive != null) patch.isActive = Boolean(body.isActive);
    if (body.priority != null) patch.priority = Number(body.priority);
    const updated = await db
      .update(fundsTable)
      .set(patch)
      .where(eq(fundsTable.id, id))
      .returning();
    if (updated.length === 0) throw new NotFound();
    await logAdminAction(adminId, "fund.update", "fund", id, body);
    return res.json(updated[0]);
  }),
);

router.delete(
  "/funds/:id",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    // Soft check: ensure no orders depend on this fund
    const usage = await db
      .select({ c: count() })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.fundId, id));
    if ((usage[0]?.c ?? 0) > 0) {
      // Soft-delete by deactivating
      await db
        .update(fundsTable)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(fundsTable.id, id));
      await logAdminAction(adminId, "fund.deactivate", "fund", id);
      return res.json({ success: true });
    }
    await db.delete(fundsTable).where(eq(fundsTable.id, id));
    await logAdminAction(adminId, "fund.delete", "fund", id);
    return res.json({ success: true });
  }),
);

// ----- Networks -----
router.get(
  "/networks",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(blockchainNetworksTable)
      .orderBy(
        desc(blockchainNetworksTable.priority),
        asc(blockchainNetworksTable.id),
      );
    return res.json(rows);
  }),
);

router.post(
  "/networks",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const body = req.body as Record<string, unknown>;
    const required = [
      "chainName",
      "chainKey",
      "tokenContractAddress",
      "depositAddress",
      "explorerUrlPattern",
    ];
    for (const key of required) {
      if (!body[key]) throw new BadRequest(`${key} is required`);
    }
    const inserted = await db
      .insert(blockchainNetworksTable)
      .values({
        chainName: String(body.chainName),
        chainKey: body.chainKey as
          | "TRC20"
          | "ERC20"
          | "BEP20"
          | "POLYGON"
          | "ARBITRUM"
          | "OPTIMISM",
        tokenSymbol: String(body.tokenSymbol ?? "USDT"),
        tokenContractAddress: String(body.tokenContractAddress),
        depositAddress: String(body.depositAddress),
        requiredConfirmations: Number(body.requiredConfirmations ?? 1),
        minDeposit: String(body.minDeposit ?? "0"),
        networkFeeNote:
          body.networkFeeNote == null ? null : String(body.networkFeeNote),
        isActive: body.isActive == null ? true : Boolean(body.isActive),
        explorerUrlPattern: String(body.explorerUrlPattern),
        networkSvgIcon:
          body.networkSvgIcon == null ? null : String(body.networkSvgIcon),
        priority: Number(body.priority ?? 0),
      })
      .returning();
    await logAdminAction(
      adminId,
      "network.create",
      "network",
      inserted[0].id,
      body,
    );
    return res.json(inserted[0]);
  }),
);

router.patch(
  "/networks/:id",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    const body = req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (body.chainName != null) patch.chainName = String(body.chainName);
    if (body.chainKey != null) patch.chainKey = body.chainKey;
    if (body.tokenSymbol != null) patch.tokenSymbol = String(body.tokenSymbol);
    if (body.tokenContractAddress != null)
      patch.tokenContractAddress = String(body.tokenContractAddress);
    if (body.depositAddress != null)
      patch.depositAddress = String(body.depositAddress);
    if (body.requiredConfirmations != null)
      patch.requiredConfirmations = Number(body.requiredConfirmations);
    if (body.minDeposit != null) patch.minDeposit = String(body.minDeposit);
    if (body.networkFeeNote !== undefined)
      patch.networkFeeNote =
        body.networkFeeNote == null ? null : String(body.networkFeeNote);
    if (body.isActive != null) patch.isActive = Boolean(body.isActive);
    if (body.explorerUrlPattern != null)
      patch.explorerUrlPattern = String(body.explorerUrlPattern);
    if (body.networkSvgIcon !== undefined)
      patch.networkSvgIcon =
        body.networkSvgIcon == null ? null : String(body.networkSvgIcon);
    if (body.priority != null) patch.priority = Number(body.priority);
    const updated = await db
      .update(blockchainNetworksTable)
      .set(patch)
      .where(eq(blockchainNetworksTable.id, id))
      .returning();
    if (updated.length === 0) throw new NotFound();
    await logAdminAction(adminId, "network.update", "network", id, body);
    return res.json(updated[0]);
  }),
);

router.delete(
  "/networks/:id",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    const usage = await db
      .select({ c: count() })
      .from(sellOrdersTable)
      .where(eq(sellOrdersTable.networkId, id));
    if ((usage[0]?.c ?? 0) > 0) {
      await db
        .update(blockchainNetworksTable)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(blockchainNetworksTable.id, id));
      await logAdminAction(adminId, "network.deactivate", "network", id);
      return res.json({ success: true });
    }
    await db
      .delete(blockchainNetworksTable)
      .where(eq(blockchainNetworksTable.id, id));
    await logAdminAction(adminId, "network.delete", "network", id);
    return res.json({ success: true });
  }),
);

// ----- Referrals tree -----
router.get(
  "/referrals/tree",
  asyncHandler(async (_req, res) => {
    const referrers = await db
      .select({
        userId: referralRelationsTable.referrerId,
        c: count(),
      })
      .from(referralRelationsTable)
      .groupBy(referralRelationsTable.referrerId);
    if (referrers.length === 0) return res.json([]);

    const ids = referrers.map((r) => r.userId);
    const users = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        referralCode: userProfilesTable.referralCode,
      })
      .from(usersTable)
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .where(inArray(usersTable.id, ids));

    const commissions = await db
      .select({
        beneficiaryUserId: referralCommissionsTable.beneficiaryUserId,
        total: sql<string>`COALESCE(SUM(${referralCommissionsTable.commissionUsdt}),0)::text`,
      })
      .from(referralCommissionsTable)
      .where(inArray(referralCommissionsTable.beneficiaryUserId, ids))
      .groupBy(referralCommissionsTable.beneficiaryUserId);
    const commissionMap = new Map(commissions.map((c) => [c.beneficiaryUserId, c.total]));

    const out = await Promise.all(
      users.map(async (u) => {
        // Build levels for this user
        let level1: number[] = [];
        let level2: number[] = [];
        let level3: number[] = [];
        const l1 = await db
          .select({ uid: referralRelationsTable.userId })
          .from(referralRelationsTable)
          .where(eq(referralRelationsTable.referrerId, u.id));
        level1 = l1.map((r) => r.uid);
        if (level1.length > 0) {
          const l2 = await db
            .select({ uid: referralRelationsTable.userId })
            .from(referralRelationsTable)
            .where(inArray(referralRelationsTable.referrerId, level1));
          level2 = l2.map((r) => r.uid);
        }
        if (level2.length > 0) {
          const l3 = await db
            .select({ uid: referralRelationsTable.userId })
            .from(referralRelationsTable)
            .where(inArray(referralRelationsTable.referrerId, level2));
          level3 = l3.map((r) => r.uid);
        }
        return {
          userId: u.id,
          email: u.email,
          name: u.name,
          referralCode: u.referralCode ?? "",
          level1Count: level1.length,
          level2Count: level2.length,
          level3Count: level3.length,
          totalCommissionUsdt: commissionMap.get(u.id) ?? "0",
        };
      }),
    );
    out.sort((a, b) => Number.parseFloat(b.totalCommissionUsdt) - Number.parseFloat(a.totalCommissionUsdt));
    return res.json(out);
  }),
);

// ----- Settings -----
router.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const s = await getPlatformSettings(true);
    return res.json(s);
  }),
);

router.patch(
  "/settings",
  asyncHandler(async (req, res) => {
    const adminId = (req as AuthedRequest).authedUser.id;
    const body = req.body as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    const numericKeys = [
      "referralLevel1Percent",
      "referralLevel2Percent",
      "referralLevel3Percent",
      "orderExpiryMinutes",
      "blockchainAmountTolerancePercent",
      "minWalletDepositUsdt",
      "maxWalletDepositUsdt",
    ];
    const stringKeys = ["platformName", "supportContact", "legalDisclaimer"];
    const boolKeys = [
      "maintenanceMode",
      "mockBlockchainVerification",
      "payoutMethodUpiEnabled",
      "payoutMethodImpsEnabled",
    ];
    for (const key of numericKeys) {
      if (body[key] != null) patch[key] = Number(body[key]);
    }
    for (const key of stringKeys) {
      if (body[key] != null) patch[key] = String(body[key]);
    }
    for (const key of boolKeys) {
      if (body[key] != null) patch[key] = Boolean(body[key]);
    }
    const updated = await updatePlatformSettings(patch);
    await logAdminAction(adminId, "settings.update", "settings", "platform", patch);
    return res.json(updated);
  }),
);

router.get(
  "/audit-logs",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select({
        log: adminActionLogsTable,
        adminEmail: usersTable.email,
      })
      .from(adminActionLogsTable)
      .leftJoin(usersTable, eq(usersTable.id, adminActionLogsTable.adminId))
      .orderBy(desc(adminActionLogsTable.createdAt))
      .limit(200);
    return res.json(
      rows.map((r) => ({
        ...r.log,
        adminEmail: r.adminEmail ?? "",
      })),
    );
  }),
);

export default router;
