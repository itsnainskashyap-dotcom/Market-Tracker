import { Router, type IRouter } from "express";
import { asyncHandler } from "../lib/async-handler";
import { getPlatformSettings } from "../lib/settings";

const router: IRouter = Router();

router.get(
  "/public",
  asyncHandler(async (_req, res) => {
    const s = await getPlatformSettings();
    return res.json({
      platformName: s.platformName,
      supportContact: s.supportContact,
      legalDisclaimer: s.legalDisclaimer,
      maintenanceMode: s.maintenanceMode,
      payoutMethodUpiEnabled: s.payoutMethodUpiEnabled,
      payoutMethodImpsEnabled: s.payoutMethodImpsEnabled,
    });
  }),
);

export default router;
