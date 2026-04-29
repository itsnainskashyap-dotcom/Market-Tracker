import {
  db,
  referralRelationsTable,
  referralCommissionsTable,
  walletsTable,
  walletTransactionsTable,
  notificationsTable,
} from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { decimalMul } from "../lib/number";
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

  for (const entry of chain) {
    const percent = percents[entry.level - 1];
    if (!percent || percent <= 0) continue;
    const commissionUsdt = decimalMul(input.soldUsdt, percent / 100, 6);
    if (commissionUsdt === "0") continue;

    await db.transaction(async (tx) => {
      // Race-safe idempotency: rely on the (sourceOrderId, level) unique index
      // plus ON CONFLICT DO NOTHING. If a parallel worker already inserted the
      // commission row for this (order, level), we will get back zero rows
      // and skip the wallet credit entirely — exactly-once crediting.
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
        .onConflictDoNothing({
          target: [
            referralCommissionsTable.sourceOrderId,
            referralCommissionsTable.level,
          ],
        })
        .returning({ id: referralCommissionsTable.id });

      if (insertedCommission.length === 0) {
        // Another worker already credited this (order, level) — exit cleanly.
        return;
      }

      // Credit the beneficiary wallet under a row lock and use SQL
      // expression updates so two concurrent commission credits to the
      // same wallet cannot lose updates or interleave inconsistently.
      const walletRows = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, entry.userId))
        .for("update")
        .limit(1);
      if (walletRows.length === 0) {
        // Defensive: create the wallet if it doesn't exist (new user with
        // no order history but is a referrer).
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
        const updatedWallet = await tx
          .update(walletsTable)
          .set({
            availableUsdt: sql`${walletsTable.availableUsdt} + ${commissionUsdt}::numeric`,
            referralEarnedUsdt: sql`${walletsTable.referralEarnedUsdt} + ${commissionUsdt}::numeric`,
            updatedAt: new Date(),
          })
          .where(eq(walletsTable.id, wallet.id))
          .returning();
        await tx.insert(walletTransactionsTable).values({
          userId: entry.userId,
          walletId: wallet.id,
          type: "REFERRAL_COMMISSION",
          status: "CONFIRMED",
          amountUsdt: commissionUsdt,
          balanceAfterAvailable: updatedWallet[0].availableUsdt,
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
