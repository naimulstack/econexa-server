import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";

import {
  cancelCollectionRequestSchema,
  collectionRequestIdSchema,
  createCollectionRequestSchema,
} from "./collectionRequest.validation.js";

import {
  cancelCollectionRequest,
  createCollectionRequest,
  getMyCollectionRequestById,
  getMyCollectionRequests,
} from "./collectionRequest.controller.js";

const router = Router();

router.use(verifyJWT, requireRole("CUSTOMER"));

router.post(
  "/",
  validateRequest(createCollectionRequestSchema),
  createCollectionRequest,
);

router.get("/", getMyCollectionRequests);

router.get(
  "/:id",
  validateRequest(collectionRequestIdSchema),
  getMyCollectionRequestById,
);

router.patch(
  "/:id/cancel",
  validateRequest(cancelCollectionRequestSchema),
  cancelCollectionRequest,
);

export default router;
