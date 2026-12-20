import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";

import {
  cancelCollectionRequestSchema,
  collectionRequestIdSchema,
  createCollectionRequestSchema,
  myAssignedRequestIdSchema,
  myAssignedRequestsQuerySchema,
} from "./collectionRequest.validation.js";

import {
  cancelCollectionRequest,
  createCollectionRequest,
  getMyAssignedRequestById,
  getMyAssignedRequests,
  getMyCollectionRequestById,
  getMyCollectionRequests,
} from "./collectionRequest.controller.js";

const router = Router();

// ==========================================
// CUSTOMER ROUTES
// ==========================================

router.post(
  "/",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(createCollectionRequestSchema),
  createCollectionRequest,
);

router.get("/", verifyJWT, requireRole("CUSTOMER"), getMyCollectionRequests);

// ==========================================
// OPERATOR ROUTES
// ==========================================

router.get(
  "/my-assigned",
  verifyJWT,
  requireRole("OPERATOR"),
  validateRequest(myAssignedRequestsQuerySchema),
  getMyAssignedRequests,
);

router.get(
  "/my-assigned/:id",
  verifyJWT,
  requireRole("OPERATOR"),
  validateRequest(myAssignedRequestIdSchema),
  getMyAssignedRequestById,
);

// ==========================================
// CUSTOMER REQUEST DETAILS / CANCEL
// ==========================================

router.get(
  "/:id",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(collectionRequestIdSchema),
  getMyCollectionRequestById,
);

router.patch(
  "/:id/cancel",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(cancelCollectionRequestSchema),
  cancelCollectionRequest,
);

export default router;
