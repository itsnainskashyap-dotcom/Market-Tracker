import type { Request, Response, NextFunction, RequestHandler } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { SessionUser } from "./passport";
import { Forbidden, Unauthorized } from "../lib/errors";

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

export const requireAdmin: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const u = (req as AuthedRequest).authedUser;
  if (!u || !u.isAdmin) {
    return next(new Forbidden("Admin privileges required"));
  }
  next();
};

export type { SessionUser };
