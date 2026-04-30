import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import fundsRouter from "./funds";
import networksRouter from "./networks";
import ordersRouter from "./orders";
import walletRouter from "./wallet";
import referralsRouter from "./referrals";
import profileRouter from "./profile";
import notificationsRouter from "./notifications";
import settingsRouter from "./settings";
import adminRouter from "./admin";
import appRouter from "./app";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/dashboard", dashboardRouter);
router.use("/funds", fundsRouter);
router.use("/networks", networksRouter);
router.use("/orders", ordersRouter);
router.use("/wallet", walletRouter);
router.use("/referrals", referralsRouter);
router.use("/profile", profileRouter);
router.use("/notifications", notificationsRouter);
router.use("/settings", settingsRouter);
router.use("/admin", adminRouter);
router.use("/app", appRouter);

export default router;
