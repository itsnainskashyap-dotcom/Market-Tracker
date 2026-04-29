import { Router, type IRouter } from "express";
import { db, notificationsTable } from "@workspace/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const rows = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, userId))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(100);
    return res.json(rows);
  }),
);

router.post(
  "/mark-read",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const body = req.body as { ids?: number[]; all?: boolean };
    if (body.all) {
      const result = await db
        .update(notificationsTable)
        .set({ isRead: true })
        .where(
          and(
            eq(notificationsTable.userId, userId),
            eq(notificationsTable.isRead, false),
          ),
        )
        .returning({ id: notificationsTable.id });
      return res.json({ success: true, count: result.length });
    }
    if (Array.isArray(body.ids) && body.ids.length > 0) {
      const result = await db
        .update(notificationsTable)
        .set({ isRead: true })
        .where(
          and(
            eq(notificationsTable.userId, userId),
            inArray(notificationsTable.id, body.ids),
          ),
        )
        .returning({ id: notificationsTable.id });
      return res.json({ success: true, count: result.length });
    }
    return res.json({ success: true, count: 0 });
  }),
);

export default router;
