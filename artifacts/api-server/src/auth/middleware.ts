import type { Request, Response, NextFunction, RequestHandler } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { SessionUser } from "./passport";
import { Forbidden, Unauthorized } from "../lib/errors";
import { isAdminEmail } from "../lib/env";

export interface AuthedRequest extends Request {
  authedUser: {
    id: number;
    email: string;
    name: string;
    isAdmin: boolean;
    isSuspended: boolean;
  };
}

export function getSessionUserId(req: Request): number | null {
  const sid = req.session?.userId;
  if (typeof sid === "number" && Number.isFinite(sid)) return sid;
  return null;
}

export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const userId = getSessionUserId(req);
    if (!userId) {
      throw new Unauthorized();
    }
    const rows = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        isAdmin: usersTable.isAdmin,
        isSuspended: usersTable.isSuspended,
      })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (rows.length === 0) {
      throw new Unauthorized();
    }
    const u = rows[0];
    if (u.isSuspended) {
      throw new Forbidden(
        "Your account has been suspended. Please contact support.",
      );
    }
    (req as AuthedRequest).authedUser = u;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Admin gate. Two requirements must BOTH hold on every admin request:
 *   1. The user record has `isAdmin = true` in the database, AND
 *   2. The user's email is on the runtime ADMIN_EMAILS allowlist.
 *
 * Requiring the env-side allowlist on each request means a leaked or
 * compromised admin DB row alone is not enough to access /api/admin/*;
 * an operator must also be currently allow-listed in the deployment env.
 * If ADMIN_EMAILS is unset (empty allowlist) we fall back to the DB flag
 * to allow self-hosted dev environments to function.
 */
export const requireAdmin: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const u = (req as AuthedRequest).authedUser;
  if (!u) {
    return next(new Forbidden("Admin privileges required"));
  }
  if (!u.isAdmin) {
    return next(new Forbidden("Admin privileges required"));
  }
  const allowlist = (process.env["ADMIN_EMAILS"] ?? "").trim();
  if (allowlist.length > 0 && !isAdminEmail(u.email)) {
    return next(new Forbidden("Admin privileges required"));
  }
  next();
};

export type { SessionUser };
