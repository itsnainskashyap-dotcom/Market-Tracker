import { db, userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * ALPHABET.length);
    out += ALPHABET.charAt(idx);
  }
  return out;
}

export async function generateUniqueReferralCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `R${randomCode(7)}`;
    const existing = await db
      .select({ id: userProfilesTable.id })
      .from(userProfilesTable)
      .where(eq(userProfilesTable.referralCode, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  throw new Error("Failed to generate unique referral code");
}
