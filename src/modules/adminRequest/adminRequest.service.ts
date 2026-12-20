import { Types } from "mongoose";

import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import { Area } from "../areas/area.model.js";
import { Payment } from "../payments/payment.model.js";
import {
  ASSIGNABLE_STATUSES,
  getPendingWorkloadMap,
} from "../requests/requestAssignment.service.js";
import {
  notifyCustomerOperatorAssigned,
  notifyCustomerRequestApproved,
  notifyCustomerRequestRejected,
  notifyOperatorAssigned,
  notifyPaymentCompleted,
} from "../notifications/notification.service.js";
import AppError from "../../errors/AppError.js";
import type { RequestQuery } from "./adminRequest.validation.js";

const populateRequestList = (filter: Record<string, unknown>) =>
  CollectionRequest.find(filter)
    .populate("customerId", "name email phone")
    .populate({
      path: "operatorId",
      select: "name email phone assignedAreaId",
      populate: { path: "assignedAreaId", select: "name city" },
    })
    .populate("areaId", "name city")
    .populate("statusHistory.changedBy", "name email role")
    .populate("assignmentHistory.operatorId", "name email phone")
    .populate("assignmentHistory.assignedBy", "name email role")
    .lean();

const attachOperatorWorkload = async <T>(requests: T[]): Promise<T[]> => {
  const operatorIds = requests
    .map((request) => {
      const operator = (request as Record<string, unknown>).operatorId as
        | { _id?: Types.ObjectId }
        | Types.ObjectId
        | null
        | undefined;
      if (operator && typeof operator === "object" && "_id" in operator) {
        return operator._id ?? null;
      }
      return null;
    })
    .filter((id): id is Types.ObjectId => Boolean(id));

  if (operatorIds.length === 0) {
    return requests;
  }

  const workloadMap = await getPendingWorkloadMap(operatorIds);

  return requests.map((request) => {
    const operator = (request as Record<string, unknown>).operatorId as
      | Record<string, unknown>
      | null
      | undefined;
    if (operator && typeof operator === "object" && "_id") {
      return {
        ...(request as Record<string, unknown>),
        operatorId: {
          ...operator,
          pendingWorkload: workloadMap.get(String(operator._id)) ?? 0,
        },
      } as T;
    }
    return request;
  });
};

const getPopulatedRequestById = async (
  requestId: string | Types.ObjectId,
) => {
  const requests = await populateRequestList({ _id: requestId }).limit(1);
  if (requests.length === 0) {
    return null;
  }
  const [withWorkload] = await attachOperatorWorkload(requests);
  return withWorkload ?? null;
};

// ==========================================
// GET ALL REQUESTS (MONITORING / FILTERS)
// ==========================================

const getAllRequests = async (query: RequestQuery) => {
  const page = query.page;
  const limit = query.limit;

  const baseFilter: Record<string, unknown> = {};

  if (query.status && query.status !== "ALL") {
    baseFilter.status = query.status;
  }

  if (query.paymentStatus && query.paymentStatus !== "ALL") {
    baseFilter.paymentStatus = query.paymentStatus;
  }

  if (query.areaId) {
    baseFilter.areaId = new Types.ObjectId(query.areaId);
  }

  if (query.search?.trim()) {
    const escaped = query.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    const matchingCustomers = await UserProfile.find({
      role: "CUSTOMER",
      $or: [{ name: regex }, { email: regex }, { phone: regex }],
    })
      .select("_id")
      .lean();

    baseFilter.$or = [
      { requestNumber: regex },
      { pickupAddress: regex },
      ...(matchingCustomers.length > 0
        ? [{ customerId: { $in: matchingCustomers.map((c) => c._id) } }]
        : []),
    ];
  }

  const filter: Record<string, unknown> = { ...baseFilter };

  if (query.assignment === "unassigned") {
    filter.operatorId = null;
  } else if (query.assignment === "assigned") {
    filter.operatorId = { $ne: null };
  }

  if (query.operatorId) {
    filter.operatorId = new Types.ObjectId(query.operatorId);
  }

  const sortOption: Record<string, 1 | -1> =
    query.sort === "oldest"
      ? { createdAt: 1 }
      : query.sort === "preferredDate"
        ? { preferredDate: 1 }
        : { createdAt: -1 };

  const [rawRequests, total, unassigned, assigned] = await Promise.all([
    populateRequestList(filter)
      .sort(sortOption)
      .skip((page - 1) * limit)
      .limit(limit),

    CollectionRequest.countDocuments(filter),

    CollectionRequest.countDocuments({
      ...baseFilter,
      operatorId: null,
    }),

    CollectionRequest.countDocuments({
      ...baseFilter,
      operatorId: { $ne: null },
    }),
  ]);

  const requests = await attachOperatorWorkload(rawRequests);

  return {
    requests,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
    stats: {
      total: unassigned + assigned,
      unassigned,
      assigned,
    },
  };
};

