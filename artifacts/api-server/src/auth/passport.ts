import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import {
  db,
  usersTable,
  userProfilesTable,
  walletsTable,
  referralRelationsTable,
} from "@workspace/db";
import { and, eq, isNull } from "drizzle-orm";
import { env, googleCallbackUrl, isAdminEmail, oauthConfigured } from "../lib/env";
import { generateUniqueReferralCode } from "../lib/referral-codes";
import { logger } from "../lib/logger";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
}

passport.serializeUser((user, done) => {
  const sessionUser = user as SessionUser;
  done(null, sessionUser.id);
});

passport.deserializeUser(async (id: unknown, done) => {
  try {
    const userId =
      typeof id === "number" ? id : Number.parseInt(String(id), 10);
    if (!Number.isFinite(userId)) return done(null, false);
    const rows = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (rows.length === 0) return done(null, false);
    const u = rows[0];
    const sessionUser: SessionUser = {
      id: u.id,
      email: u.email,
      name: u.name,
    };
    done(null, sessionUser);
  } catch (err) {
    done(err as Error);
  }
});

export interface UpsertUserOptions {
  googleId?: string | null;
  email: string;
  name: string;
  avatarUrl?: string | null;
  pendingReferralCode?: string | null;
  sourceIp?: string | null;
  userAgent?: string | null;
}

async function ensureProfile(userId: number) {
  const existing = await db
    .select({ id: userProfilesTable.id })
    .from(userProfilesTable)
    .where(eq(userProfilesTable.userId, userId))
    .limit(1);
  if (existing.length > 0) return;
  const referralCode = await generateUniqueReferralCode();
  await db.insert(userProfilesTable).values({ userId, referralCode });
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
    .select({
      id: userProfilesTable.userId,
    })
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

export async function upsertGoogleUser(
  options: UpsertUserOptions,
): Promise<SessionUser> {
  const email = options.email.trim().toLowerCase();
  const isAdmin = isAdminEmail(email);

  // Try google_id match first, then email
  let userRow:
    | {
        id: number;
        email: string;
        name: string;
        isAdmin: boolean;
      }
    | null = null;
  if (options.googleId) {
    const byGoogle = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        isAdmin: usersTable.isAdmin,
      })
      .from(usersTable)
      .where(eq(usersTable.googleId, options.googleId))
      .limit(1);
    if (byGoogle.length > 0) {
      userRow = byGoogle[0];
    }
  }
  if (!userRow) {
    const byEmail = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        isAdmin: usersTable.isAdmin,
      })
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);
    if (byEmail.length > 0) {
      userRow = byEmail[0];
      if (options.googleId) {
        await db
          .update(usersTable)
          .set({
            googleId: options.googleId,
            avatarUrl: options.avatarUrl ?? null,
            isAdmin,
            updatedAt: new Date(),
          })
          .where(eq(usersTable.id, userRow.id));
      }
    }
  }
  if (!userRow) {
    const inserted = await db
      .insert(usersTable)
      .values({
        googleId: options.googleId ?? null,
        email,
        name: options.name,
        avatarUrl: options.avatarUrl ?? null,
        isAdmin,
      })
      .returning({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        isAdmin: usersTable.isAdmin,
      });
    userRow = inserted[0];
  } else if (userRow.isAdmin !== isAdmin) {
    await db
      .update(usersTable)
      .set({ isAdmin, updatedAt: new Date() })
      .where(eq(usersTable.id, userRow.id));
  }

  await ensureProfile(userRow.id);
  await ensureWallet(userRow.id);
  await attachReferral(
    userRow.id,
    options.pendingReferralCode,
    options.sourceIp,
    options.userAgent,
  );

  return {
    id: userRow.id,
    email: userRow.email,
    name: userRow.name,
  };
}

export function configurePassport(): void {
  if (!oauthConfigured) {
    logger.warn(
      "Google OAuth credentials not configured — Google login disabled",
    );
    return;
  }
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.googleClientId,
        clientSecret: env.googleClientSecret,
        callbackURL: googleCallbackUrl(),
        passReqToCallback: true,
      },
      async (req, _accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error("Google account has no email address"));
          }
          const sessionReq = req as unknown as {
            session?: { pendingReferralCode?: string };
            ip?: string;
            headers?: Record<string, string | string[] | undefined>;
          };
          const pendingReferralCode =
            sessionReq.session?.pendingReferralCode ?? null;
          const userAgent = sessionReq.headers?.["user-agent"];
          const ip =
            (sessionReq.headers?.["x-forwarded-for"] as string | undefined)
              ?.split(",")[0]
              ?.trim() ?? sessionReq.ip ?? null;
          const sessionUser = await upsertGoogleUser({
            googleId: profile.id,
            email,
            name: profile.displayName ?? email,
            avatarUrl: profile.photos?.[0]?.value ?? null,
            pendingReferralCode,
            sourceIp: ip,
            userAgent: typeof userAgent === "string" ? userAgent : null,
          });
          if (sessionReq.session) {
            delete sessionReq.session.pendingReferralCode;
          }
          done(null, sessionUser);
        } catch (err) {
          logger.error({ err }, "Google OAuth callback failed");
          done(err as Error);
        }
      },
    ),
  );
}

// Helper: silence unused-import warnings for some lint configs.
export const _unused = { and, isNull };
