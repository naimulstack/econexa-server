export const USER_ROLES = ["CUSTOMER", "OPERATOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const REQUEST_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "PICKUP_ASSIGNED",
  "REJECTED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PROCESSING_STATUSES = ["PENDING", "PROCESSED"] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "NEW_REQUEST",
  "REQUEST_SUBMITTED",
  "REQUEST_APPROVED",
  "REQUEST_REJECTED",
  "REQUEST_CANCELLED",
  "PICKUP_ASSIGNED",
  "PICKUP_SCHEDULED",
  "WASTE_COLLECTED",
  "PAYMENT_COMPLETED",
  "RECYCLING_COMPLETED",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
