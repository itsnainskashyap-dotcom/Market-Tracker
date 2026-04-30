import { Router, type IRouter, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { db, usersTable, userProfilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { BadRequest, Unauthorized } from "../lib/errors";
import {
  loginUserWithPassword,
  registerUserWithPassword,
} from "../auth/passport";

const router: IRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const meLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

const registerSchema = z.object({
  email: z.string().email("Enter a valid email address").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  name: z
    .string()
    .max(80, "Name is too long")
    .optional()
    .nullable()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined)),
  referralCode: z
    .string()
    .max(32)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined)),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address").max(254),
  password: z.string().min(1, "Password is required").max(128),
});

function clientIp(req: Request): string | null {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) {
    return xff.split(",")[0]?.trim() ?? null;
  }
  return req.ip ?? null;
}

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!req.session?.regenerate) return resolve();
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

async function loadFullUser(userId: number) {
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
    .where(eq(usersTable.id, userId))
    .limit(1);
  if (rows.length === 0) return null;
  const u = rows[0];
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    isAdmin: u.isAdmin,
    isSuspended: u.isSuspended,
    kycStatus: u.kycStatus,
    referralCode: u.referralCode ?? "",
  };
}

router.get(
  "/me",
  meLimiter,
  asyncHandler(async (req, res) => {
    const userId = req.session?.userId;
    if (!userId) {
      return res.json({ authenticated: false, user: null });
    }
    const user = await loadFullUser(userId);
    if (!user) {
      // Stale session for a deleted user — clear it.
      req.session?.destroy(() => {});
      return res.json({ authenticated: false, user: null });
    }
    return res.json({ authenticated: true, user });
  }),
);

router.post(
  "/register",
  registerLimiter,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequest(
        parsed.error.issues[0]?.message ?? "Invalid input",
        "VALIDATION_FAILED",
      );
    }
    const { email, password, name, referralCode } = parsed.data;
    const finalName =
      (name && name.trim()) || email.trim().toLowerCase().split("@")[0];
    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? (req.headers["user-agent"] as string)
        : null;
    const result = await registerUserWithPassword({
      email,
      password,
      name: finalName,
      pendingReferralCode:
        referralCode ?? req.session?.pendingReferralCode ?? null,
      sourceIp: clientIp(req),
      userAgent,
    });
    const pending = req.session?.pendingReferralCode;
    await regenerateSession(req);
    if (req.session) {
      req.session.userId = result.sessionUser.id;
      // pendingReferralCode was already consumed by registerUserWithPassword.
      if (pending) delete req.session.pendingReferralCode;
    }
    const user = await loadFullUser(result.sessionUser.id);
    return res.json({ authenticated: true, user });
  }),
);

router.post(
  "/login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequest(
        parsed.error.issues[0]?.message ?? "Invalid input",
        "VALIDATION_FAILED",
      );
    }
    const result = await loginUserWithPassword(parsed.data);
    if (!result) {
      throw new Unauthorized("Invalid email or password");
    }
    // Regenerate the session ID on privilege change to prevent session fixation.
    await regenerateSession(req);
    if (req.session) {
      req.session.userId = result.sessionUser.id;
    }
    const user = await loadFullUser(result.sessionUser.id);
    return res.json({ authenticated: true, user });
  }),
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    await new Promise<void>((resolve) => {
      req.session?.destroy(() => resolve());
    });
    res.clearCookie("usdtmarket.sid");
    return res.json({ success: true });
  }),
);

export default router;
