
import { Router } from "express";

import {
  createRecyclingCenter,
  getAllRecyclingCenters,
  getSingleRecyclingCenter,
  getActiveRecyclingCenters,
  updateRecyclingCenter,
  deleteRecyclingCenter,
} from "./recyclingCenter.controller.js";

import {
  verifyJWT,
  requireRole,
} from "../../middlewares/auth.middleware.js";

const router = Router();

router.get(
  "/active",
  verifyJWT,
  requireRole("ADMIN", "OPERATOR"),
  getActiveRecyclingCenters,
);

router.use(verifyJWT, requireRole("ADMIN"));

router.post("/", createRecyclingCenter);

router.get("/", getAllRecyclingCenters);

router.get("/:id", getSingleRecyclingCenter);

router.patch("/:id", updateRecyclingCenter);

router.delete("/:id", deleteRecyclingCenter);

export default router;
