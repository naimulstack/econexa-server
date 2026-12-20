
import mongoose, { Types } from "mongoose";
import { CollectionRequest } from "./collectionRequest.model.js";
import { Category } from "../categories/category.model.js";
import { Area } from "../areas/area.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import AppError from "../../errors/AppError.js";
import {
  findBestOperatorForArea,
} from "./requestAssignment.service.js";
import {
  notifyAdminsNewRequest,
  notifyCustomerOperatorAssigned,
  notifyCustomerRequestCancelled,
  notifyCustomerRequestSubmitted,
  notifyOperatorAssigned,
} from "../notifications/notification.service.js";

interface CreateRequestPayload {
  items: {
    categoryId: string;
    estimatedWeightKg: number;
    description?: string;
    wasteImageUrl?: string;
  }[];
  areaId: string;
  pickupAddress: string;
  preferredDate: Date;
  preferredTimeSlot: string;
  instructions?: string;
}

const generateRequestNumber = async () => {
  let requestNumber = "";

  for (let attempt = 0; attempt < 5; attempt++) {
    const random = Math.floor(100000 + Math.random() * 900000);

    requestNumber = `ECN-${new Date().getFullYear()}-${random}`;

    const exists = await CollectionRequest.exists({ requestNumber });

    if (!exists) return requestNumber;
  }

  throw new AppError(500, "Could not generate request number");
};

// ==========================================
// CREATE REQUEST
// ==========================================

const createCollectionRequest = async (
  authUserId: string,
  payload: CreateRequestPayload,
) => {
  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  const area = await Area.findOne({
    _id: payload.areaId,
    isActive: true,
  });

  if (!area) {
    throw new AppError(404, "Active pickup area not found");
  }

  const categoryIds = payload.items.map(
    (item) => new Types.ObjectId(item.categoryId),
  );

  const categories = await Category.find({
    _id: { $in: categoryIds },
    isActive: true,
  });

  if (categories.length !== categoryIds.length) {
    throw new AppError(
      400,
      "One or more categories are invalid or inactive",
    );
  }

  const categoryMap = new Map(
    categories.map((category) => [
      category._id.toString(),
      category,
    ]),
  );

  let estimatedFee = 0;

  const requestItems = payload.items.map((item) => {
    const category = categoryMap.get(item.categoryId);

    if (!category) {
      throw new AppError(400, "Invalid category");
    }

    const itemFee =
      category.pricePerKg * item.estimatedWeightKg;

    estimatedFee += itemFee;

    return {
      categoryId: category._id,
      categoryNameSnapshot: category.name,
      unitPriceSnapshot: category.pricePerKg,
      estimatedWeightKg: item.estimatedWeightKg,
      description: item.description,
      wasteImageUrl: item.wasteImageUrl,
      actualWeightKg: 0,
      itemFinalFee: 0,
      processingStatus: "PENDING" as const,
    };
  });

  const requestNumber = await generateRequestNumber();

  const collectionRequest = await CollectionRequest.create({
    requestNumber,
    customerId: customer._id,
    areaId: area._id,
    items: requestItems,
    pickupAddress: payload.pickupAddress,
    preferredDate: payload.preferredDate,
    preferredTimeSlot: payload.preferredTimeSlot,
    instructions: payload.instructions,
    estimatedFee: Number(estimatedFee.toFixed(2)),
    finalFee: 0,
    status: "REQUESTED",
    paymentStatus: "UNPAID",
    statusHistory: [
      {
        status: "REQUESTED",
        changedBy: customer._id,
        role: "CUSTOMER",
        note: "Pickup request submitted",
        timestamp: new Date(),
      },
    ],
  });

  // ==========================================
  // NOTIFY: CUSTOMER SUBMITTED
  // ==========================================

  await notifyCustomerRequestSubmitted(
    customer._id as Types.ObjectId,
    collectionRequest._id as Types.ObjectId,
    collectionRequest.requestNumber,
    collectionRequest.estimatedFee,
  );

  // ==========================================
  // AUTOMATIC OPERATOR ASSIGNMENT
  // ==========================================

  const bestOperator = await findBestOperatorForArea(
    area._id as Types.ObjectId,
  );

  if (!bestOperator) {
    await notifyAdminsNewRequest({
      requestId: collectionRequest._id as Types.ObjectId,
      requestNumber: collectionRequest.requestNumber,
      customerName: customer.name,
      areaName: area.name,
    });

    return collectionRequest;
  }

  const { operator, pendingWorkload } = bestOperator;
  const assignedAt = new Date();

  // Atomic claim: only assigns when the request is still unassigned and
  // in REQUESTED status, so simultaneous assignment attempts cannot
  // assign the same request twice.
  const assignedRequest = await CollectionRequest.findOneAndUpdate(
    {
      _id: collectionRequest._id,
      operatorId: null,
      status: "REQUESTED",
    },
    {
      $set: {
        operatorId: operator._id,
        status: "PICKUP_ASSIGNED",
      },
      $push: {
        statusHistory: {
          status: "PICKUP_ASSIGNED",
          changedBy: customer._id,
          role: "CUSTOMER",
          note: `Automatically assigned to operator ${operator.name} (pending workload before assignment: ${pendingWorkload})`,
          timestamp: assignedAt,
        },
        assignmentHistory: {
          operatorId: operator._id,
          assignedBy: null,
          method: "AUTO",
          note: `Assigned automatically by workload balancing (pending workload before assignment: ${pendingWorkload})`,
          assignedAt,
        },
      },
    },
    { new: true },
  );

  if (!assignedRequest) {
    await notifyAdminsNewRequest({
      requestId: collectionRequest._id as Types.ObjectId,
      requestNumber: collectionRequest.requestNumber,
      customerName: customer.name,
      areaName: area.name,
    });
    return collectionRequest;
  }

  await Promise.all([
    notifyOperatorAssigned(
      operator._id,
      assignedRequest._id as Types.ObjectId,
      assignedRequest.requestNumber,
    ),
    notifyCustomerOperatorAssigned(
      customer._id as Types.ObjectId,
      assignedRequest._id as Types.ObjectId,
      assignedRequest.requestNumber,
      operator.name,
    ),
    notifyAdminsNewRequest({
      requestId: assignedRequest._id as Types.ObjectId,
      requestNumber: assignedRequest.requestNumber,
      customerName: customer.name,
      areaName: area.name,
      assignedOperatorName: operator.name,
    }),
  ]);

  return assignedRequest;
};

