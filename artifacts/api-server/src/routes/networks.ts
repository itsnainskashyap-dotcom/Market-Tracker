import { Router, type IRouter } from "express";
import { db, blockchainNetworksTable } from "@workspace/db";
import { eq, asc, desc } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";

const router: IRouter = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(blockchainNetworksTable)
      .where(eq(blockchainNetworksTable.isActive, true))
      .orderBy(
        desc(blockchainNetworksTable.priority),
        asc(blockchainNetworksTable.id),
      );
    return res.json(rows);
  }),
);

export default router;
