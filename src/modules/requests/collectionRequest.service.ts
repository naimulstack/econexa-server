import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import {
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  type PaymentStatus,
  type RequestStatus,
  type UserRole,
} from "../../types/enums.js";
import { Area } from "../areas/area.model.js";
import { Category } from "../categories/category.model.js";
import { Notification } from "../notifications/notification.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import {
  CollectionRequest,
  type ICollectionRequest,
  type IRequestItem,
} from "./collectionRequest.model.js";

export interface CreateRequestItemInput {
  categoryId: string;
  estimatedWeightKg: number;
  description?: string;
  wasteImageUrl?: string;
}

export interface CreateCollectionRequestInput {
  items: CreateRequestItemInput[];
  areaId: string;
  pickupAddress: string;
  preferredDate: string;
  preferredTimeSlot: string;
  instructions?: string;
}

export interface ListRequestsQuery {
  search?: string;
  status?: string;
  paymentStatus?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const assertValidId = (id: string, message: string): void => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, message);
  }
};

const getCustomerProfile = async (authUserId: string) => {
  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  });

  if (!customer) {
    throw new AppError(403, "Only active customers can create pickup requests");
  }

  return customer;
};

const generateRequestNumber = async (): Promise<string> => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const randomPart = Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()
      .padEnd(4, "0");
    const requestNumber = `ECO-${datePart}-${randomPart}`;
    const exists = await CollectionRequest.exists({ requestNumber });

    if (!exists) {
      return requestNumber;
    }
  }

  throw new AppError(500, "Could not generate a unique request number");
};

