import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { RecyclingRecord } from "../recycling/recyclingRecord.model.js";
import { RecyclingCenter } from "../recycling-centers/recyclingCenter.model.js";
import {
  notifyCustomerPickupScheduled,
  notifyCustomerWasteCollected,
  notifyRecyclingCompleted,
} from "../notifications/notification.service.js";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const getOperatorDashboardData = async (operatorProfileId: string) => {
  const operatorId = new Types.ObjectId(operatorProfileId);

  const [
    statusCounts,
    weightStats,
    monthlyCollectionRaw,
    categoryDistribution,
    recentRequests,
  ] = await Promise.all([
    CollectionRequest.aggregate([
      { $match: { operatorId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    CollectionRequest.aggregate([
      {
        $match: {
          operatorId,
          status: {
            $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
          },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: null,
          totalCollectedWeight: { $sum: "$items.actualWeightKg" },
        },
      },
    ]),
    CollectionRequest.aggregate([
      {
        $match: {
          operatorId,
          status: {
            $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
          },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: {
            year: { $year: { $ifNull: ["$collectedAt", "$createdAt"] } },
            month: { $month: { $ifNull: ["$collectedAt", "$createdAt"] } },
          },
          weight: { $sum: "$items.actualWeightKg" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $limit: 12 },
    ]),
    CollectionRequest.aggregate([
      {
        $match: {
          operatorId,
          status: {
            $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
          },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.categoryNameSnapshot",
          weight: { $sum: "$items.actualWeightKg" },
        },
      },
      { $project: { _id: 0, name: "$_id", value: { $round: ["$weight", 2] } } },
      { $sort: { value: -1 } },
    ]),
    CollectionRequest.find({ operatorId })
      .populate("customerId", "name email phone")
      .populate("areaId", "name city")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const countMap = new Map<string, number>(
    statusCounts.map((s: { _id: string; count: number }) => [s._id, s.count]),
  );

  const totalAssigned = statusCounts.reduce(
    (sum: number, s: { count: number }) => sum + s.count,
    0,
  );
  const newAssigned =
    (countMap.get("PICKUP_ASSIGNED") ?? 0) + (countMap.get("APPROVED") ?? 0);
  const scheduledPickups = countMap.get("SCHEDULED") ?? 0;
  const collectedRequests =
    (countMap.get("COLLECTED") ?? 0) +
    (countMap.get("AWAITING_PAYMENT") ?? 0) +
    (countMap.get("PAID") ?? 0);
  const completedRequests = countMap.get("COMPLETED") ?? 0;

  return {
    summary: {
      totalAssigned,
      newAssigned,
      scheduledPickups,
      collectedRequests,
      completedRequests,
      totalCollectedWeight: weightStats[0]?.totalCollectedWeight ?? 0,
    },
    charts: {
      monthlyCollection: monthlyCollectionRaw.map((m) => ({
        month: `${MONTH_NAMES[(m._id.month - 1) % 12]} ${String(m._id.year).slice(-2)}`,
        weight: Number(m.weight.toFixed(2)),
      })),
      categoryDistribution,
    },
    recentRequests,
  };
};

export const getOperatorAssignedRequests = async (
  operatorProfileId: string,
  query: {
    search?: string;
    status?: string;
    page?: string | number;
    limit?: string | number;
    sort?: string;
  },
) => {
  const operatorId = new Types.ObjectId(operatorProfileId);
  const filter: Record<string, unknown> = { operatorId };

  if (query.status && query.status !== "ALL") {
    filter.status = query.status;
  }

  if (query.search?.trim()) {
    const escaped = query.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [
      { requestNumber: regex },
      { pickupAddress: regex },
      { "items.categoryNameSnapshot": regex },
    ];
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const sortOption: Record<string, 1 | -1> =
    query.sort === "oldest"
      ? { createdAt: 1 }
      : query.sort === "preferredDate"
        ? { preferredDate: 1 }
        : { createdAt: -1 };

  const [items, total] = await Promise.all([
    CollectionRequest.find(filter)
      .populate("customerId", "name email phone")
      .populate("areaId", "name city")
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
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

export const getOperatorRequestDetails = async (
  operatorProfileId: string,
  requestId: string,
) => {
  const request = await CollectionRequest.findOne({
    _id: requestId,
    operatorId: operatorProfileId,
  })
    .populate("customerId", "name email phone")
    .populate("areaId", "name city")
    .lean();

  if (!request) {
    throw new AppError(404, "Assigned collection request not found");
  }

  const recyclingRecords = await RecyclingRecord.find({ requestId })
    .populate("centerId", "name address")
    .lean();

  return { request, recyclingRecords };
};

export const confirmPickupSchedule = async (
  operatorProfileId: string,
  requestId: string,
  confirmedPickupDate: Date,
  confirmedTimeSlot: string,
) => {
  const request = await CollectionRequest.findOne({
    _id: requestId,
    operatorId: operatorProfileId,
  });

  if (!request) {
    throw new AppError(404, "Assigned collection request not found");
  }

  if (request.status !== "PICKUP_ASSIGNED" && request.status !== "APPROVED") {
    throw new AppError(
      400,
      "Only assigned requests awaiting scheduling can be scheduled",
    );
  }

  request.confirmedPickupDate = confirmedPickupDate;
  request.confirmedTimeSlot = confirmedTimeSlot;
  request.status = "SCHEDULED";
  request.statusHistory.push({
    status: "SCHEDULED",
    changedBy: new Types.ObjectId(operatorProfileId),
    role: "OPERATOR",
    note: `Pickup scheduled for ${confirmedPickupDate.toDateString()} (${confirmedTimeSlot})`,
    timestamp: new Date(),
  });

  await request.save();

  await notifyCustomerPickupScheduled(
    request.customerId,
    request._id as Types.ObjectId,
    request.requestNumber,
    confirmedPickupDate,
    confirmedTimeSlot,
  );

  return request;
};

export const recordWasteCollection = async (
  operatorProfileId: string,
  requestId: string,
  payload: {
    items: { categoryId: string; actualWeightKg: number }[];
    collectionProofImages?: string[];
    collectionNotes?: string;
  },
) => {
  const request = await CollectionRequest.findOne({
    _id: requestId,
    operatorId: operatorProfileId,
  });

  if (!request) {
    throw new AppError(404, "Assigned collection request not found");
  }

  if (request.status !== "SCHEDULED") {
    throw new AppError(
      400,
      "Only SCHEDULED requests can be marked as collected",
    );
  }

  const weightMap = new Map(
    payload.items.map((i) => [i.categoryId, i.actualWeightKg]),
  );

  let finalFee = 0;
  let totalActualWeight = 0;

  for (const item of request.items) {
    const actual = weightMap.get(item.categoryId.toString());
    if (actual === undefined) {
      throw new AppError(
        400,
        `Actual weight is required for ${item.categoryNameSnapshot}`,
      );
    }
    item.actualWeightKg = actual;
    item.itemFinalFee = Number((actual * item.unitPriceSnapshot).toFixed(2));
    finalFee += item.itemFinalFee;
    totalActualWeight += actual;
  }

  if (totalActualWeight <= 0) {
    throw new AppError(400, "Total actual collected weight must be greater than 0");
  }

  request.finalFee = Number(finalFee.toFixed(2));
  request.paymentStatus = "PENDING";
  request.collectionProofImages = payload.collectionProofImages ?? [];
  request.collectionNotes = payload.collectionNotes;
  request.collectedAt = new Date();
  request.status = "COLLECTED";
  request.statusHistory.push({
    status: "COLLECTED",
    changedBy: new Types.ObjectId(operatorProfileId),
    role: "OPERATOR",
    note: `Waste collected (${totalActualWeight.toFixed(2)} kg)`,
    timestamp: new Date(),
  });

  request.status = "AWAITING_PAYMENT";
  request.statusHistory.push({
    status: "AWAITING_PAYMENT",
    changedBy: new Types.ObjectId(operatorProfileId),
    role: "OPERATOR",
    note: `Final collection fee calculated: ৳${request.finalFee.toFixed(2)}`,
    timestamp: new Date(),
  });

  await request.save();

  await notifyCustomerWasteCollected(
    request.customerId,
    request._id as Types.ObjectId,
    request.requestNumber,
    request.finalFee,
  );

  return request;
};

export const saveRecyclingRecord = async (
  operatorProfileId: string,
  requestId: string,
  payload: {
    categoryId: string;
    recyclableWeightKg: number;
    nonRecyclableWeightKg: number;
    centerId?: string | null;
    notes?: string;
  },
) => {
  const request = await CollectionRequest.findOne({
    _id: requestId,
    operatorId: operatorProfileId,
  });

  if (!request) {
    throw new AppError(404, "Assigned collection request not found");
  }

  if (request.status !== "PAID" || request.paymentStatus !== "PAID") {
    throw new AppError(
      400,
      "Recycling can only be recorded after payment is verified (PAID)",
    );
  }

  const item = request.items.find(
    (i) => i.categoryId.toString() === payload.categoryId,
  );
  if (!item) {
    throw new AppError(404, "Category item not found in this request");
  }

  const sum = payload.recyclableWeightKg + payload.nonRecyclableWeightKg;
  if (Math.abs(sum - item.actualWeightKg) > 0.001) {
    throw new AppError(
      400,
      `Recyclable (${payload.recyclableWeightKg}) + Non-Recyclable (${payload.nonRecyclableWeightKg}) must equal Actual Weight (${item.actualWeightKg} kg)`,
    );
  }

  if (payload.centerId) {
    const center = await RecyclingCenter.findOne({
      _id: payload.centerId,
      isActive: true,
    });
    if (!center) {
      throw new AppError(404, "Active recycling center not found");
    }
  }

  const record = await RecyclingRecord.findOneAndUpdate(
    { requestId: request._id, categoryId: item.categoryId },
    {
      requestId: request._id,
      operatorId: new Types.ObjectId(operatorProfileId),
      categoryId: item.categoryId,
      categoryNameSnapshot: item.categoryNameSnapshot,
      centerId: payload.centerId ? new Types.ObjectId(payload.centerId) : null,
      actualWeightKg: item.actualWeightKg,
      recyclableWeightKg: payload.recyclableWeightKg,
      nonRecyclableWeightKg: payload.nonRecyclableWeightKg,
      notes: payload.notes,
      processingStatus: "PROCESSED",
      processedAt: new Date(),
    },
    { upsert: true, new: true, runValidators: true },
  );

  item.processingStatus = "PROCESSED";
  await request.save();

  return { record, request };
};

export const completeRecyclingRequest = async (
  operatorProfileId: string,
  requestId: string,
) => {
  const request = await CollectionRequest.findOne({
    _id: requestId,
    operatorId: operatorProfileId,
  });

  if (!request) {
    throw new AppError(404, "Assigned collection request not found");
  }

  if (request.status !== "PAID") {
    throw new AppError(400, "Only PAID requests can be marked COMPLETED");
  }

  const allProcessed = request.items.every(
    (item) => item.processingStatus === "PROCESSED",
  );
  if (!allProcessed) {
    throw new AppError(
      400,
      "All waste categories must be PROCESSED before completing the request",
    );
  }

  request.status = "COMPLETED";
  request.statusHistory.push({
    status: "COMPLETED",
    changedBy: new Types.ObjectId(operatorProfileId),
    role: "OPERATOR",
    note: "All waste categories sorted and recycling completed",
    timestamp: new Date(),
  });

  await request.save();

  await notifyRecyclingCompleted({
    requestId: request._id as Types.ObjectId,
    requestNumber: request.requestNumber,
    customerId: request.customerId,
  });

  return request;
};
