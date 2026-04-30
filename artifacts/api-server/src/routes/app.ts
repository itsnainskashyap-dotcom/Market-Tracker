import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { db, appInstallsTable } from "@workspace/db";
import { and, eq, gte, sql } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { TrackAppInstallBody } from "@workspace/api-zod";
import path from "node:path";
import fs from "node:fs";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// Resolve the APK file at runtime by trying a list of candidate paths.
// The api-server runs from the monorepo root in production (cwd-based),
// while in dev the file lives next to the Vite project's `public/` folder.
function locateApkFile(): string | null {
  const candidates = [
    // Built static output (deployed)
    path.resolve(process.cwd(), "artifacts/usdtmarket/dist/public/usdtmarket.apk"),
    // Source public dir (dev / before vite build)
    path.resolve(process.cwd(), "artifacts/usdtmarket/public/usdtmarket.apk"),
    // If cwd is the api-server dist itself
    path.resolve(process.cwd(), "../usdtmarket/dist/public/usdtmarket.apk"),
    path.resolve(process.cwd(), "../usdtmarket/public/usdtmarket.apk"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    } catch {
      /* ignore */
    }
  }
  return null;
}

// Public APK download endpoint with explicit Android package MIME so the file
// is saved as .apk (not .zip) regardless of the upstream static handler.
router.get(
  "/apk",
  asyncHandler(async (_req, res) => {
    const apkPath = locateApkFile();
    if (!apkPath) {
      logger.error({ cwd: process.cwd() }, "APK file not found");
      res.status(404).json({ error: "APK not available" });
      return;
    }
    const stat = fs.statSync(apkPath);
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="USDTMarket.apk"',
    );
    res.setHeader("Content-Length", String(stat.size));
    res.setHeader("Cache-Control", "public, max-age=300");
    res.setHeader("X-Content-Type-Options", "nosniff");
    fs.createReadStream(apkPath).pipe(res);
  }),
);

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