// ==========================================
// GET MY REQUESTS
// ==========================================

const getMyCollectionRequests = async (authUserId: string) => {
  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  return CollectionRequest.find({
    customerId: customer._id,
  })
    .populate("areaId", "name")
    .sort({ createdAt: -1 });
};

// ==========================================
// GET REQUEST DETAILS
// ==========================================

const getMyCollectionRequestById = async (
  authUserId: string,
  requestId: string,
) => {
  if (!mongoose.isValidObjectId(requestId)) {
    throw new AppError(400, "Invalid request ID");
  }

  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  const request = await CollectionRequest.findOne({
    _id: requestId,
    customerId: customer._id,
  }).populate("areaId", "name");

  if (!request) {
    throw new AppError(404, "Request not found");
  }

  return request;
};

// ==========================================
// CANCEL REQUEST
// ==========================================

const cancelCollectionRequest = async (
  authUserId: string,
  requestId: string,
  cancellationReason: string,
) => {
  const request = await getMyCollectionRequestById(
    authUserId,
    requestId,
  );

  if (
    !["REQUESTED", "APPROVED", "PICKUP_ASSIGNED", "SCHEDULED"].includes(
      request.status,
    )
  ) {
    throw new AppError(
      400,
      "This request cannot be cancelled at its current status",
    );
  }

  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  request.status = "CANCELLED";
  request.cancellationReason = cancellationReason;

  request.statusHistory.push({
    status: "CANCELLED",
    changedBy: customer._id,
    role: "CUSTOMER",
    note: cancellationReason,
    timestamp: new Date(),
  });

  await request.save();

  await notifyCustomerRequestCancelled(
    customer._id as Types.ObjectId,
    request._id as Types.ObjectId,
    request.requestNumber,
    cancellationReason,
  );

  return request;
};

export const CollectionRequestService = {
  createCollectionRequest,
  getMyCollectionRequests,
  getMyCollectionRequestById,
  cancelCollectionRequest,
};
