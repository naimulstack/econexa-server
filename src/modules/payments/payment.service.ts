import { Types } from "mongoose";

import { env } from "../../config/env.js";
import AppError from "../../errors/AppError.js";
import { notifyPaymentCompleted } from "../notifications/notification.service.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import { Payment } from "./payment.model.js";

const GATEWAY_NAME = "SSLCOMMERZ";
const CURRENCY = "BDT";
const GATEWAY_TIMEOUT_MS = 20000;

interface GatewayResponse {
  status?: string;
  failedreason?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
  [key: string]: unknown;
}

export interface GatewayPayload {
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  [key: string]: unknown;
}

interface ValidatedGatewayTransaction {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  bank_tran_id?: string;
  card_type?: string;
  [key: string]: unknown;
}

const getGatewayUrls = () => {
  if (env.SSLCOMMERZ_BASE_URL) {
    const base = env.SSLCOMMERZ_BASE_URL.replace(/\/+$/, "");
    return {
      initiate: `${base}/gwprocess/v4/api.php`,
      validate: `${base}/validator/api/validationserverAPI.php`,
    };
  }

  if (env.SSLCOMMERZ_IS_SANDBOX) {
    return {
      initiate: "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
      validate:
        "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
    };
  }

  return {
    initiate: "https://securepay.sslcommerz.com/gwprocess/v4/api.php",
    validate:
      "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php",
  };
};

const ensureGatewayConfigured = () => {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    throw new AppError(
      503,
      "Online payment is not configured yet. Please set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD on the server.",
    );
  }
};

const getCustomerProfile = async (authUserId: string) => {
  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  return customer;
};

const getPayableAmount = (finalFee: number, estimatedFee: number) =>
  Number((Number(finalFee) > 0 ? finalFee : estimatedFee).toFixed(2));

const getServerBaseUrl = () => env.SERVER_URL.replace(/\/+$/, "");

const getClientRequestUrl = (requestId: string, params: Record<string, string>) => {
  const clientBase = env.CLIENT_URL.replace(/\/+$/, "");
  const query = new URLSearchParams(params).toString();
  return `${clientBase}/dashboard/requests/${requestId}?${query}`;
};

const getClientPaymentsUrl = (params: Record<string, string>) => {
  const clientBase = env.CLIENT_URL.replace(/\/+$/, "");
  const query = new URLSearchParams(params).toString();
  return `${clientBase}/dashboard/payments?${query}`;
};

const findPaymentByTranId = async (tranId: string) => {
  if (!tranId) return null;
  return Payment.findOne({ tranId });
};

// ==========================================
// INITIATE PAYMENT
// ==========================================

