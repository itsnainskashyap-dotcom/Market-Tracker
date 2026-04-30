import { db, platformSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface PlatformSettings {
  platformName: string;
  maintenanceMode: boolean;
  referralLevel1Percent: number;
  referralLevel2Percent: number;
  referralLevel3Percent: number;
  orderExpiryMinutes: number;
  blockchainAmountTolerancePercent: number;
  minWalletDepositUsdt: number;
  maxWalletDepositUsdt: number;
  supportContact: string;
  legalDisclaimer: string;
  mockBlockchainVerification: boolean;
  payoutMethodUpiEnabled: boolean;
  payoutMethodImpsEnabled: boolean;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: "USDTMarket",
  maintenanceMode: false,
  referralLevel1Percent: 5,
  referralLevel2Percent: 2,
  referralLevel3Percent: 1,
  orderExpiryMinutes: 60,
  blockchainAmountTolerancePercent: 1,
  minWalletDepositUsdt: 10,
  maxWalletDepositUsdt: 1000000,
  supportContact: "support@usdtmarket.example",
  legalDisclaimer:
    "Trading USDT involves risk. Please verify all transaction details before submitting.",
  mockBlockchainVerification: false,
  payoutMethodUpiEnabled: true,
  payoutMethodImpsEnabled: true,
};

let cache: { value: PlatformSettings; loadedAt: number } | null = null;
const CACHE_TTL_MS = 30 * 1000;

export async function getPlatformSettings(
  forceReload = false,
): Promise<PlatformSettings> {
  const now = Date.now();
  if (!forceReload && cache && now - cache.loadedAt < CACHE_TTL_MS) {
    return cache.value;
  }
  const rows = await db
    .select()
    .from(platformSettingsTable)
    .where(eq(platformSettingsTable.key, "platform"))
    .limit(1);
  if (rows.length === 0) {
    cache = { value: DEFAULT_SETTINGS, loadedAt: now };
    return DEFAULT_SETTINGS;
  }
  const stored = rows[0].value as Partial<PlatformSettings>;
  const merged: PlatformSettings = { ...DEFAULT_SETTINGS, ...stored };
  cache = { value: merged, loadedAt: now };
  return merged;
}

export async function updatePlatformSettings(
  patch: Partial<PlatformSettings>,
): Promise<PlatformSettings> {
  const current = await getPlatformSettings(true);
  const next: PlatformSettings = { ...current, ...patch };
  const existing = await db
    .select({ id: platformSettingsTable.id })
    .from(platformSettingsTable)
    .where(eq(platformSettingsTable.key, "platform"))
    .limit(1);
  if (existing.length === 0) {
    await db.insert(platformSettingsTable).values({
      key: "platform",
      value: next,
    });
  } else {
    await db
      .update(platformSettingsTable)
      .set({ value: next, updatedAt: new Date() })
      .where(eq(platformSettingsTable.key, "platform"));
  }
  cache = { value: next, loadedAt: Date.now() };
  return next;
}

export function invalidateSettingsCache(): void {
  cache = null;
}
