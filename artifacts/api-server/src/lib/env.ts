function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);
}

function deriveAppUrl(): string {
  const explicit = process.env["APP_URL"]?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const replitDomain = process.env["REPLIT_DEV_DOMAIN"]?.trim();
  if (replitDomain) {
    return `https://${replitDomain.replace(/\/+$/, "")}`;
  }
  return "http://localhost";
}

export const env = {
  nodeEnv: process.env["NODE_ENV"] ?? "development",
  isProd: process.env["NODE_ENV"] === "production",
  port: process.env["PORT"] ?? "8080",
  databaseUrl: process.env["DATABASE_URL"] ?? "",
  sessionSecret: process.env["SESSION_SECRET"] ?? "dev-insecure-session-secret",
  appUrl: deriveAppUrl(),
  googleClientId: process.env["GOOGLE_CLIENT_ID"]?.trim() ?? "",
  googleClientSecret: process.env["GOOGLE_CLIENT_SECRET"]?.trim() ?? "",
  adminEmails: parseAdminEmails(process.env["ADMIN_EMAILS"]),
  trongridApiKey: process.env["TRONGRID_API_KEY"]?.trim() ?? "",
  etherscanApiKey: process.env["ETHERSCAN_API_KEY"]?.trim() ?? "",
  bscscanApiKey: process.env["BSCSCAN_API_KEY"]?.trim() ?? "",
  polygonscanApiKey: process.env["POLYGONSCAN_API_KEY"]?.trim() ?? "",
};

export const oauthConfigured = Boolean(
  env.googleClientId && env.googleClientSecret,
);

export const allowDevLogin = !env.isProd;

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return env.adminEmails.includes(email.toLowerCase());
}

export function googleCallbackUrl(): string {
  return `${env.appUrl}/api/auth/google/callback`;
}
