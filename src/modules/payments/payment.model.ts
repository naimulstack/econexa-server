import { Schema, model, Types, type Document } from "mongoose";
import { PAYMENT_STATUSES, type PaymentStatus } from "../../types/enums.js";

export interface IPayment extends Document {
  requestId: Types.ObjectId;
  customerId: Types.ObjectId;
  tranId: string;
  valId?: string;
  amount: number;
  currency: string;
  paymentMethod?: string;
  status: PaymentStatus;
  gatewayPageUrl?: string;
  gatewaySessionKey?: string;
  gatewayName?: string;
  gatewayResponse?: Record<string, unknown>;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "CollectionRequest",
      required: [true, "Collection request ID is required"],
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      required: [true, "Customer ID is required"],
    },
    tranId: {
      type: String,
      required: [true, "Transaction ID is required"],
      unique: true,
      trim: true,
    },
    valId: {
      type: String,
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, "Payment amount is required"],
      min: [0, "Payment amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "BDT",
      uppercase: true,
      trim: true,
    },
    paymentMethod: {
      type: String,
      trim: true,
    },
    gatewayPageUrl: {
      type: String,
      trim: true,
    },
    gatewaySessionKey: {
      type: String,
      trim: true,
    },
    gatewayName: {
      type: String,
      trim: true,
      default: "SSLCOMMERZ",
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "PENDING",
      required: true,
    },
    gatewayResponse: {
      type: Schema.Types.Mixed,
    },
    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

paymentSchema.index({ customerId: 1, createdAt: -1 });
paymentSchema.index(
  { requestId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PAID" },
  },
);

export const Payment = model<IPayment>("Payment", paymentSchema);
