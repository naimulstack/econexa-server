import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { UserProfile } from "../users/userProfile.model.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { Payment } from "../payments/payment.model.js";

const getCustomerId = async (authUserId: string): Promise<Types.ObjectId> => {
  const customer = await UserProfile.findOne({
    authUserId,
    role: "CUSTOMER",
    isActive: true,
  }).select("_id");

  if (!customer) {
    throw new AppError(404, "Customer profile not found");
  }

  return customer._id as Types.ObjectId;
};

// ==========================================
// CUSTOMER DASHBOARD SUMMARY
// ==========================================

export const getCustomerSummary = async (authUserId: string) => {
  const customerId = await getCustomerId(authUserId);

  const [requestStats] = await CollectionRequest.aggregate([
    {
      $match: {
        customerId,
      },
    },
    {
      $group: {
        _id: null,
        totalRequests: { $sum: 1 },
        pendingRequests: {
          $sum: {
            $cond: [{ $eq: ["$status", "REQUESTED"] }, 1, 0],
          },
        },
        scheduledRequests: {
          $sum: {
            $cond: [{ $eq: ["$status", "SCHEDULED"] }, 1, 0],
          },
        },
        completedRequests: {
          $sum: {
            $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0],
          },
        },
      },
    },
  ]);

  const [wasteStats] = await CollectionRequest.aggregate([
    {
      $match: {
        customerId,
        status: {
          $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
        },
      },
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: null,
        totalWasteCollected: { $sum: "$items.actualWeightKg" },
      },
    },
  ]);

  const [paymentStats] = await Payment.aggregate([
    {
      $match: {
        customerId,
        status: "PAID",
      },
    },
    {
      $group: {
        _id: null,
        totalAmountPaid: { $sum: "$amount" },
      },
    },
  ]);

  return {
    totalRequests: requestStats?.totalRequests ?? 0,
    pendingRequests: requestStats?.pendingRequests ?? 0,
    scheduledRequests: requestStats?.scheduledRequests ?? 0,
    completedRequests: requestStats?.completedRequests ?? 0,
    totalWasteCollected: wasteStats?.totalWasteCollected ?? 0,
    totalAmountPaid: paymentStats?.totalAmountPaid ?? 0,
  };
};

// ==========================================
// RECENT REQUESTS
// ==========================================

export const getCustomerRecentRequests = async (authUserId: string) => {
  const customerId = await getCustomerId(authUserId);

  return CollectionRequest.find({ customerId })
    .sort({ createdAt: -1 })
    .limit(5)
    .select(
      "requestNumber items status paymentStatus estimatedFee finalFee createdAt preferredDate",
    )
    .lean();
};

// ==========================================
// MONTHLY WASTE COLLECTION
// ==========================================

export const getCustomerMonthlyWaste = async (authUserId: string) => {
  const customerId = await getCustomerId(authUserId);

  return CollectionRequest.aggregate([
    {
      $match: {
        customerId,
        status: {
          $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
        },
      },
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        totalWaste: { $sum: "$items.actualWeightKg" },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
    {
      $project: {
        _id: 0,
        year: "$_id.year",
        month: "$_id.month",
        totalWaste: 1,
      },
    },
  ]);
};

// ==========================================
// CATEGORY STATISTICS
// ==========================================

export const getCustomerCategoryStats = async (authUserId: string) => {
  const customerId = await getCustomerId(authUserId);

  return CollectionRequest.aggregate([
    {
      $match: {
        customerId,
        status: {
          $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"],
        },
      },
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.categoryNameSnapshot",
        totalWeight: { $sum: "$items.actualWeightKg" },
      },
    },
    {
      $project: {
        _id: 0,
        category: "$_id",
        totalWeight: 1,
      },
    },
    { $sort: { totalWeight: -1 } },
  ]);
};
