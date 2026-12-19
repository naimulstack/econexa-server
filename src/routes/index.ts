import { Router } from "express";
import userRoutes from "../modules/users/user.routes.js";
import operatorRoutes from "../modules/operators/operator.routes.js";
import categoryRoutes from "../modules/categories/category.routes.js";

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

export default router;
