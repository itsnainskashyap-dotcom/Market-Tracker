import { Router, type IRouter, type Request } from "express";
import passport from "passport";
import rateLimit from "express-rate-limit";
import { db, usersTable, userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { allowDevLogin, env, oauthConfigured } from "../lib/env";
import { upsertGoogleUser, type SessionUser } from "../auth/passport";
import { BadRequest } from "../lib/errors";

const router: IRouter = Router();

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(authLimiter);

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const sessionUser = (req as Request & { user?: SessionUser }).user;
    if (!sessionUser) {
      return res.json({
        authenticated: false,
        loginUrl: oauthConfigured ? "/api/auth/google" : null,
        oauthConfigured,
      });
    }
    const rows = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        avatarUrl: usersTable.avatarUrl,
        isAdmin: usersTable.isAdmin,
        isSuspended: usersTable.isSuspended,
        kycStatus: usersTable.kycStatus,
        referralCode: userProfilesTable.referralCode,
      })
      .from(usersTable)
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .where(eq(usersTable.id, sessionUser.id))
      .limit(1);
    if (rows.length === 0) {
      return res.json({
        authenticated: false,
        loginUrl: oauthConfigured ? "/api/auth/google" : null,
        oauthConfigured,
      });
    }
    const u = rows[0];
    return res.json({
      authenticated: true,
      oauthConfigured,
      user: {
        id: u.id,
        email: u.email,
        name: u.name,
        avatarUrl: u.avatarUrl,
        isAdmin: u.isAdmin,
        isSuspended: u.isSuspended,
        kycStatus: u.kycStatus,
        referralCode: u.referralCode ?? "",
      },
    });
  }),
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    await new Promise<void>((resolve, reject) => {
      const r = req as Request & { logout?: (cb: (err?: unknown) => void) => void };
      if (typeof r.logout === "function") {
        r.logout((err) => (err ? reject(err) : resolve()));
      } else {
        resolve();
      }
    });
    await new Promise<void>((resolve, reject) => {
      req.session?.destroy((err) => (err ? reject(err) : resolve()));
    });
    res.clearCookie("usdtmarket.sid");
    return res.json({ success: true });
  }),
);

router.post(
  "/dev-login",
  asyncHandler(async (req, res) => {
    if (!allowDevLogin) {
      throw new BadRequest("Dev login is not available");
    }
    const body = (req.body ?? {}) as { email?: string; name?: string };
    const email = body.email?.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      throw new BadRequest("Email is required");
    }
    const sessionUser = await upsertGoogleUser({
      email,
      name: body.name?.trim() || email.split("@")[0],
      pendingReferralCode: req.session?.pendingReferralCode ?? null,
      sourceIp: req.ip ?? null,
      userAgent: (req.headers["user-agent"] as string | undefined) ?? null,
    });
    if (req.session?.pendingReferralCode) {
      delete req.session.pendingReferralCode;
    }
    await new Promise<void>((resolve, reject) => {
      const r = req as Request & {
        login?: (user: SessionUser, cb: (err?: unknown) => void) => void;
      };
      if (typeof r.login === "function") {
        r.login(sessionUser, (err) => (err ? reject(err) : resolve()));
      } else {
        resolve();
      }
    });
    return res.json({
      authenticated: true,
      oauthConfigured,
      user: {
        ...sessionUser,
        avatarUrl: null,
        isAdmin: env.adminEmails.includes(sessionUser.email),
        isSuspended: false,
        kycStatus: "NOT_REQUIRED",
        referralCode: "",
      },
    });
  }),
);

// OAuth flow
router.get("/google", (req, res, next) => {
  if (!oauthConfigured) {
    return res
      .status(503)
      .json({ error: "Google OAuth is not configured on the server" });
  }
  // Optional: capture referral code in session
  const ref = (req.query.ref as string | undefined)?.trim();
  if (ref && req.session) {
    req.session.pendingReferralCode = ref;
  }
  return passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account",
  })(req, res, next);
});

router.get("/google/callback", (req, res, next) => {
  if (!oauthConfigured) {
    return res.redirect("/login?error=oauth_not_configured");
  }
  return passport.authenticate("google", {
    failureRedirect: "/login?error=oauth_failed",
    successRedirect: "/",
  })(req, res, next);
});

export default router;
