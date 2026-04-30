import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  userProfilesTable,
  payoutMethodsTable,
} from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { asyncHandler } from "../lib/async-handler";
import { requireAuth, type AuthedRequest } from "../auth/middleware";
import { BadRequest, Forbidden, NotFound } from "../lib/errors";
import { maskAccountNumber, maskUpiId } from "../lib/masking";
import { getPlatformSettings } from "../lib/settings";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const rows = await db
      .select({
        u: usersTable,
        p: userProfilesTable,
      })
      .from(usersTable)
      .leftJoin(
        userProfilesTable,
        eq(userProfilesTable.userId, usersTable.id),
      )
      .where(eq(usersTable.id, userId))
      .limit(1);
    if (rows.length === 0) throw new NotFound("User not found");
    const r = rows[0];
    return res.json({
      user: {
        id: r.u.id,
        email: r.u.email,
        name: r.u.name,
        avatarUrl: r.u.avatarUrl,
        isAdmin: r.u.isAdmin,
        isSuspended: r.u.isSuspended,
        kycStatus: r.u.kycStatus,
        referralCode: r.p?.referralCode ?? "",
      },
      referralCode: r.p?.referralCode ?? "",
      notifyOrderUpdates: r.p?.notifyOrderUpdates ?? true,
      notifyReferralEarnings: r.p?.notifyReferralEarnings ?? true,
    });
  }),
);

router.patch(
  "/",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const body = req.body as {
      notifyOrderUpdates?: boolean;
      notifyReferralEarnings?: boolean;
    };
    const patch: Partial<{
      notifyOrderUpdates: boolean;
      notifyReferralEarnings: boolean;
    }> = {};
    if (typeof body.notifyOrderUpdates === "boolean")
      patch.notifyOrderUpdates = body.notifyOrderUpdates;
    if (typeof body.notifyReferralEarnings === "boolean")
      patch.notifyReferralEarnings = body.notifyReferralEarnings;
    if (Object.keys(patch).length > 0) {
      await db
        .update(userProfilesTable)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(userProfilesTable.userId, userId));
    }
    const rows = await db
      .select()
      .from(userProfilesTable)
      .where(eq(userProfilesTable.userId, userId))
      .limit(1);
    const userRows = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);
    const u = userRows[0];
    const p = rows[0];
    return res.json({
      user: {
        id: u.id,
        email: u.email,
        name: u.name,
        avatarUrl: u.avatarUrl,
        isAdmin: u.isAdmin,
        isSuspended: u.isSuspended,
        kycStatus: u.kycStatus,
        referralCode: p?.referralCode ?? "",
      },
      referralCode: p?.referralCode ?? "",
      notifyOrderUpdates: p?.notifyOrderUpdates ?? true,
      notifyReferralEarnings: p?.notifyReferralEarnings ?? true,
    });
  }),
);

router.get(
  "/payout-methods",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const rows = await db
      .select()
      .from(payoutMethodsTable)
      .where(eq(payoutMethodsTable.userId, userId))
      .orderBy(desc(payoutMethodsTable.isDefault), desc(payoutMethodsTable.createdAt));
    return res.json(
      rows.map((m) => ({
        id: m.id,
        type: m.type,
        label: m.label,
        accountHolderName: m.accountHolderName,
        accountNumberMasked: maskAccountNumber(m.accountNumber),
        ifsc: m.ifsc,
        bankName: m.bankName,
        upiIdMasked: maskUpiId(m.upiId),
        phone: m.phone,
        notes: m.notes,
        isDefault: m.isDefault,
        createdAt: m.createdAt,
      })),
    );
  }),
);