export const createCollectionRequestIntoDB = async (
  authUserId: string,
  payload: CreateCollectionRequestInput,
): Promise<ICollectionRequest> => {
  const customer = await getCustomerProfile(authUserId);

  const uniqueCategoryIds = new Set(
    payload.items.map((item) => item.categoryId),
  );

  if (uniqueCategoryIds.size !== payload.items.length) {
    throw new AppError(
      400,
      "Duplicate waste categories are not allowed in a single request",
    );
  }

  assertValidId(payload.areaId, "Invalid pickup area ID");

  for (const item of payload.items) {
    assertValidId(item.categoryId, "Invalid waste category ID");
  }

  const preferredDate = new Date(payload.preferredDate);
  if (Number.isNaN(preferredDate.getTime())) {
    throw new AppError(400, "Preferred pickup date is invalid");
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  if (preferredDate < startOfToday) {
    throw new AppError(400, "Preferred pickup date cannot be in the past");
  }

  const area = await Area.findOne({ _id: payload.areaId, isActive: true });
  if (!area) {
    throw new AppError(404, "Selected pickup area is not available");
  }

  const categoryIds = [...uniqueCategoryIds];
  const categories = await Category.find({
    _id: { $in: categoryIds },
    isActive: true,
  });

  if (categories.length !== categoryIds.length) {
    throw new AppError(
      400,
      "One or more selected waste categories are not available",
    );
  }

  const categoryById = new Map(
    categories.map((category) => [category._id.toString(), category]),
  );

  const items: IRequestItem[] = payload.items.map((item) => {
    const category = categoryById.get(item.categoryId);
    if (!category) {
      throw new AppError(400, "Selected waste category is not available");
    }

    return {
      categoryId: category._id as Types.ObjectId,
      categoryNameSnapshot: category.name,
      unitPriceSnapshot: category.pricePerKg,
      estimatedWeightKg: item.estimatedWeightKg,
      description: item.description?.trim() || undefined,
      wasteImageUrl: item.wasteImageUrl?.trim() || undefined,
      actualWeightKg: 0,
      itemFinalFee: 0,
      processingStatus: "PENDING",
    };
  });

  const estimatedFee = Number(
    items
      .reduce(
        (total, item) =>
          total + item.estimatedWeightKg * item.unitPriceSnapshot,
        0,
      )
      .toFixed(2),
  );

  const requestNumber = await generateRequestNumber();
  const now = new Date();

  const createdRequest = await CollectionRequest.create({
    requestNumber,
    customerId: customer._id,
    operatorId: null,
    areaId: area._id,
    items,
    pickupAddress: payload.pickupAddress.trim(),
    preferredDate,
    preferredTimeSlot: payload.preferredTimeSlot.trim(),
    instructions: payload.instructions?.trim() || undefined,
    estimatedFee,
    finalFee: 0,
    status: "REQUESTED",
    paymentStatus: "UNPAID",
    statusHistory: [
      {
        status: "REQUESTED",
        changedBy: customer._id,
        role: "CUSTOMER",
        note: "Pickup request created",
        timestamp: now,
      },
    ],
  });

  try {
    const admins = await UserProfile.find({
      role: "ADMIN",
      isActive: true,
    }).select("_id");

    if (admins.length > 0) {
      await Notification.insertMany(
        admins.map((admin) => ({
          recipientId: admin._id,
          type: "NEW_REQUEST",
          title: "New pickup request",
          message: `New pickup request ${createdRequest.requestNumber} was submitted by ${customer.name}.`,
          relatedRequestId: createdRequest._id,
          isRead: false,
        })),
      );
    }
  } catch {
    // Notification failure should not block request creation.
  }

  return createdRequest;
};

export const listCollectionRequestsFromDB = async (
  profileId: string,
  role: UserRole,
  query: ListRequestsQuery,
) => {
  assertValidId(profileId, "Invalid profile ID");

  const filter: Record<string, unknown> = {};

  if (role === "CUSTOMER") {
    filter.customerId = new Types.ObjectId(profileId);
  } else if (role === "OPERATOR") {
    filter.operatorId = new Types.ObjectId(profileId);
  }

  if (query.search?.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [
      { requestNumber: regex },
      { pickupAddress: regex },
      { "items.categoryNameSnapshot": regex },
    ];
  }

  if (query.status?.trim()) {
    const status = query.status.trim().toUpperCase();
    if (!REQUEST_STATUSES.includes(status as RequestStatus)) {
      throw new AppError(400, "Invalid request status filter");
    }
    filter.status = status;
  }

  if (query.paymentStatus?.trim()) {
    const paymentStatus = query.paymentStatus.trim().toUpperCase();
    if (!PAYMENT_STATUSES.includes(paymentStatus as PaymentStatus)) {
      throw new AppError(400, "Invalid payment status filter");
    }
    filter.paymentStatus = paymentStatus;
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const sortOption: Record<string, 1 | -1> =
    query.sort === "oldest"
      ? { createdAt: 1 }
      : query.sort === "date_asc"
        ? { preferredDate: 1 }
        : query.sort === "date_desc"
          ? { preferredDate: -1 }
          : query.sort === "fee_asc"
            ? { estimatedFee: 1 }
            : query.sort === "fee_desc"
              ? { estimatedFee: -1 }
              : { createdAt: -1 };

  const [items, total] = await Promise.all([
    CollectionRequest.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .populate("areaId", "name city")
      .lean(),
    CollectionRequest.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getCollectionRequestByIdFromDB = async (
  profileId: string,
  role: UserRole,
  requestId: string,
) => {
  assertValidId(requestId, "Invalid request ID");

  const request = await CollectionRequest.findById(requestId)
    .populate("areaId", "name city")
    .populate("operatorId", "name phone")
    .populate("customerId", "name email phone");

  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (role === "CUSTOMER") {
    const customerId =
      typeof request.customerId === "object" && request.customerId !== null
        ? (request.customerId as { _id?: Types.ObjectId })._id
        : request.customerId;
    if (String(customerId) !== profileId) {
      throw new AppError(403, "You are not allowed to access this request");
    }
  } else if (role === "OPERATOR") {
    const operatorId =
      typeof request.operatorId === "object" && request.operatorId !== null
        ? (request.operatorId as { _id?: Types.ObjectId })._id
        : request.operatorId;
    if (String(operatorId) !== profileId) {
      throw new AppError(403, "You are not allowed to access this request");
    }
  } else if (role !== "ADMIN") {
    throw new AppError(403, "You are not allowed to access this request");
  }

  return request;
};

export const cancelCollectionRequestIntoDB = async (
  profileId: string,
  role: UserRole,
  requestId: string,
  cancellationReason?: string,
) => {
  assertValidId(requestId, "Invalid request ID");
  assertValidId(profileId, "Invalid profile ID");

  const request = await CollectionRequest.findById(requestId);
  if (!request) {
    throw new AppError(404, "Collection request not found");
  }

  if (role === "CUSTOMER" && String(request.customerId) !== profileId) {
    throw new AppError(403, "You are not allowed to cancel this request");
  }

  if (role !== "CUSTOMER" && role !== "ADMIN") {
    throw new AppError(403, "You are not allowed to cancel this request");
  }

  const cancellableStatuses: RequestStatus[] = [
    "REQUESTED",
    "APPROVED",
    "SCHEDULED",
  ];

  if (!cancellableStatuses.includes(request.status)) {
    throw new AppError(
      400,
      `Request cannot be cancelled when its status is ${request.status}`,
    );
  }

  request.status = "CANCELLED";
  if (cancellationReason?.trim()) {
    request.cancellationReason = cancellationReason.trim();
  }

  request.statusHistory.push({
    status: "CANCELLED",
    changedBy: new Types.ObjectId(profileId),
    role,
    note: cancellationReason?.trim() || "Request cancelled",
    timestamp: new Date(),
  });

  await request.save();
  return request;
};