// ==========================================
// GET REQUEST DETAILS
// ==========================================

const getRequestById = async (requestId: string) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const request = await getPopulatedRequestById(requestId);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  return request;
};

// ==========================================
// APPROVE REQUEST
// ==========================================

const approveRequest = async (
  requestId: string,
  adminProfileId: string,
) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const request = await CollectionRequest.findById(requestId);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (request.status !== "REQUESTED") {
    throw new AppError(
      400,
      "Only requested collection requests can be approved",
    );
  }

  request.status = "APPROVED";

  request.statusHistory.push({
    status: "APPROVED",
    changedBy: new Types.ObjectId(adminProfileId),
    role: "ADMIN",
    note: "Request approved by admin",
    timestamp: new Date(),
  });

  await request.save();

  await notifyCustomerRequestApproved(
    request.customerId,
    request._id as Types.ObjectId,
    request.requestNumber,
  );

  return getPopulatedRequestById(request._id);
};

// ==========================================
// REJECT REQUEST
// ==========================================

const rejectRequest = async (
  requestId: string,
  adminProfileId: string,
  rejectionReason: string,
) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const request = await CollectionRequest.findById(requestId);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (request.status !== "REQUESTED") {
    throw new AppError(
      400,
      "Only requested requests can be rejected",
    );
  }

  request.status = "REJECTED";
  request.rejectionReason = rejectionReason;

  request.statusHistory.push({
    status: "REJECTED",
    changedBy: new Types.ObjectId(adminProfileId),
    role: "ADMIN",
    note: rejectionReason,
    timestamp: new Date(),
  });

  await request.save();

  await notifyCustomerRequestRejected(
    request.customerId,
    request._id as Types.ObjectId,
    request.requestNumber,
    rejectionReason,
  );

  return getPopulatedRequestById(request._id);
};

// ==========================================
// ASSIGN / REASSIGN OPERATOR (MANUAL)
// ==========================================

