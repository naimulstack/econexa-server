import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as categoryController from "./category.controller.js";
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./category.validation.js";

const router = Router();

// Public routes
router.get("/active", categoryController.getActiveCategories);
router.get(
  "/:id",
  validateRequest(categoryIdParamSchema),
  categoryController.getCategoryById,
);

// Admin-only routes
router.get(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  categoryController.getAllCategories,
);
router.post(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(createCategorySchema),
  categoryController.createCategory,
);
router.patch(
  "/:id",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(updateCategorySchema),
  categoryController.updateCategory,
);
router.delete(
  "/:id",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(categoryIdParamSchema),
  categoryController.deleteCategory,
);

export default router;
