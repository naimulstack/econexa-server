import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as requestController from "./collectionRequest.controller.js";
import {
  cancelCollectionRequestSchema,
  collectionRequestIdSchema,
  createCollectionRequestSchema,
} from "./collectionRequest.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(createCollectionRequestSchema),
  requestController.createCollectionRequest,
);

router.get(
  "/",
  verifyJWT,
  requireRole("CUSTOMER", "OPERATOR", "ADMIN"),
  requestController.listCollectionRequests,
);

router.get(
  "/:id",
  verifyJWT,
  requireRole("CUSTOMER", "OPERATOR", "ADMIN"),
  validateRequest(collectionRequestIdSchema),
  requestController.getCollectionRequestById,
);

router.patch(
  "/:id/cancel",
  verifyJWT,
  requireRole("CUSTOMER", "ADMIN"),
  validateRequest(cancelCollectionRequestSchema),
  requestController.cancelCollectionRequest,
);

export default router;
