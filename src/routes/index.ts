import { Router } from "express";
import userRoutes from "../modules/users/user.routes.js";
import operatorRoutes from "../modules/operators/operator.routes.js";
import categoryRoutes from "../modules/categories/category.routes.js";
import areaRoutes from "../modules/areas/area.routes.js";
import requestRoutes from "../modules/requests/collectionRequest.routes.js";
import dashboardRoutes from "../modules/dashboard/dashboard.routes.js";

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
router.use("/requests", requestRoutes);
router.use("/dashboard/customer", dashboardRoutes);

export default router;
