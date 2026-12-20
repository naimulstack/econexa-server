import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import type { NotificationType } from "../../types/enums.js";
import { Notification } from "./notification.model.js";
import { UserProfile } from "../users/userProfile.model.js";

type Id = Types.ObjectId | string;

interface CreateNotificationInput {
  recipientId: Id;
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId?: Id | null;
}

const toObjectId = (id: Id): Types.ObjectId =>
  id instanceof Types.ObjectId ? id : new Types.ObjectId(id);

const createSafe = async (
  input: CreateNotificationInput,
): Promise<boolean> => {
  try {
    await Notification.create({
      recipientId: toObjectId(input.recipientId),
      type: input.type,
      title: input.title,
      message: input.message,
      relatedRequestId: input.relatedRequestId
        ? toObjectId(input.relatedRequestId)
        : null,
    });
    return true;
  } catch (error) {
    console.error("Failed to create notification:", error);
    return false;
  }
};

const createManySafe = async (
  inputs: CreateNotificationInput[],
): Promise<number> => {
  if (inputs.length === 0) return 0;

  try {
    const docs = inputs.map((input) => ({
      recipientId: toObjectId(input.recipientId),
      type: input.type,
      title: input.title,
      message: input.message,
      relatedRequestId: input.relatedRequestId
        ? toObjectId(input.relatedRequestId)
        : null,
    }));
    const created = await Notification.insertMany(docs);
    return created.length;
  } catch (error) {
    console.error("Failed to create notifications:", error);
    return 0;
  }
};

export const notifyAdmins = async (input: {
  type: NotificationType;
  title: string;
  message: string;
  relatedRequestId?: Id | null;
}): Promise<number> => {
  try {
    const admins = await UserProfile.find({
      role: "ADMIN",
      isActive: true,
    })
      .select("_id")
      .lean();

    if (admins.length === 0) return 0;

    return createManySafe(
      admins.map((admin) => ({
        recipientId: admin._id as Types.ObjectId,
        type: input.type,
        title: input.title,
        message: input.message,
        relatedRequestId: input.relatedRequestId,
      })),
    );
  } catch (error) {
    console.error("Failed to notify admins:", error);
    return 0;
  }
};

const resolveCustomerName = async (
  customerId: Id,
  fallback?: string,
): Promise<string> => {
  if (fallback) return fallback;

  try {
    const customer = await UserProfile.findById(customerId)
      .select("name")
      .lean();
    return customer?.name ?? "Customer";
  } catch {
    return "Customer";
  }
};

// ==========================================
// WORKFLOW NOTIFICATIONS
// ==========================================

export const notifyCustomerRequestSubmitted = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  estimatedFee: number,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "REQUEST_SUBMITTED",
    title: "Pickup Request Submitted",
    message: `Your pickup request ${requestNumber} was submitted successfully. Estimated fee: ৳${estimatedFee.toFixed(2)}. We will notify you at every step.`,
    relatedRequestId: requestId,
  });
};

export const notifyAdminsNewRequest = async (input: {
  requestId: Id;
  requestNumber: string;
  customerName: string;
  areaName: string;
  assignedOperatorName?: string;
}): Promise<number> => {
  const assignedMessage = input.assignedOperatorName
    ? `Customer ${input.customerName} created request ${input.requestNumber} in ${input.areaName}. Automatically assigned to operator ${input.assignedOperatorName}.`
    : `Customer ${input.customerName} created request ${input.requestNumber} in ${input.areaName}. No eligible operator found - manual assignment required.`;

  return notifyAdmins({
    type: "NEW_REQUEST",
    title: input.assignedOperatorName
      ? "New Pickup Request Received"
      : "New Pickup Request - Manual Assignment Needed",
    message: assignedMessage,
    relatedRequestId: input.requestId,
  });
};

