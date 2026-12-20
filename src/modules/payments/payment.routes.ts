import { Router } from "express";

import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import SSLCommerzPayment from "sslcommerz-lts";
import dotenv from "dotenv";

dotenv.config();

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

//sslcommerz init
router.get('/init', (req, res) => {
    const data = {
        total_amount: 100,
        currency: 'BDT',
        tran_id: 'REF123', // use unique tran_id for each api call
        success_url: 'http://localhost:3030/success',
        fail_url: 'http://localhost:3030/fail',
        cancel_url: 'http://localhost:3030/cancel',
        ipn_url: 'http://localhost:3030/ipn',
        shipping_method: 'Courier',
        product_name: 'Computer.',
        product_category: 'Electronic',
        product_profile: 'general',
        cus_name: 'Customer Name',
        cus_email: 'customer@example.com',
        cus_add1: 'Dhaka',
        cus_add2: 'Dhaka',
        cus_city: 'Dhaka',
        cus_state: 'Dhaka',
        cus_postcode: '1000',
        cus_country: 'Bangladesh',
        cus_phone: '01711111111',
        cus_fax: '01711111111',
        ship_name: 'Customer Name',
        ship_add1: 'Dhaka',
        ship_add2: 'Dhaka',
        ship_city: 'Dhaka',
        ship_state: 'Dhaka',
        ship_postcode: 1000,
        ship_country: 'Bangladesh',
    };
        const sslcz = new SSLCommerzPayment(
          process.env.SSLCOMMERZ_STORE_ID,
          process.env.SSLCOMMERZ_STORE_PASSWORD,
          process.env.SSLCOMMERZ_IS_LIVE === "true",
        );

        sslcz
          .init(data)
          .then((apiResponse: { GatewayPageURL?: string }) => {
        // Redirect the user to payment gateway
        let GatewayPageURL = apiResponse.GatewayPageURL
        res.send({url: GatewayPageURL})
        console.log('Redirecting to: ', GatewayPageURL)
    });
  });




export default router;
