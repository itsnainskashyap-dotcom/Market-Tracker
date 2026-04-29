import { Router, type IRouter } from "express";
import { db, fundsTable } from "@workspace/db";
import { eq, asc, desc } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";

const router: IRouter = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(fundsTable)
      .where(eq(fundsTable.isActive, true))
      .orderBy(desc(fundsTable.priority), asc(fundsTable.id));
    return res.json(rows);
  }),
);

export default router;
