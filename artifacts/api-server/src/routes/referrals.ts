import { Router, type IRouter } from "express";
import {
  db,
  referralRelationsTable,
  referralCommissionsTable,
  usersTable,
  userProfilesTable,
  sellOrdersTable,
} from "@workspace/db";
import { eq, desc, sql, inArray, and } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";
import { getPlatformSettings } from "../lib/settings";
import { decimalAdd } from "../lib/number";
import { env } from "../lib/env";
import { maskEmail } from "../lib/masking";

const router: IRouter = Router();
router.use(requireAuth);

async function buildLevelMap(rootUserId: number): Promise<Map<number, number>> {
  // Returns userId -> level (1, 2, 3) for users referred by root.
  const result = new Map<number, number>();
  let current: number[] = [rootUserId];
  for (let level = 1; level <= 3; level += 1) {
    if (current.length === 0) break;
    const rows = await db
      .select({
        userId: referralRelationsTable.userId,
        referrerId: referralRelationsTable.referrerId,
      })
      .from(referralRelationsTable)
      .where(inArray(referralRelationsTable.referrerId, current));
    const next: number[] = [];
    for (const row of rows) {
      if (!result.has(row.userId)) {
        result.set(row.userId, level);
        next.push(row.userId);
      }
    }
    current = next;
  }
  return result;
}

router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const settings = await getPlatformSettings();
    const profileRows = await db
      .select({ referralCode: userProfilesTable.referralCode })
      .from(userProfilesTable)
      .where(eq(userProfilesTable.userId, userId))
      .limit(1);
    const referralCode = profileRows[0]?.referralCode ?? "";
    const referralLink = referralCode
      ? `${env.appUrl}/?ref=${referralCode}`
      : "";

    const levelMap = await buildLevelMap(userId);
    const counts = { level1: 0, level2: 0, level3: 0 };
    for (const lvl of levelMap.values()) {
      if (lvl === 1) counts.level1 += 1;
      else if (lvl === 2) counts.level2 += 1;
      else if (lvl === 3) counts.level3 += 1;
    }

    let totalReferredSold = "0";
    if (levelMap.size > 0) {
      const ids = Array.from(levelMap.keys());
      const rows = await db
        .select({
          total: sql<string>`COALESCE(SUM(${sellOrdersTable.sellAmountUsdt}), 0)::text`,
        })
        .from(sellOrdersTable)
        .where(
          and(
            inArray(sellOrdersTable.userId, ids),
            eq(sellOrdersTable.status, "PAYMENT_APPROVED"),
          ),
        );
      totalReferredSold = rows[0]?.total ?? "0";
    }

    const commissionRows = await db
      .select({
        commissionUsdt: referralCommissionsTable.commissionUsdt,
        status: referralCommissionsTable.status,
      })
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.beneficiaryUserId, userId));
    let total = "0";
    let pending = "0";
    let credited = "0";
    for (const row of commissionRows) {
      total = decimalAdd(total, row.commissionUsdt);
      if (row.status === "CREDITED") credited = decimalAdd(credited, row.commissionUsdt);
      else if (row.status === "PENDING") pending = decimalAdd(pending, row.commissionUsdt);
    }

    return res.json({
      referralCode,
      referralLink,
      level1Count: counts.level1,
      level2Count: counts.level2,
      level3Count: counts.level3,
      totalReferredSoldUsdt: totalReferredSold,
      totalCommissionUsdt: total,
      pendingCommissionUsdt: pending,
      creditedCommissionUsdt: credited,
      levelPercents: {
        level1: settings.referralLevel1Percent.toString(),
        level2: settings.referralLevel2Percent.toString(),
        level3: settings.referralLevel3Percent.toString(),
      },
    });
  }),
);

router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const levelMap = await buildLevelMap(userId);
    if (levelMap.size === 0) return res.json([]);
    const userIds = Array.from(levelMap.keys());
    const users = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(inArray(usersTable.id, userIds));

    // Aggregate sold amounts and commissions per source user
    const soldRows = await db
      .select({
        userId: sellOrdersTable.userId,
        total: sql<string>`COALESCE(SUM(${sellOrdersTable.sellAmountUsdt}), 0)::text`,
      })
      .from(sellOrdersTable)
      .where(
        and(
          inArray(sellOrdersTable.userId, userIds),
          eq(sellOrdersTable.status, "PAYMENT_APPROVED"),
        ),
      )
      .groupBy(sellOrdersTable.userId);
    const soldMap = new Map(soldRows.map((r) => [r.userId, r.total]));

    const commissionRows = await db
      .select({
        sourceUserId: referralCommissionsTable.sourceUserId,
        total: sql<string>`COALESCE(SUM(${referralCommissionsTable.commissionUsdt}), 0)::text`,
      })
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.beneficiaryUserId, userId))
      .groupBy(referralCommissionsTable.sourceUserId);
    const commissionMap = new Map(
      commissionRows.map((r) => [r.sourceUserId, r.total]),
    );

    return res.json(
      users
        .map((u) => ({
          userId: u.id,
          maskedEmail: maskEmail(u.email),
          name: u.name,
          level: levelMap.get(u.id) ?? 0,
          joinedAt: u.createdAt,
          totalSoldUsdt: soldMap.get(u.id) ?? "0",
          commissionGeneratedUsdt: commissionMap.get(u.id) ?? "0",
        }))
        .sort((a, b) => a.level - b.level || b.totalSoldUsdt.localeCompare(a.totalSoldUsdt))
    );
  }),
);

router.get(
  "/commissions",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const rows = await db
      .select({
        commission: referralCommissionsTable,
        sourceEmail: usersTable.email,
        orderNumber: sellOrdersTable.orderNumber,
      })
      .from(referralCommissionsTable)
      .leftJoin(
        usersTable,
        eq(usersTable.id, referralCommissionsTable.sourceUserId),
      )
      .leftJoin(
        sellOrdersTable,
        eq(sellOrdersTable.id, referralCommissionsTable.sourceOrderId),
      )
      .where(eq(referralCommissionsTable.beneficiaryUserId, userId))
      .orderBy(desc(referralCommissionsTable.createdAt))
      .limit(200);
    return res.json(
      rows.map((r) => ({
        id: r.commission.id,
        beneficiaryUserId: r.commission.beneficiaryUserId,
        sourceUserId: r.commission.sourceUserId,
        sourceUserMaskedEmail: maskEmail(r.sourceEmail),
        sourceOrderId: r.commission.sourceOrderId,
        sourceOrderNumber: r.orderNumber ?? "",
        level: r.commission.level,
        commissionPercent: r.commission.commissionPercent,
        sourceSoldUsdt: r.commission.sourceSoldUsdt,
        commissionUsdt: r.commission.commissionUsdt,
        status: r.commission.status,
        createdAt: r.commission.createdAt,
        creditedAt: r.commission.creditedAt,
      })),
    );
  }),
);

export default router;
