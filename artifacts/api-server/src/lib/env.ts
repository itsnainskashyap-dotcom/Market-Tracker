function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);
}

function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter((s) => s.length > 0);
}

function parseReplitDomains(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().replace(/^https?:\/\//, "").replace(/\/+$/, ""))
    .filter((s) => s.length > 0);
}

function deriveAppUrl(): string {
  const explicit = process.env["APP_URL"]?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  // Production deployments expose REPLIT_DOMAINS (comma-separated). Take the first.
  const deployedDomains = parseReplitDomains(process.env["REPLIT_DOMAINS"]);
  if (deployedDomains.length > 0) {
    return `https://${deployedDomains[0]}`;
  }
  const replitDomain = process.env["REPLIT_DEV_DOMAIN"]?.trim();
  if (replitDomain) {
    return `https://${replitDomain.replace(/\/+$/, "")}`;
  }
  return "http://localhost";
}

function resolveSessionSecret(isProd: boolean): string {
  const raw = process.env["SESSION_SECRET"]?.trim() ?? "";
  if (raw.length >= 32) return raw;
  if (isProd) {
    // Fail fast in production if the session secret is missing or too weak.
    throw new Error(
      "SESSION_SECRET must be set in production to a value of at least 32 characters",
    );
  }
  if (raw.length > 0) return raw;
  // Stable dev-only fallback so restarts don't invalidate sessions during local development.
  return "dev-insecure-session-secret-do-not-use-in-prod";
}

function resolveCookieSameSite(): "lax" | "strict" | "none" {
  const raw = process.env["SESSION_COOKIE_SAMESITE"]?.trim().toLowerCase();
  if (raw === "lax" || raw === "strict" || raw === "none") return raw;
  return "lax";
}

const isProd = process.env["NODE_ENV"] === "production";

export const env = {
  nodeEnv: process.env["NODE_ENV"] ?? "development",
  isProd,
  port: process.env["PORT"] ?? "8080",
  databaseUrl: process.env["DATABASE_URL"] ?? "",
  sessionSecret: resolveSessionSecret(isProd),
  cookieSameSite: resolveCookieSameSite(),
  appUrl: deriveAppUrl(),
  allowedOrigins: parseAllowedOrigins(process.env["ALLOWED_ORIGINS"]),
  adminEmails: parseAdminEmails(process.env["ADMIN_EMAILS"]),
  trongridApiKey: process.env["TRONGRID_API_KEY"]?.trim() ?? "",
  etherscanApiKey: process.env["ETHERSCAN_API_KEY"]?.trim() ?? "",
  bscscanApiKey: process.env["BSCSCAN_API_KEY"]?.trim() ?? "",
  polygonscanApiKey: process.env["POLYGONSCAN_API_KEY"]?.trim() ?? "",
};

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return env.adminEmails.includes(email.toLowerCase());
}

/**
 * Build the list of origins allowed to use credentialed requests against this API.
 * - Explicit ALLOWED_ORIGINS env value always wins.
 * - All hosts in REPLIT_DOMAINS (set automatically by Replit autoscale deployments,
 *   and includes secondary / custom domains when configured) are allow-listed.
 * - In dev we also auto-allow the Replit dev domain and common localhost ports.
 */
export function buildAllowedOrigins(): string[] {
  const set = new Set<string>(env.allowedOrigins);
  if (env.appUrl && env.appUrl !== "http://localhost") set.add(env.appUrl);
  // Add EVERY production deployment domain (REPLIT_DOMAINS is comma-separated
  // and may contain primary + custom + secondary domains). Without this,
  // requests from non-primary domains will hit the origin guard and 403.
  for (const host of parseReplitDomains(process.env["REPLIT_DOMAINS"])) {
    set.add(`https://${host}`);
  }
  const replitDomain = process.env["REPLIT_DEV_DOMAIN"]?.trim();
  if (replitDomain) set.add(`https://${replitDomain.replace(/\/+$/, "")}`);
  if (!env.isProd) {
    set.add("http://localhost:5173");
    set.add("http://localhost:3000");
    set.add("http://localhost:8080");
    set.add("http://127.0.0.1:5173");
  }
  return Array.from(set);
}