const assignOperator = async (
  requestId: string,
  operatorId: string,
  adminProfileId: string,
) => {
  if (
    !Types.ObjectId.isValid(requestId) ||
    !Types.ObjectId.isValid(operatorId)
  ) {
    throw new AppError(400, "Invalid request or operator ID");
  }

  const [request, operator] = await Promise.all([
    CollectionRequest.findById(requestId),
    UserProfile.findOne({ _id: operatorId, role: "OPERATOR" }),
  ]);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (!operator) {
    throw new AppError(404, "Operator not found");
  }

  if (!operator.isActive) {
    throw new AppError(
      400,
      "Inactive or deactivated operators cannot be assigned new requests",
    );
  }

  if (!operator.assignedAreaId) {
    throw new AppError(400, "This operator has no assigned area");
  }

  if (
    !(ASSIGNABLE_STATUSES as readonly string[]).includes(request.status)
  ) {
    throw new AppError(
      400,
      `Requests in ${request.status} status cannot be assigned to an operator`,
    );
  }

  const assignedArea = await Area.findOne({
    _id: operator.assignedAreaId,
    isActive: true,
  }).lean();

  if (!assignedArea) {
    throw new AppError(
      400,
      "The operator's assigned area is inactive or no longer exists",
    );
  }

  if (operator.assignedAreaId.toString() !== request.areaId.toString()) {
    throw new AppError(
      400,
      "Operator is not assigned to this request area",
    );
  }

  if (request.operatorId?.toString() === operatorId) {
    throw new AppError(
      400,
      "This request is already assigned to the selected operator",
    );
  }

  const previousOperatorId = request.operatorId ?? null;
  const nextStatus =
    request.status === "REQUESTED" || request.status === "APPROVED"
      ? "PICKUP_ASSIGNED"
      : request.status;
  const assignedAt = new Date();

  // Atomic conditional update: only succeeds if the request's status and
  // current operator still match what was validated above.
  const updated = await CollectionRequest.findOneAndUpdate(
    {
      _id: request._id,
      status: request.status,
      operatorId: previousOperatorId,
    },
    {
      $set: {
        operatorId: operator._id,
        status: nextStatus,
      },
      $push: {
        statusHistory: {
          status: nextStatus,
          changedBy: new Types.ObjectId(adminProfileId),
          role: "ADMIN",
          note: previousOperatorId
            ? `Operator reassigned to ${operator.name} by admin`
            : `Operator ${operator.name} assigned by admin`,
          timestamp: assignedAt,
        },
        assignmentHistory: {
          operatorId: operator._id,
          assignedBy: new Types.ObjectId(adminProfileId),
          method: "MANUAL",
          note: previousOperatorId
            ? "Reassigned by admin"
            : "Manually assigned by admin",
          assignedAt,
        },
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new AppError(
      409,
      "Request assignment changed concurrently. Please refresh and try again.",
    );
  }

  const isReassignment = Boolean(previousOperatorId);

  await Promise.all([
    notifyOperatorAssigned(
      operator._id,
      updated._id as Types.ObjectId,
      updated.requestNumber,
      {
        reassigned: isReassignment,
        note: `Pickup request ${updated.requestNumber} has been ${
          isReassignment ? "reassigned" : "assigned"
        } to you by Admin. Please review it and confirm the pickup schedule.`,
      },
    ),
    notifyCustomerOperatorAssigned(
      request.customerId,
      updated._id as Types.ObjectId,
      updated.requestNumber,
      operator.name,
      { reassigned: isReassignment },
    ),
  ]);

  return getPopulatedRequestById(updated._id as Types.ObjectId);
};

// ==========================================
// CONFIRM PAYMENT (ADMIN VERIFICATION)
// ==========================================

const verifyPayment = async (
  requestId: string,
  adminProfileId: string,
  paymentMethod?: string,
) => {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const request = await CollectionRequest.findById(requestId);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (request.paymentStatus === "PAID") {
    throw new AppError(
      400,
      "Payment has already been confirmed for this request",
    );
  }

  if (request.status !== "AWAITING_PAYMENT" && request.status !== "COLLECTED") {
    throw new AppError(
      400,
      `Payment cannot be confirmed while request status is ${request.status}`,
    );
  }

  const amount = Number(
    (request.finalFee > 0 ? request.finalFee : request.estimatedFee).toFixed(2),
  );

  if (amount <= 0) {
    throw new AppError(400, "This request has no payable amount");
  }

  const paidAt = new Date();
  const method = paymentMethod?.trim() || "MANUAL_CONFIRMATION";
  const previousStatus = request.status;
  const previousPaymentStatus = request.paymentStatus;
  const previousStatusHistory = request.statusHistory.map((entry) => {
    const subdoc = entry as unknown as { toObject?: () => unknown };
    return typeof subdoc.toObject === "function" ? subdoc.toObject() : entry;
  });

  // Atomic claim so two concurrent confirmations cannot both mark it paid.
  const claimed = await CollectionRequest.findOneAndUpdate(
    {
      _id: request._id,
      status: previousStatus,
      paymentStatus: previousPaymentStatus,
    },
    {
      $set: {
        paymentStatus: "PAID",
        status: "PAID",
      },
      $push: {
        statusHistory: {
          status: "PAID",
          changedBy: new Types.ObjectId(adminProfileId),
          role: "ADMIN",
          note: `Payment of ৳${amount.toFixed(2)} confirmed by admin (${method})`,
          timestamp: paidAt,
        },
      },
    },
    { new: true },
  );

  if (!claimed) {
    throw new AppError(
      409,
      "Payment state changed concurrently. Please refresh and try again.",
    );
  }

  try {
    await Payment.create({
      requestId: claimed._id,
      customerId: claimed.customerId,
      tranId: `ADM-${claimed.requestNumber}-${Date.now()}`,
      amount,
      currency: "BDT",
      paymentMethod: method,
      status: "PAID",
      paidAt,
    });
  } catch (error) {
    // Roll back the request state if payment record creation failed.
    await CollectionRequest.updateOne(
      { _id: claimed._id },
      {
        $set: {
          paymentStatus: previousPaymentStatus,
          status: previousStatus,
          statusHistory: previousStatusHistory,
        },
      },
    ).catch((rollbackError) => {
      console.error("Failed to roll back payment confirmation:", rollbackError);
    });
    throw error;
  }

  const customer = await UserProfile.findById(claimed.customerId)
    .select("name")
    .lean();

  await notifyPaymentCompleted({
    requestId: claimed._id as Types.ObjectId,
    requestNumber: claimed.requestNumber,
    customerId: claimed.customerId,
    customerName: customer?.name ?? "Customer",
    amount,
  });

  return getPopulatedRequestById(claimed._id as Types.ObjectId);
};

// ==========================================
// EXPORT SERVICE
// ==========================================

export const AdminRequestService = {
  getAllRequests,
  getRequestById,
  approveRequest,
  rejectRequest,
  assignOperator,
  verifyPayment,
};
