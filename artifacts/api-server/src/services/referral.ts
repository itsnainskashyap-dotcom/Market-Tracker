import {
  db,
  referralRelationsTable,
  referralCommissionsTable,
  walletsTable,
  walletTransactionsTable,
  notificationsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { decimalAdd, decimalMul } from "../lib/number";
import { getPlatformSettings } from "../lib/settings";
import { logger } from "../lib/logger";

export interface ReferralChainEntry {
  userId: number;
  level: number;
}

export async function getReferralChain(
  userId: number,
  maxLevels = 3,
): Promise<ReferralChainEntry[]> {
  const chain: ReferralChainEntry[] = [];
  let currentUserId = userId;
  for (let level = 1; level <= maxLevels; level += 1) {
    const rows = await db
      .select({ referrerId: referralRelationsTable.referrerId })
      .from(referralRelationsTable)
      .where(eq(referralRelationsTable.userId, currentUserId))
      .limit(1);
    if (rows.length === 0) break;
    const referrerId = rows[0].referrerId;
    if (chain.some((c) => c.userId === referrerId)) break; // cycle guard
    chain.push({ userId: referrerId, level });
    currentUserId = referrerId;
  }
  return chain;
}

export interface CreditCommissionsInput {
  sourceUserId: number;
  sourceOrderId: number;
  soldUsdt: string;
}

export async function creditReferralCommissionsForOrder(
  input: CreditCommissionsInput,
): Promise<void> {
  const settings = await getPlatformSettings();
  const percents = [
    settings.referralLevel1Percent,
    settings.referralLevel2Percent,
    settings.referralLevel3Percent,
  ];
  const chain = await getReferralChain(input.sourceUserId, 3);
  if (chain.length === 0) return;

  // Idempotency: if commissions for (sourceOrderId, level) already exist, skip
  const existing = await db
    .select({
      level: referralCommissionsTable.level,
    })
    .from(referralCommissionsTable)
    .where(eq(referralCommissionsTable.sourceOrderId, input.sourceOrderId));
  const existingLevels = new Set(existing.map((row) => row.level));

  for (const entry of chain) {
    if (existingLevels.has(entry.level)) continue;
    const percent = percents[entry.level - 1];
    if (!percent || percent <= 0) continue;
    const commissionUsdt = decimalMul(input.soldUsdt, percent / 100, 6);
    if (commissionUsdt === "0") continue;

    await db.transaction(async (tx) => {
      const insertedCommission = await tx
        .insert(referralCommissionsTable)
        .values({
          beneficiaryUserId: entry.userId,
          sourceUserId: input.sourceUserId,
          sourceOrderId: input.sourceOrderId,
          level: entry.level,
          commissionPercent: percent.toString(),
          sourceSoldUsdt: input.soldUsdt,
          commissionUsdt,
          status: "CREDITED",
          creditedAt: new Date(),
        })
        .returning({ id: referralCommissionsTable.id });

      // Update wallet
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, entry.userId))
        .limit(1);
      if (walletRows.length === 0) {
        // Create wallet if missing (defensive)
        const inserted = await tx
          .insert(walletsTable)
          .values({
            userId: entry.userId,
            availableUsdt: commissionUsdt,
            referralEarnedUsdt: commissionUsdt,
          })
          .returning();
        const newWallet = inserted[0];
        await tx.insert(walletTransactionsTable).values({
          userId: entry.userId,
          walletId: newWallet.id,
          type: "REFERRAL_COMMISSION",
          status: "CONFIRMED",
          amountUsdt: commissionUsdt,
          balanceAfterAvailable: newWallet.availableUsdt,
          relatedOrderId: input.sourceOrderId,
          note: `Level ${entry.level} referral commission`,
        });
      } else {
        const wallet = walletRows[0];
        const newAvailable = decimalAdd(wallet.availableUsdt, commissionUsdt);
        const newReferral = decimalAdd(
          wallet.referralEarnedUsdt,
          commissionUsdt,
        );
        await tx
          .update(walletsTable)
          .set({
            availableUsdt: newAvailable,
            referralEarnedUsdt: newReferral,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id));
        await tx.insert(walletTransactionsTable).values({
          userId: entry.userId,
          walletId: wallet.id,
          type: "REFERRAL_COMMISSION",
          status: "CONFIRMED",
          amountUsdt: commissionUsdt,
          balanceAfterAvailable: newAvailable,
          relatedOrderId: input.sourceOrderId,
          note: `Level ${entry.level} referral commission`,
        });
      }

      await tx.insert(notificationsTable).values({
        userId: entry.userId,
        type: "REFERRAL_COMMISSION_CREDITED",
        title: "Referral commission credited",
        message: `You earned ${commissionUsdt} USDT (Level ${entry.level} commission)`,
        relatedOrderId: input.sourceOrderId,
      });
    });
    logger.info(
      {
        beneficiary: entry.userId,
        level: entry.level,
        commission: commissionUsdt,
      },
      "Referral commission credited",
    );
  }
}

export const _and = and;
