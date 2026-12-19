import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { UserProfile } from "../users/userProfile.model.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { Payment } from "../payments/payment.model.js";
import { RecyclingRecord } from "../recycling/recyclingRecord.model.js";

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

// ==========================================
// ADMIN ANALYTICS (9 CARDS + 5 CHARTS)
// ==========================================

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

export const getAdminDashboardAnalytics = async () => {
  const [
    totalCustomers,
    totalOperators,
    requestStatsArr,
    collectedWasteArr,
    recycledStatsArr,
    revenueArr,
    monthlyRequestsRaw,
    monthlyRevenueRaw,
    categoryDistribution,
    statusDistribution,
    recentRequests,
  ] = await Promise.all([
    UserProfile.countDocuments({ role: "CUSTOMER" }),
    UserProfile.countDocuments({ role: "OPERATOR" }),
    CollectionRequest.aggregate([
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          pendingRequests: {
            $sum: { $cond: [{ $eq: ["$status", "REQUESTED"] }, 1, 0] },
          },
          scheduledPickups: {
            $sum: { $cond: [{ $eq: ["$status", "SCHEDULED"] }, 1, 0] },
          },
          completedRequests: {
            $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] },
          },
        },
      },
    ]),
    CollectionRequest.aggregate([
      {
        $match: {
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
    ]),
    RecyclingRecord.aggregate([
      {
        $group: {
          _id: null,
          recyclable: { $sum: "$recyclableWeightKg" },
          nonRecyclable: { $sum: "$nonRecyclableWeightKg" },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { status: "PAID" } },
      { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
    ]),
    CollectionRequest.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          requests: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $limit: 12 },
    ]),
    Payment.aggregate([
      { $match: { status: "PAID" } },
      {
        $group: {
          _id: {
            year: { $year: { $ifNull: ["$paidAt", "$createdAt"] } },
            month: { $month: { $ifNull: ["$paidAt", "$createdAt"] } },
          },
          revenue: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $limit: 12 },
    ]),
    CollectionRequest.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.categoryNameSnapshot",
          weight: {
            $sum: {
              $cond: [
                { $gt: ["$items.actualWeightKg", 0] },
                "$items.actualWeightKg",
                "$items.estimatedWeightKg",
              ],
            },
          },
        },
      },
      { $project: { _id: 0, name: "$_id", value: { $round: ["$weight", 2] } } },
      { $sort: { value: -1 } },
    ]),
    CollectionRequest.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
      { $sort: { count: -1 } },
    ]),
    CollectionRequest.find()
      .populate("customerId", "name email")
      .populate("areaId", "name")
      .sort({ createdAt: -1 })
      .limit(5)
      .select("requestNumber status paymentStatus estimatedFee finalFee createdAt customerId areaId")
      .lean(),
  ]);

  const requestStats = requestStatsArr[0] ?? {};
  const collectedWaste = collectedWasteArr[0]?.totalWasteCollected ?? 0;
  const recycled = recycledStatsArr[0]?.recyclable ?? 0;
  const nonRecycled = recycledStatsArr[0]?.nonRecyclable ?? 0;
  const totalRevenue = revenueArr[0]?.totalRevenue ?? 0;

  return {
    summary: {
      totalCustomers,
      totalOperators,
      totalRequests: requestStats.totalRequests ?? 0,
      pendingRequests: requestStats.pendingRequests ?? 0,
      scheduledPickups: requestStats.scheduledPickups ?? 0,
      completedRequests: requestStats.completedRequests ?? 0,
      totalWasteCollected: collectedWaste,
      totalRecycledWaste: recycled,
      totalRevenue,
    },
    charts: {
      monthlyRequests: monthlyRequestsRaw.map((m) => ({
        month: `${MONTH_NAMES[(m._id.month - 1) % 12]} ${String(m._id.year).slice(-2)}`,
        requests: m.requests,
      })),
      monthlyRevenue: monthlyRevenueRaw.map((m) => ({
        month: `${MONTH_NAMES[(m._id.month - 1) % 12]} ${String(m._id.year).slice(-2)}`,
        revenue: m.revenue,
      })),
      categoryDistribution,
      recycledVsNonRecycled: [
        { name: "Recyclable", value: recycled },
        { name: "Non-Recyclable", value: nonRecycled },
      ],
      statusDistribution,
    },
    recentRequests,
  };
};
