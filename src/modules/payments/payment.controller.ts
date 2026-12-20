import type { Request, Response } from "express";

import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import {
  buildFailureRedirect,
  buildSuccessRedirect,
  getMyPaymentForRequest,
  getMyPayments,
  initiatePayment,
  markGatewayPaymentFailed,
  verifyGatewayPayment,
  type GatewayPayload,
} from "./payment.service.js";
import { Payment } from "./payment.model.js";

const getAuthUserId = (req: Request): string => {
  if (!req.user?.authUserId) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user.authUserId;
};

const getGatewayPayload = (req: Request): GatewayPayload => ({
  ...(req.query as Record<string, unknown>),
  ...(req.body as Record<string, unknown>),
});

// ==========================================
// INITIATE PAYMENT
// ==========================================

export const initiateCustomerPayment = catchAsync(
  async (req: Request, res: Response) => {
    const result = await initiatePayment(
      getAuthUserId(req),
      String(req.body.requestId),
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Payment checkout created successfully",
      data: result,
    });
  },
);

// ==========================================
// CUSTOMER PAYMENT HISTORY
// ==========================================

export const getCustomerPayments = catchAsync(
  async (req: Request, res: Response) => {
    const result = await getMyPayments(getAuthUserId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Payment history retrieved successfully",
      data: result,
    });
  },
);

export const getCustomerPaymentForRequest = catchAsync(
  async (req: Request, res: Response) => {
    const result = await getMyPaymentForRequest(
      getAuthUserId(req),
      String(req.params.requestId),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: result
        ? "Payment details retrieved successfully"
        : "No payment has been initiated for this request",
      data: result,
    });
  },
);

// ==========================================
// SSLCOMMERZ GATEWAY CALLBACKS
// ==========================================

export const sslcommerzSuccess = async (req: Request, res: Response) => {
  const payload = getGatewayPayload(req);

  try {
    const result = await verifyGatewayPayment(payload);

    res.redirect(
      303,
      buildSuccessRedirect(result.requestId ?? null, result.tranId),
    );
  } catch (error) {
    console.error("SSLCommerz success callback verification failed:", error);

    const requestId = await findRequestIdForPayload(payload);
    res.redirect(303, buildFailureRedirect(requestId, "failed"));
  }
};

export const sslcommerzFail = async (req: Request, res: Response) => {
  const payload = getGatewayPayload(req);

  try {
    const result = await markGatewayPaymentFailed(
      payload,
      "Payment failed at gateway",
    );
    res.redirect(303, buildFailureRedirect(result.requestId, "failed"));
  } catch (error) {
    console.error("SSLCommerz fail callback handling failed:", error);
    res.redirect(303, buildFailureRedirect(null, "failed"));
  }
};

export const sslcommerzCancel = async (req: Request, res: Response) => {
  const payload = getGatewayPayload(req);

  try {
    const result = await markGatewayPaymentFailed(
      payload,
      "Payment cancelled by customer",
    );
    res.redirect(303, buildFailureRedirect(result.requestId, "cancelled"));
  } catch (error) {
    console.error("SSLCommerz cancel callback handling failed:", error);
    res.redirect(303, buildFailureRedirect(null, "cancelled"));
  }
};

export const sslcommerzIpn = async (req: Request, res: Response) => {
  const payload = getGatewayPayload(req);

  try {
    const status = String(payload.status ?? "").toUpperCase();

    if (status === "VALID" || status === "VALIDATED" || payload.val_id) {
      await verifyGatewayPayment(payload);
    } else if (status === "FAILED" || status === "CANCELLED") {
      await markGatewayPaymentFailed(payload, `Gateway IPN status: ${status}`);
    }

    res.status(200).json({ success: true, message: "IPN received" });
  } catch (error) {
    console.error("SSLCommerz IPN verification failed:", error);
    res.status(200).json({ success: false, message: "IPN received but not verified" });
  }
};

// ==========================================
// HELPERS
// ==========================================

async function findRequestIdForPayload(
  payload: GatewayPayload,
): Promise<string | null> {
  const tranId = String(payload.tran_id ?? "").trim();
  if (!tranId) return null;

  const payment = await Payment.findOne({ tranId }).select("requestId").lean();

  return payment?.requestId?.toString() ?? null;
}
