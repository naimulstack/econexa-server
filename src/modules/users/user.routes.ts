import { Router } from "express";

import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";

import {
  getAllUsers,
  getMyProfile,
  updateMyProfile,
  updateUserRole,
} from "./user.controller.js";

import {
  updateProfileSchema,
  updateUserRoleSchema,
} from "./user.validation.js";

const router = Router();

// Authenticated user self-profile
router.get("/me", verifyJWT, getMyProfile);
router.patch(
  "/me",
  verifyJWT,
  validateRequest(updateProfileSchema),
  updateMyProfile,
);

// Admin-only user & role management
router.get("/", verifyJWT, requireRole("ADMIN"), getAllUsers);
router.patch(
  "/:id/role",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(updateUserRoleSchema),
  updateUserRole,
);

export default router;
