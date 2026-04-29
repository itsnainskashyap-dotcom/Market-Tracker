import type { Request, Response, NextFunction, RequestHandler } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { SessionUser } from "./passport";
import { Forbidden, Unauthorized } from "../lib/errors";

export interface AuthedRequest extends Request {
  user: SessionUser;
  authedUser: {
    id: number;
    email: string;
    name: string;
    isAdmin: boolean;
    isSuspended: boolean;
  };
}

export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const sessionUser = (req as unknown as { user?: SessionUser }).user;
    if (!sessionUser) {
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
      .where(eq(usersTable.id, sessionUser.id))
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