export const initiatePayment = async (
  authUserId: string,
  requestId: string,
) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const customer = await getCustomerProfile(authUserId);

  const request = await CollectionRequest.findOne({
    _id: requestId,
    customerId: customer._id,
  }).populate("areaId", "name city");

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (request.paymentStatus === "PAID") {
    throw new AppError(400, "This request has already been paid");
  }

  if (request.status !== "AWAITING_PAYMENT") {
    throw new AppError(
      400,
      `Payment can only be initiated while request status is AWAITING_PAYMENT. Current status: ${request.status}`,
    );
  }

  const amount = getPayableAmount(request.finalFee, request.estimatedFee);

  if (amount <= 0) {
    throw new AppError(400, "This request has no payable amount");
  }

  const existingPaidPayment = await Payment.findOne({
    requestId: request._id,
    status: "PAID",
  });

  if (existingPaidPayment) {
    throw new AppError(400, "This request has already been paid");
  }

  ensureGatewayConfigured();

  const tranId = `ECN${Date.now()}${Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0")}`;

  const payment = await Payment.create({
    requestId: request._id,
    customerId: customer._id,
    tranId,
    amount,
    currency: CURRENCY,
    status: "PENDING",
    gatewayName: GATEWAY_NAME,
  });

  const area = request.areaId as unknown as
    | { name?: string; city?: string }
    | null;

  const callbackBase = `${getServerBaseUrl()}/api/v1/payments/sslcommerz`;

  const gatewayForm = new URLSearchParams({
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    total_amount: amount.toFixed(2),
    currency: CURRENCY,
    tran_id: tranId,
    success_url: `${callbackBase}/success`,
    fail_url: `${callbackBase}/fail`,
    cancel_url: `${callbackBase}/cancel`,
    ipn_url: `${callbackBase}/ipn`,
    cus_name: customer.name,
    cus_email: customer.email,
    cus_add1: request.pickupAddress || "Dhaka, Bangladesh",
    cus_add2: area?.name ?? "",
    cus_city: area?.city ?? "Dhaka",
    cus_state: area?.city ?? "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: customer.phone || "01700000000",
    shipping_method: "NO",
    product_name: `EcoNexa Waste Collection - ${request.requestNumber}`,
    product_category: "Waste Collection Service",
    product_profile: "general",
    num_of_item: String(request.items.length),
    value_a: request._id.toString(),
    value_b: request.requestNumber,
  });

  const { initiate } = getGatewayUrls();

  try {
    const response = await fetch(initiate, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: gatewayForm.toString(),
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });

    const raw = await response.text();
    let gatewayData: GatewayResponse = {};

    try {
      gatewayData = JSON.parse(raw) as GatewayResponse;
    } catch {
      throw new AppError(502, "Invalid response from payment gateway");
    }

    if (
      !response.ok ||
      gatewayData.status !== "SUCCESS" ||
      !gatewayData.GatewayPageURL
    ) {
      await Payment.updateOne(
        { _id: payment._id },
        {
          $set: {
            status: "FAILED",
            gatewayResponse: gatewayData as Record<string, unknown>,
          },
        },
      );

      throw new AppError(
        502,
        gatewayData.failedreason
          ? `Payment gateway rejected the request: ${gatewayData.failedreason}`
          : "Payment gateway could not create a checkout session",
      );
    }

    payment.gatewayPageUrl = gatewayData.GatewayPageURL;
    payment.gatewaySessionKey = gatewayData.sessionkey;
    payment.gatewayResponse = gatewayData as Record<string, unknown>;
    await payment.save();

    await CollectionRequest.updateOne(
      {
        _id: request._id,
        status: "AWAITING_PAYMENT",
        paymentStatus: { $ne: "PAID" },
      },
      { $set: { paymentStatus: "PENDING" } },
    );

    return {
      paymentId: payment._id.toString(),
      requestId: request._id.toString(),
      requestNumber: request.requestNumber,
      tranId,
      amount,
      currency: CURRENCY,
      gatewayName: GATEWAY_NAME,
      gatewayPageUrl: gatewayData.GatewayPageURL,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    await Payment.updateOne(
      { _id: payment._id, status: "PENDING" },
      {
        $set: {
          status: "FAILED",
          gatewayResponse: {
            error:
              error instanceof Error
                ? error.message
                : "Unknown gateway communication error",
          },
        },
      },
    ).catch(() => undefined);

    throw new AppError(
      502,
      "Unable to reach the payment gateway. Please try again.",
    );
  }
};

// ==========================================
// VERIFY GATEWAY TRANSACTION
// ==========================================

const validateWithGateway = async (
  valId: string,
): Promise<ValidatedGatewayTransaction> => {
  ensureGatewayConfigured();

  const { validate } = getGatewayUrls();
  const params = new URLSearchParams({
    val_id: valId,
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    format: "json",
  });

  let response: Response;

  try {
    response = await fetch(`${validate}?${params.toString()}`, {
      method: "GET",
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
  } catch {
    throw new AppError(
      502,
      "Unable to verify the payment with the gateway. Please try again.",
    );
  }

  const raw = await response.text();
  let data: ValidatedGatewayTransaction = {};

  try {
    data = JSON.parse(raw) as ValidatedGatewayTransaction;
  } catch {
    throw new AppError(502, "Invalid verification response from gateway");
  }

  if (!response.ok) {
    throw new AppError(502, "Payment gateway verification failed");
  }

  const status = String(data.status ?? "").toUpperCase();
  if (status !== "VALID" && status !== "VALIDATED") {
    throw new AppError(400, "Payment could not be verified by the gateway");
  }

  return data;
};

const finalizeVerifiedPayment = async (
  payment: NonNullable<Awaited<ReturnType<typeof findPaymentByTranId>>>,
  validation: ValidatedGatewayTransaction,
  callbackPayload: GatewayPayload,
) => {
  const gatewayAmount = Number(validation.amount ?? 0);
  const gatewayCurrency = String(validation.currency ?? CURRENCY).toUpperCase();

  if (
    !Number.isFinite(gatewayAmount) ||
    Math.abs(gatewayAmount - payment.amount) > 0.01
  ) {
    throw new AppError(400, "Verified payment amount does not match the bill");
  }

  if (gatewayCurrency !== payment.currency) {
    throw new AppError(400, "Verified payment currency does not match the bill");
  }

  if (String(validation.tran_id ?? "") !== payment.tranId) {
    throw new AppError(400, "Verified transaction does not match this payment");
  }

  const paidAt = new Date();
  const paymentMethod =
    String(validation.card_type ?? "").trim() ||
    String(validation.bank_tran_id ?? "").trim() ||
    "SSLCOMMERZ";

  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: "PAID" } },
    {
      $set: {
        status: "PAID",
        valId: String(validation.val_id ?? callbackPayload.val_id ?? ""),
        paymentMethod,
        paidAt,
        gatewayResponse: {
          verification: validation as Record<string, unknown>,
          callback: callbackPayload as Record<string, unknown>,
        },
      },
    },
    { new: true },
  );

  if (!claimed) {
    return {
      payment: await Payment.findById(payment._id),
      alreadyProcessed: true,
      requestId: payment.requestId.toString(),
    };
  }

  const updatedRequest = await CollectionRequest.findOneAndUpdate(
    {
      _id: claimed.requestId,
      customerId: claimed.customerId,
      paymentStatus: { $ne: "PAID" },
      status: "AWAITING_PAYMENT",
    },
    {
      $set: {
        paymentStatus: "PAID",
        status: "PAID",
      },
      $push: {
        statusHistory: {
          status: "PAID",
          changedBy: claimed.customerId,
          role: "CUSTOMER",
          note: `Payment of ৳${claimed.amount.toFixed(2)} verified via SSLCommerz (${claimed.tranId})`,
          timestamp: paidAt,
        },
      },
    },
    { new: true },
  );

  if (updatedRequest) {
    const customer = await UserProfile.findById(claimed.customerId)
      .select("name")
      .lean();

    await notifyPaymentCompleted({
      requestId: claimed.requestId,
      requestNumber: updatedRequest.requestNumber,
      customerId: claimed.customerId,
      customerName: customer?.name ?? "Customer",
      amount: claimed.amount,
    });
  }

  return {
    payment: claimed,
    alreadyProcessed: false,
    requestId: claimed.requestId.toString(),
    requestNumber: updatedRequest?.requestNumber,
  };
};

