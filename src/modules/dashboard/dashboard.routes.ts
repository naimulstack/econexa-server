import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";

import {
  customerDashboardSummary,
  customerRecentRequests,
  customerMonthlyWaste,
  customerCategoryStats,
} from "./dashboard.controller.js";

const router = Router();

router.use(verifyJWT, requireRole("CUSTOMER"));

router.get("/summary", customerDashboardSummary);
router.get("/recent-requests", customerRecentRequests);
router.get("/monthly-waste", customerMonthlyWaste);
router.get("/category-stats", customerCategoryStats);

export default router;
