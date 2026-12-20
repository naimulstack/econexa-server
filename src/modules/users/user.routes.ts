import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { uploadSingleImage } from "../../middlewares/upload.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  getMyProfile,
  updateMyProfile,
  uploadProfilePicture,
} from "./user.controller.js";
import { updateProfileSchema } from "./user.validation.js";

const router = Router();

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

export default router;