export const verifyGatewayPayment = async (payload: GatewayPayload) => {
  const tranId = String(payload.tran_id ?? "").trim();
  const valId = String(payload.val_id ?? "").trim();

  if (!tranId || !valId) {
    throw new AppError(400, "Missing payment transaction reference");
  }

  const payment = await findPaymentByTranId(tranId);

  if (!payment) {
    throw new AppError(404, "Payment transaction not found");
  }

  if (payment.status === "PAID") {
    return {
      payment,
      alreadyProcessed: true,
      requestId: payment.requestId.toString(),
      tranId: payment.tranId,
    };
  }

  const validation = await validateWithGateway(valId);
  const result = await finalizeVerifiedPayment(payment, validation, payload);

  return {
    ...result,
    tranId: result.payment?.tranId ?? payment.tranId,
  };
};

// ==========================================
// FAILED / CANCELLED PAYMENTS
// ==========================================

export const markGatewayPaymentFailed = async (
  payload: GatewayPayload,
  reason: string,
) => {
  const tranId = String(payload.tran_id ?? "").trim();
  const payment = await findPaymentByTranId(tranId);

  if (!payment) {
    return { payment: null, requestId: null };
  }

  if (payment.status !== "PAID") {
    payment.status = "FAILED";
    payment.gatewayResponse = {
      ...(payment.gatewayResponse ?? {}),
      callback: payload as Record<string, unknown>,
      failureReason: reason,
    };
    await payment.save();
  }

  // The customer can retry. Keep the bill in PENDING while it is unpaid.
  await CollectionRequest.updateOne(
    {
      _id: payment.requestId,
      status: "AWAITING_PAYMENT",
      paymentStatus: { $ne: "PAID" },
    },
    { $set: { paymentStatus: "PENDING" } },
  );

  return {
    payment,
    requestId: payment.requestId.toString(),
  };
};

// ==========================================
// CUSTOMER PAYMENT HISTORY
// ==========================================

export const getMyPayments = async (authUserId: string) => {
  const customer = await getCustomerProfile(authUserId);

  return Payment.find({ customerId: customer._id })
    .populate("requestId", "requestNumber status paymentStatus finalFee")
    .sort({ createdAt: -1 });
};

export const getMyPaymentForRequest = async (
  authUserId: string,
  requestId: string,
) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const customer = await getCustomerProfile(authUserId);

  const request = await CollectionRequest.findOne({
    _id: requestId,
    customerId: customer._id,
  })
    .select("_id")
    .lean();

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  const payment = await Payment.findOne({
    requestId: request._id,
    customerId: customer._id,
  }).sort({ createdAt: -1 });

  return payment;
};

export const buildSuccessRedirect = (
  requestId: string | null,
  tranId: string,
) => {
  if (!requestId) {
    return getClientPaymentsUrl({
      payment: "success",
      tran_id: tranId,
    });
  }

  return getClientRequestUrl(requestId, {
    payment: "success",
    tran_id: tranId,
  });
};

export const buildFailureRedirect = (
  requestId: string | null,
  status: "failed" | "cancelled",
) => {
  if (!requestId) {
    return getClientPaymentsUrl({ payment: status });
  }

  return getClientRequestUrl(requestId, { payment: status });
};
