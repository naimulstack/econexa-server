import { Router } from "express";
import userRoutes from "../modules/users/user.routes.js";
import operatorRoutes from "../modules/operators/operator.routes.js";
import categoryRoutes from "../modules/categories/category.routes.js";
import areaRoutes from "../modules/areas/area.routes.js";
import dashboardRoutes, {
  adminDashboardRouter,
} from "../modules/dashboard/dashboard.routes.js";
import adminRequestRoutes from "../modules/adminRequest/adminRequest.routes.js";
import collectionRequestRoutes from "../modules/requests/collectionRequest.routes.js";
import recyclingCenterRoutes from "../modules/recycling-centers/recyclingCenter.routes.js";
import operatorPortalRoutes from "../modules/operatorPortal/operatorPortal.routes.js";
import notificationRoutes from "../modules/notifications/notification.routes.js";
import paymentRoutes from "../modules/payments/payment.routes.js";
import { chatRouter } from "../modules/chat/chat.routes.js";


const router = Router();

router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend is running successfully",
  });
});

router.use("/users", userRoutes);
router.use("/operators", operatorRoutes);
router.use("/categories", categoryRoutes);
router.use("/areas", areaRoutes);
router.use("/requests", collectionRequestRoutes);
router.use("/dashboard/customer", dashboardRoutes);
router.use("/dashboard/admin", adminDashboardRouter);
router.use("/admin/requests", adminRequestRoutes);
router.use("/recycling-centers", recyclingCenterRoutes);
router.use("/operator-portal", operatorPortalRoutes);
router.use("/notifications", notificationRoutes);
router.use("/payments", paymentRoutes);
router.use("/chats", chatRouter);

export default router;
