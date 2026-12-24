import { Router } from "express";

import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";

import {
  getCustomerPaymentForRequest,
  getCustomerPayments,
  initiateCustomerPayment,
  sslcommerzCancel,
  sslcommerzFail,
  sslcommerzIpn,
  sslcommerzSuccess,
} from "./payment.controller.js";
import {
  initiatePaymentSchema,
  paymentRequestParamSchema,
} from "./payment.validation.js";

const router = Router();

// ==========================================
// CUSTOMER PAYMENT ROUTES
// ==========================================

router.post(
  "/initiate",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(initiatePaymentSchema),
  initiateCustomerPayment,
);

router.get(
  "/my",
  verifyJWT,
  requireRole("CUSTOMER"),
  getCustomerPayments,
);

router.get(
  "/request/:requestId",
  verifyJWT,
  requireRole("CUSTOMER"),
  validateRequest(paymentRequestParamSchema),
  getCustomerPaymentForRequest,
);

// ==========================================
// GATEWAY CALLBACKS (PUBLIC, VERIFIED SERVER-SIDE)
// ==========================================

router.post("/sslcommerz/success", sslcommerzSuccess);
router.get("/sslcommerz/success", sslcommerzSuccess);

router.post("/sslcommerz/fail", sslcommerzFail);
router.get("/sslcommerz/fail", sslcommerzFail);

router.post("/sslcommerz/cancel", sslcommerzCancel);
router.get("/sslcommerz/cancel", sslcommerzCancel);

router.post("/sslcommerz/ipn", sslcommerzIpn);
router.get("/sslcommerz/ipn", sslcommerzIpn);

export default router;
