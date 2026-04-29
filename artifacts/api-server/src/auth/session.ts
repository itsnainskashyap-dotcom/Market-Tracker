import session, { type Store } from "express-session";
import connectPgSimple from "connect-pg-simple";
import type { RequestHandler } from "express";
import { pool } from "@workspace/db";
import { env } from "../lib/env";

export function buildSessionMiddleware(): RequestHandler {
  const PgSession = connectPgSimple(session);
  const store: Store = new PgSession({
    pool,
    tableName: "session",
    createTableIfMissing: false,
  });

  return session({
    store,
    name: "usdtmarket.sid",
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.isProd,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  });
}

declare module "express-session" {
  interface SessionData {
    pendingReferralCode?: string;
    returnTo?: string;
  }
}
