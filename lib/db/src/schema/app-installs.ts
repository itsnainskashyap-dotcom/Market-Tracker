import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";

/**
 * Lightweight tracking of app install / download attempts from the landing page.
 * Anonymous: no PII required, just enough to count and segment by platform.
 */
export const appInstallsTable = pgTable("app_installs", {
  id: serial("id").primaryKey(),
  platform: text("platform").notNull(), // "android" | "ios" | "desktop" | "unknown"
  outcome: text("outcome").notNull(), // "prompted" | "accepted" | "dismissed" | "ios_instructions" | "manual_link"
  source: text("source"), // "landing_page" | "download_page" | etc.
  userAgent: text("user_agent"),
  ipHash: text("ip_hash"), // optional anonymized IP fingerprint, never raw IP
  userId: integer("user_id"), // optional, only if user is logged in at install time
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export type AppInstall = typeof appInstallsTable.$inferSelect;
export type NewAppInstall = typeof appInstallsTable.$inferInsert;
