import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as areaController from "./area.controller.js";
import {
  areaIdParamSchema,
  createAreaSchema,
  updateAreaSchema,
} from "./area.validation.js";

const router = Router();

// Public routes
router.get("/active", areaController.getActiveAreas);
router.get(
  "/:id",
  validateRequest(areaIdParamSchema),
  areaController.getAreaById,
);

// Admin-only routes
router.get(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  areaController.getAllAreas,
);
router.post(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(createAreaSchema),
  areaController.createArea,
);
router.patch(
  "/:id",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(updateAreaSchema),
  areaController.updateArea,
);
router.delete(
  "/:id",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(areaIdParamSchema),
  areaController.deleteArea,
);

export default router;
