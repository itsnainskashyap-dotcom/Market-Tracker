import {
  db,
  pool,
  usersTable,
  userProfilesTable,
  walletsTable,
  fundsTable,
  blockchainNetworksTable,
  platformSettingsTable,
} from "./index";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const BCRYPT_ROUNDS = 12;

function getOrGenerateAdminPassword(): { password: string; generated: boolean } {
  const env = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (env && env.length >= 12) {
    return { password: env, generated: false };
  }
  if (env && env.length < 12) {
    throw new Error(
      "ADMIN_BOOTSTRAP_PASSWORD is set but too short (must be >= 12 chars)",
    );
  }
  const generated = randomBytes(18).toString("base64url");
  return { password: generated, generated: true };
}

function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }
  return out;
}

async function ensureUniqueReferralCode(): Promise<string> {
  for (let i = 0; i < 10; i += 1) {
    const code = `R${randomCode(7)}`;
    const existing = await db
      .select({ id: userProfilesTable.id })
      .from(userProfilesTable)
      .where(eq(userProfilesTable.referralCode, code))
      .limit(1);
    if (existing.length === 0) return code;
  }
  throw new Error("Could not generate referral code");
}

async function seedAdmins() {
  const adminEmails = parseAdminEmails(process.env.ADMIN_EMAILS);
  if (adminEmails.length === 0) {
    console.log("[seed] No ADMIN_EMAILS configured — skipping admin seed");
    return;
  }
  for (const email of adminEmails) {
    const existing = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
    if (existing.length > 0) {
      const row = existing[0];
      const updates: Record<string, unknown> = {};
      if (!row.isAdmin) updates.isAdmin = true;
      // Backfill a usable password hash for legacy admin rows that were
      // seeded before email/password auth landed (otherwise login is
      // impossible for the seeded admin).
      let bootstrapPasswordToPrint: string | null = null;
      if (!row.passwordHash) {
        const { password, generated } = getOrGenerateAdminPassword();
        updates.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        if (generated) bootstrapPasswordToPrint = password;
      }
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = new Date();
        await db
          .update(usersTable)
          .set(updates)
          .where(eq(usersTable.id, row.id));
        const parts: string[] = [];
        if (updates.isAdmin) parts.push("promoted to admin");
        if (updates.passwordHash) parts.push("password hash backfilled");
        console.log(`[seed] ${email}: ${parts.join(", ")}`);
        if (bootstrapPasswordToPrint) {
          console.log(
            `[seed] !! TEMP PASSWORD for ${email}: ${bootstrapPasswordToPrint}`,
          );
          console.log(
            `[seed] !! Set ADMIN_BOOTSTRAP_PASSWORD to control this in future runs.`,
          );
        }
      } else {
        console.log(`[seed] Admin ${email} already exists`);
      }
      continue;
    }
    const { password, generated } = getOrGenerateAdminPassword();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const inserted = await db
      .insert(usersTable)
      .values({
        email,
        name: email.split("@")[0],
        isAdmin: true,
        passwordHash,
      })
      .returning();
    const userId = inserted[0].id;
    const referralCode = await ensureUniqueReferralCode();
    await db.insert(userProfilesTable).values({ userId, referralCode });
    await db.insert(walletsTable).values({ userId });
    console.log(
      `[seed] Created admin ${email} (referral code ${referralCode})`,
    );
    if (generated) {
      console.log(`[seed] !! TEMP PASSWORD for ${email}: ${password}`);
      console.log(
        `[seed] !! Set ADMIN_BOOTSTRAP_PASSWORD to control this in future runs.`,
      );
    } else {
      console.log(
        `[seed] Admin password set from ADMIN_BOOTSTRAP_PASSWORD env var.`,
      );
    }
  }
}

