import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";

import {
  customerDashboardSummary,
  customerRecentRequests,
  customerMonthlyWaste,
  customerCategoryStats,
  adminDashboardAnalytics,
} from "./dashboard.controller.js";

const router = Router();

router.get("/summary", verifyJWT, requireRole("CUSTOMER"), customerDashboardSummary);
router.get(
  "/recent-requests",
  verifyJWT,
  requireRole("CUSTOMER"),
  customerRecentRequests,
);
router.get(
  "/monthly-waste",
  verifyJWT,
  requireRole("CUSTOMER"),
  customerMonthlyWaste,
);
router.get(
  "/category-stats",
  verifyJWT,
  requireRole("CUSTOMER"),
  customerCategoryStats,
);

// Mounted under /api/v1/dashboard/admin as well via separate router below
export const adminDashboardRouter = Router();
adminDashboardRouter.get(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  adminDashboardAnalytics,
);

export default router;