export const notifyOperatorAssigned = async (
  operatorId: Id,
  requestId: Id,
  requestNumber: string,
  options?: { reassigned?: boolean; note?: string },
): Promise<void> => {
  const reassigned = options?.reassigned ?? false;

  await createSafe({
    recipientId: operatorId,
    type: "PICKUP_ASSIGNED",
    title: reassigned
      ? "Pickup Request Reassigned"
      : "New Pickup Request Assigned",
    message:
      options?.note ??
      `Pickup request ${requestNumber} has been ${
        reassigned ? "reassigned" : "assigned"
      } to you. Please review it and confirm the pickup schedule.`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerOperatorAssigned = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  operatorName: string,
  options?: { reassigned?: boolean },
): Promise<void> => {
  const reassigned = options?.reassigned ?? false;

  await createSafe({
    recipientId: customerId,
    type: "PICKUP_ASSIGNED",
    title: reassigned
      ? "Pickup Operator Reassigned"
      : "Operator Assigned to Your Pickup",
    message: reassigned
      ? `Your pickup request ${requestNumber} has been reassigned to operator ${operatorName}.`
      : `Operator ${operatorName} has been assigned to your pickup request ${requestNumber}.`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerRequestApproved = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "REQUEST_APPROVED",
    title: "Request Approved",
    message: `Your pickup request ${requestNumber} has been approved by Admin.`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerRequestRejected = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  rejectionReason: string,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "REQUEST_REJECTED",
    title: "Request Rejected",
    message: `Your pickup request ${requestNumber} was rejected: ${rejectionReason}`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerRequestCancelled = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  cancellationReason: string,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "REQUEST_CANCELLED",
    title: "Pickup Request Cancelled",
    message: `Your pickup request ${requestNumber} has been cancelled. Reason: ${cancellationReason}`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerPickupScheduled = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  confirmedPickupDate: Date,
  confirmedTimeSlot: string,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "PICKUP_SCHEDULED",
    title: "Pickup Scheduled",
    message: `Your pickup ${requestNumber} is scheduled for ${confirmedPickupDate.toDateString()} (${confirmedTimeSlot}).`,
    relatedRequestId: requestId,
  });
};

export const notifyCustomerWasteCollected = async (
  customerId: Id,
  requestId: Id,
  requestNumber: string,
  finalFee: number,
): Promise<void> => {
  await createSafe({
    recipientId: customerId,
    type: "WASTE_COLLECTED",
    title: "Waste Collected - Payment Due",
    message: `Waste for ${requestNumber} has been collected. Final fee: ৳${finalFee.toFixed(2)}. Please complete the payment.`,
    relatedRequestId: requestId,
  });
};

export const notifyPaymentCompleted = async (input: {
  requestId: Id;
  requestNumber: string;
  customerId: Id;
  customerName?: string;
  amount: number;
}): Promise<void> => {
  const customerName = await resolveCustomerName(
    input.customerId,
    input.customerName,
  );

  await Promise.all([
    createSafe({
      recipientId: input.customerId,
      type: "PAYMENT_COMPLETED",
      title: "Payment Successful",
      message: `Your payment of ৳${input.amount.toFixed(2)} for request ${input.requestNumber} has been confirmed.`,
      relatedRequestId: input.requestId,
    }),
    notifyAdmins({
      type: "PAYMENT_COMPLETED",
      title: "Payment Received",
      message: `Payment of ৳${input.amount.toFixed(2)} for request ${input.requestNumber} was confirmed for customer ${customerName}.`,
      relatedRequestId: input.requestId,
    }),
  ]);
};

export const notifyRecyclingCompleted = async (input: {
  requestId: Id;
  requestNumber: string;
  customerId: Id;
  customerName?: string;
}): Promise<void> => {
  const customerName = await resolveCustomerName(
    input.customerId,
    input.customerName,
  );

  await Promise.all([
    createSafe({
      recipientId: input.customerId,
      type: "RECYCLING_COMPLETED",
      title: "Recycling Completed",
      message: `Your request ${input.requestNumber} has been completely processed and recycled. Thank you for choosing EcoNexa.`,
      relatedRequestId: input.requestId,
    }),
    notifyAdmins({
      type: "RECYCLING_COMPLETED",
      title: "Request Completed",
      message: `Request ${input.requestNumber} for customer ${customerName} has been marked COMPLETED.`,
      relatedRequestId: input.requestId,
    }),
  ]);
};

// ==========================================
// IN-APP NOTIFICATION FEED
// ==========================================

export interface NotificationListQuery {
  page?: number;
  limit?: number;
  filter?: "all" | "unread";
}

export const getUserNotifications = async (
  recipientProfileId: string,
  query: NotificationListQuery = {},
) => {
  const recipientId = toObjectId(recipientProfileId);
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = { recipientId };

  if (query.filter === "unread") {
    filter.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate("relatedRequestId", "requestNumber status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId, isRead: false }),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      unreadCount,
    },
  };
};

export const getUnreadNotificationCount = async (
  recipientProfileId: string,
): Promise<{ unreadCount: number }> => {
  const unreadCount = await Notification.countDocuments({
    recipientId: toObjectId(recipientProfileId),
    isRead: false,
  });

  return { unreadCount };
};

export const markNotificationAsRead = async (
  recipientProfileId: string,
  notificationId: string,
) => {
  if (!Types.ObjectId.isValid(notificationId)) {
    throw new AppError(400, "Invalid notification ID");
  }

  const updated = await Notification.findOneAndUpdate(
    {
      _id: new Types.ObjectId(notificationId),
      recipientId: toObjectId(recipientProfileId),
    },
    { $set: { isRead: true } },
    { new: true },
  )
    .populate("relatedRequestId", "requestNumber status")
    .lean();

  if (!updated) {
    throw new AppError(404, "Notification not found");
  }

  return updated;
};

export const markAllNotificationsAsRead = async (
  recipientProfileId: string,
): Promise<{ modifiedCount: number }> => {
  const result = await Notification.updateMany(
    {
      recipientId: toObjectId(recipientProfileId),
      isRead: false,
    },
    { $set: { isRead: true } },
  );

  return { modifiedCount: result.modifiedCount };
};
