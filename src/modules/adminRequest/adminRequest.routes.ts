
import { Router } from "express";
import {
  verifyJWT,
  requireRole,
} from "../../middlewares/auth.middleware.js";
import { AdminRequestController } from "./adminRequest.controller.js";

const router = Router();

router.use(verifyJWT, requireRole("ADMIN"));

// Get all requests
router.get("/", AdminRequestController.getAllRequests);

// Get single request
router.get("/:id", AdminRequestController.getRequestById);

// Approve request
router.patch("/:id/approve", AdminRequestController.approveRequest);

// Reject request
router.patch("/:id/reject", AdminRequestController.rejectRequest);

// Assign operator
router.patch("/:id/assign", AdminRequestController.assignOperator);

// Confirm payment
router.patch("/:id/verify-payment", AdminRequestController.verifyPayment);

export default router;
