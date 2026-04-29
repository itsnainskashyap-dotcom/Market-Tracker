import {
  db,
  usersTable,
  userProfilesTable,
  walletsTable,
  referralRelationsTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { isAdminEmail } from "../lib/env";
import { generateUniqueReferralCode } from "../lib/referral-codes";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
}

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string | null | undefined,
): Promise<boolean> {
  if (!hash) return false;
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}

async function ensureProfile(userId: number): Promise<string> {
  const existing = await db
    .select({ id: userProfilesTable.id, code: userProfilesTable.referralCode })
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId))
    .limit(1);
  if (existing.length > 0) return existing[0].code;
  const referralCode = await generateUniqueReferralCode();
  await db.insert(userProfilesTable).values({ userId, referralCode });
  return referralCode;
}

async function ensureWallet(userId: number) {
  const existing = await db
    .select({ id: walletsTable.id })
    .from(walletsTable)
    .where(eq(walletsTable.userId, userId))
    .limit(1);
  if (existing.length > 0) return;
  await db.insert(walletsTable).values({ userId });
}

async function attachReferral(
  userId: number,
  pendingReferralCode: string | null | undefined,
  sourceIp: string | null | undefined,
  userAgent: string | null | undefined,
) {
  if (!pendingReferralCode) return;
  const code = pendingReferralCode.trim().toUpperCase();
  if (!code) return;
  const existing = await db
    .select({ id: referralRelationsTable.id })
    .from(referralRelationsTable)
    .where(eq(referralRelationsTable.userId, userId))
    .limit(1);
  if (existing.length > 0) return;
  const referrer = await db
    .select({ id: userProfilesTable.userId })
    .from(userProfilesTable)
    .where(eq(userProfilesTable.referralCode, code))
    .limit(1);
  if (referrer.length === 0) return;
  if (referrer[0].id === userId) return;
  await db.insert(referralRelationsTable).values({
    userId,
    referrerId: referrer[0].id,
    sourceIp: sourceIp ?? null,
    userAgent: userAgent ?? null,
  });
}

export interface RegisterOptions {
  email: string;
  password: string;
  name: string;
  pendingReferralCode?: string | null;
  sourceIp?: string | null;
  userAgent?: string | null;
}

export interface RegisterResult {
  sessionUser: SessionUser;
  isNew: boolean;
  isAdmin: boolean;
  referralCode: string;
}

export async function registerUserWithPassword(
  options: RegisterOptions,
): Promise<RegisterResult> {
  const email = options.email.trim().toLowerCase();
  const name = options.name.trim();
  const isAdmin = isAdminEmail(email);
  const passwordHash = await hashPassword(options.password);

  // Insert-first, race-safe: rely on the unique index on users.email.
  // onConflictDoNothing returns 0 rows when the email is already taken,
  // which deterministically maps to a 409 below — no read-then-write race window.
  const inserted = await db
    .insert(usersTable)
    .values({
      email,
      name,
      passwordHash,
      isAdmin,
    })
    .onConflictDoNothing({ target: usersTable.email })
    .returning({
      id: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
    });

  if (inserted.length > 0) {
    const u = inserted[0];
    const referralCode = await ensureProfile(u.id);
    await ensureWallet(u.id);
    await attachReferral(
      u.id,
      options.pendingReferralCode,
      options.sourceIp,
      options.userAgent,
    );
    return {
      sessionUser: { id: u.id, email: u.email, name: u.name },
      isNew: true,
      isAdmin,
      referralCode,
    };
  }

  // Conflict path: email already taken. We deliberately do NOT allow claiming an
  // existing record (even one without a password) without an email-verification
  // challenge — otherwise any attacker who knows a legacy email could take over
  // the account by re-registering.
  throw Object.assign(
    new Error("An account with this email already exists"),
    { httpStatus: 409, code: "EMAIL_TAKEN" },
  );
}

export interface LoginOptions {
  email: string;
  password: string;
}

export interface LoginResult {
  sessionUser: SessionUser;
  isAdmin: boolean;
}

export async function loginUserWithPassword(
  options: LoginOptions,
): Promise<LoginResult | null> {
  const email = options.email.trim().toLowerCase();
  const rows = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      name: usersTable.name,
      passwordHash: usersTable.passwordHash,
      isSuspended: usersTable.isSuspended,
    })
    .from(usersTable)
    .where(eq(usersTable.email, email))
    .limit(1);
  if (rows.length === 0) return null;
  const u = rows[0];
  const ok = await verifyPassword(options.password, u.passwordHash);
  if (!ok) return null;
  if (u.isSuspended) {
    throw Object.assign(new Error("Your account has been suspended"), {
      httpStatus: 403,
      code: "ACCOUNT_SUSPENDED",
    });
  }
  // Promote to admin if email is in ADMIN_EMAILS list (idempotent)
  const shouldBeAdmin = isAdminEmail(email);
  if (shouldBeAdmin) {
    await db
      .update(usersTable)
      .set({ isAdmin: true, updatedAt: new Date() })
      .where(eq(usersTable.id, u.id));
  }
  await ensureProfile(u.id);
  await ensureWallet(u.id);
  return {
    sessionUser: { id: u.id, email: u.email, name: u.name },
    isAdmin: shouldBeAdmin,
  };
}

/** Compatibility no-op kept so existing import sites compile during migration. */
export function configurePassport(): void {
  /* email + password auth uses session middleware directly; nothing to set up. */
}
