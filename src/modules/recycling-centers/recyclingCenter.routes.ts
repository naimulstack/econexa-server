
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

router.use(verifyJWT, requireRole("ADMIN"));

router.get("/active", getActiveRecyclingCenters);

router.post("/", createRecyclingCenter);

router.get("/", getAllRecyclingCenters);

router.get("/:id", getSingleRecyclingCenter);

router.patch("/:id", updateRecyclingCenter);

router.delete("/:id", deleteRecyclingCenter);

export default router;