async function seedFunds() {
  const defaults = [
    {
      fundName: "premium-fund",
      displayName: "Premium Fund",
      description: "Best rate. Slightly slower payout (up to 2 hours).",
      exchangeRateInrPerUsdt: "88.00",
      minSellUsdt: "10",
      maxSellUsdt: "500000",
      feePercentage: "0.50",
      priority: 30,
    },
    {
      fundName: "fast-fund",
      displayName: "Fast Fund",
      description: "Quick payout within 30 minutes.",
      exchangeRateInrPerUsdt: "87.00",
      minSellUsdt: "10",
      maxSellUsdt: "200000",
      feePercentage: "0.75",
      priority: 20,
    },
    {
      fundName: "bulk-fund",
      displayName: "Bulk Fund",
      description: "Higher rate for large sells (≥10,000 USDT).",
      exchangeRateInrPerUsdt: "89.00",
      minSellUsdt: "10000",
      maxSellUsdt: "2000000",
      feePercentage: "0.25",
      priority: 10,
    },
  ];
  for (const f of defaults) {
    const existing = await db
      .select({ id: fundsTable.id })
      .from(fundsTable)
      .where(eq(fundsTable.fundName, f.fundName))
      .limit(1);
    if (existing.length > 0) {
      console.log(`[seed] Fund ${f.fundName} already exists`);
      continue;
    }
    await db.insert(fundsTable).values({ ...f, isActive: true });
    console.log(`[seed] Created fund ${f.fundName}`);
  }
}

async function seedNetworks() {
  const defaults = [
    {
      chainName: "Tron (TRC20)",
      chainKey: "TRC20" as const,
      tokenContractAddress: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
      depositAddress: "TXYZreplaceMeWithRealTronDepositAddress",
      requiredConfirmations: 19,
      explorerUrlPattern: "https://tronscan.org/#/transaction/{txHash}",
      networkFeeNote: "Lowest network fees. Recommended for most users.",
      priority: 40,
    },
    {
      chainName: "Ethereum (ERC20)",
      chainKey: "ERC20" as const,
      tokenContractAddress: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
      depositAddress: "0xreplaceMeWithRealEthereumDepositAddress",
      requiredConfirmations: 12,
      explorerUrlPattern: "https://etherscan.io/tx/{txHash}",
      networkFeeNote: "Higher gas fees. Use only when needed.",
      priority: 20,
    },
    {
      chainName: "Binance Smart Chain (BEP20)",
      chainKey: "BEP20" as const,
      tokenContractAddress: "0x55d398326f99059fF775485246999027B3197955",
      depositAddress: "0xreplaceMeWithRealBscDepositAddress",
      requiredConfirmations: 15,
      explorerUrlPattern: "https://bscscan.com/tx/{txHash}",
      networkFeeNote: "Low fees, fast confirmations.",
      priority: 30,
    },
    {
      chainName: "Polygon",
      chainKey: "POLYGON" as const,
      tokenContractAddress: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
      depositAddress: "0xreplaceMeWithRealPolygonDepositAddress",
      requiredConfirmations: 30,
      explorerUrlPattern: "https://polygonscan.com/tx/{txHash}",
      networkFeeNote: "Very low fees, longer confirmation time.",
      priority: 10,
    },
  ];
  for (const n of defaults) {
    const existing = await db
      .select({ id: blockchainNetworksTable.id })
      .from(blockchainNetworksTable)
      .where(eq(blockchainNetworksTable.chainKey, n.chainKey))
      .limit(1);
    if (existing.length > 0) {
      console.log(`[seed] Network ${n.chainKey} already exists`);
      continue;
    }
    await db.insert(blockchainNetworksTable).values({
      ...n,
      tokenSymbol: "USDT",
      isActive: true,
      minDeposit: "10",
    });
    console.log(`[seed] Created network ${n.chainKey}`);
  }
}

async function seedSettings() {
  const existing = await db
    .select()
    .from(platformSettingsTable)
    .where(eq(platformSettingsTable.key, "platform"))
    .limit(1);
  if (existing.length > 0) {
    console.log(`[seed] Platform settings already configured`);
    return;
  }
  await db.insert(platformSettingsTable).values({
    key: "platform",
    value: {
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
    },
  });
  console.log(`[seed] Inserted default platform settings`);
}

async function main() {
  console.log("[seed] Starting USDTMarket seed");
  await seedSettings();
  await seedFunds();
  await seedNetworks();
  await seedAdmins();
  console.log("[seed] Done");
}

main()
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
