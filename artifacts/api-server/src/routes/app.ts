import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { db, appInstallsTable } from "@workspace/db";
import { and, eq, gte, sql } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { TrackAppInstallBody } from "@workspace/api-zod";

const router: IRouter = Router();

// Public, anonymous endpoint — keep it cheap and abuse-resistant.
const installEventLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 20, // per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
});

const installStatsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

router.post(
  "/install-event",
  installEventLimiter,
  asyncHandler(async (req, res) => {
    const parsed = TrackAppInstallBody.parse(req.body);

    // Hard cap any user-controlled string we persist
    const safeSource = (parsed.source ?? "landing_page").slice(0, 64);
    const safeUserAgent = (req.get("user-agent") ?? "").slice(0, 256) || null;

    await db.insert(appInstallsTable).values({
      platform: parsed.platform,
      outcome: parsed.outcome,
      source: safeSource,
      userAgent: safeUserAgent,
      ipHash: null, // Pseudonymous IP fingerprints are not worth the privacy/security tradeoff for a public counter.
    });

    return res.json({ success: true });
  }),
);

router.get(
  "/install-stats",
  installStatsLimiter,
  asyncHandler(async (_req, res) => {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // "Installs" should mean accepted PWA installs OR iOS instructions clicks
    // (best proxy for actual user intent on iOS where outcome is unobservable).
    const isInstall = sql`${appInstallsTable.outcome} in ('accepted', 'ios_instructions', 'hero_apk')`;

    const [totalRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(appInstallsTable)
      .where(isInstall);

    const [recentRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(appInstallsTable)
      .where(and(isInstall, gte(appInstallsTable.createdAt, dayAgo)));

    return res.json({
      total: totalRow?.count ?? 0,
      last24h: recentRow?.count ?? 0,
    });
  }),
);

export default router;
