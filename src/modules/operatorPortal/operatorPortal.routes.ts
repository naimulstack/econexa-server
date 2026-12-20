import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as controller from "./operatorPortal.controller.js";
import {
  collectWasteSchema,
  recyclingRequestIdParamSchema,
  requestIdParamSchema,
  saveRecyclingSchema,
  schedulePickupSchema,
} from "./operatorPortal.validation.js";

const router = Router();

router.use(verifyJWT, requireRole("OPERATOR"));

router.get("/dashboard", controller.getDashboard);
router.get("/requests", controller.getAssignedRequests);
router.get(
  "/requests/:id",
  validateRequest(requestIdParamSchema),
  controller.getRequestDetails,
);
router.patch(
  "/requests/:id/schedule",
  validateRequest(schedulePickupSchema),
  controller.schedulePickup,
);
router.patch(
  "/requests/:id/collect",
  validateRequest(collectWasteSchema),
  controller.collectWaste,
);
router.post(
  "/recycling/:requestId",
  validateRequest(saveRecyclingSchema),
  controller.saveRecycling,
);
router.patch(
  "/recycling/:requestId/complete",
  validateRequest(recyclingRequestIdParamSchema),
  controller.completeRequest,
);

export default router;
