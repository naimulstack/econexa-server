import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { uploadSingleImage } from "../../middlewares/upload.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  getAllUsers,
  getMyProfile,
  updateMyProfile,
  updateUserRole,
  uploadProfilePicture,
} from "./user.controller.js";
import { updateProfileSchema, updateUserRoleSchema } from "./user.validation.js";

const router = Router();

// ==========================================
// CURRENT USER ROUTES
// ==========================================

router.get("/me", verifyJWT, getMyProfile);

router.patch(
  "/me",
  verifyJWT,
  validateRequest(updateProfileSchema),
  updateMyProfile,
);

router.post(
  "/me/profile-picture",
  verifyJWT,
  uploadSingleImage("profilePicture"),
  uploadProfilePicture,
);

// ==========================================
// ADMIN USER & ROLE MANAGEMENT ROUTES
// ==========================================

router.get("/", verifyJWT, requireRole("ADMIN"), getAllUsers);

router.patch(
  "/:id/role",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(updateUserRoleSchema),
  updateUserRole,
);

export default router;
