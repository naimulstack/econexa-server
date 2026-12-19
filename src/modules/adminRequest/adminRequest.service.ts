
import { Types } from "mongoose";

import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import AppError from "../../errors/AppError.js";

// ==========================================
// GET ALL REQUESTS
// ==========================================

const getAllRequests = async (query: {
  status?: string;
  page?: number;
  limit?: number;
}) => {
  const page = query.page || 1;
  const limit = query.limit || 10;

  const filter: Record<string, unknown> = {};

  if (query.status) {
    filter.status = query.status;
  }

  const [requests, total] = await Promise.all([
    CollectionRequest.find(filter)
      .populate("customerId", "name email phone")
      .populate("operatorId", "name email phone")
      .populate("areaId", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    CollectionRequest.countDocuments(filter),
  ]);

  return {
    requests,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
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

  const request = await CollectionRequest.findById(requestId)
    .populate("customerId", "name email phone")
    .populate("operatorId", "name email phone")
    .populate("areaId", "name");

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

  return CollectionRequest.findById(request._id)
    .populate("customerId", "name email phone")
    .populate("operatorId", "name email phone")
    .populate("areaId", "name");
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

  return CollectionRequest.findById(request._id)
    .populate("customerId", "name email phone")
    .populate("operatorId", "name email phone")
    .populate("areaId", "name");
};

// ==========================================
// ASSIGN OPERATOR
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

  const request = await CollectionRequest.findById(requestId);

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (request.status !== "APPROVED") {
    throw new AppError(
      400,
      "Only approved requests can be assigned to an operator",
    );
  }

  const operator = await UserProfile.findOne({
    _id: operatorId,
    role: "OPERATOR",
    isActive: true,
  });

  if (!operator) {
    throw new AppError(404, "Active operator not found");
  }

  if (!operator.assignedAreaId) {
    throw new AppError(
      400,
      "This operator has no assigned area",
    );
  }

  if (
    operator.assignedAreaId.toString() !== request.areaId.toString()
  ) {
    throw new AppError(
      400,
      "Operator is not assigned to this request area",
    );
  }

  request.operatorId = operator._id;

  request.statusHistory.push({
    status: request.status,
    changedBy: new Types.ObjectId(adminProfileId),
    role: "ADMIN",
    note: `Operator ${operator.name} assigned to this request`,
    timestamp: new Date(),
  });

  await request.save();

  return CollectionRequest.findById(request._id)
    .populate("customerId", "name email phone")
    .populate("operatorId", "name email phone")
    .populate("areaId", "name");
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
};