router.post(
  "/payout-methods",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const body = req.body as {
      type?: string;
      label?: string;
      accountHolderName?: string;
      accountNumber?: string;
      ifsc?: string;
      bankName?: string;
      upiId?: string;
      phone?: string;
      notes?: string;
      isDefault?: boolean;
    };
    if (body.type !== "BANK" && body.type !== "UPI") {
      throw new BadRequest("type must be BANK or UPI");
    }
    const settings = await getPlatformSettings();
    if (body.type === "UPI" && !settings.payoutMethodUpiEnabled) {
      throw new BadRequest("UPI payouts are currently disabled by the platform");
    }
    if (body.type === "BANK" && !settings.payoutMethodImpsEnabled) {
      throw new BadRequest("IMPS / Bank transfer payouts are currently disabled by the platform");
    }
    if (!body.label?.trim() || !body.accountHolderName?.trim()) {
      throw new BadRequest("label and accountHolderName are required");
    }
    if (body.type === "BANK" && (!body.accountNumber?.trim() || !body.ifsc?.trim())) {
      throw new BadRequest("Bank methods require accountNumber and IFSC");
    }
    if (body.type === "UPI" && !body.upiId?.trim()) {
      throw new BadRequest("UPI methods require upiId");
    }

    if (body.isDefault) {
      await db
        .update(payoutMethodsTable)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(payoutMethodsTable.userId, userId));
    }

    const inserted = await db
      .insert(payoutMethodsTable)
      .values({
        userId,
        type: body.type,
        label: body.label.trim(),
        accountHolderName: body.accountHolderName.trim(),
        accountNumber: body.accountNumber?.trim() ?? null,
        ifsc: body.ifsc?.trim() ?? null,
        bankName: body.bankName?.trim() ?? null,
        upiId: body.upiId?.trim() ?? null,
        phone: body.phone?.trim() ?? null,
        notes: body.notes?.trim() ?? null,
        isDefault: !!body.isDefault,
      })
      .returning();
    const m = inserted[0];
    return res.json({
      id: m.id,
      type: m.type,
      label: m.label,
      accountHolderName: m.accountHolderName,
      accountNumberMasked: maskAccountNumber(m.accountNumber),
      ifsc: m.ifsc,
      bankName: m.bankName,
      upiIdMasked: maskUpiId(m.upiId),
      phone: m.phone,
      notes: m.notes,
      isDefault: m.isDefault,
      createdAt: m.createdAt,
    });
  }),
);

router.post(
  "/payout-methods/:id/default",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(payoutMethodsTable)
      .where(eq(payoutMethodsTable.id, id))
      .limit(1);
    if (existing.length === 0) throw new NotFound();
    if (existing[0].userId !== userId) throw new Forbidden();
    await db.transaction(async (tx) => {
      await tx
        .update(payoutMethodsTable)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(payoutMethodsTable.userId, userId));
      await tx
        .update(payoutMethodsTable)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(
          and(
            eq(payoutMethodsTable.id, id),
            eq(payoutMethodsTable.userId, userId),
          ),
        );
    });
    const m = (
      await db
        .select()
        .from(payoutMethodsTable)
        .where(eq(payoutMethodsTable.id, id))
        .limit(1)
    )[0];
    return res.json({
      id: m.id,
      type: m.type,
      label: m.label,
      accountHolderName: m.accountHolderName,
      accountNumberMasked: maskAccountNumber(m.accountNumber),
      ifsc: m.ifsc,
      bankName: m.bankName,
      upiIdMasked: maskUpiId(m.upiId),
      phone: m.phone,
      notes: m.notes,
      isDefault: m.isDefault,
      createdAt: m.createdAt,
    });
  }),
);

router.delete(
  "/payout-methods/:id",
  asyncHandler(async (req, res) => {
    const userId = (req as AuthedRequest).authedUser.id;
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(payoutMethodsTable)
      .where(eq(payoutMethodsTable.id, id))
      .limit(1);
    if (existing.length === 0) throw new NotFound();
    if (existing[0].userId !== userId) throw new Forbidden();
    await db
      .delete(payoutMethodsTable)
      .where(eq(payoutMethodsTable.id, id));
    return res.json({ success: true });
  }),
);

export default router;
