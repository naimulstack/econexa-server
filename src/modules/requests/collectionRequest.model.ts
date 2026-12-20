import { Schema, model, Types, type Document } from "mongoose";
import {
  PAYMENT_STATUSES,
  PROCESSING_STATUSES,
  REQUEST_STATUSES,
  USER_ROLES,
  type PaymentStatus,
  type ProcessingStatus,
  type RequestStatus,
  type UserRole,
} from "../../types/enums.js";

export interface IRequestItem {
  categoryId: Types.ObjectId;
  categoryNameSnapshot: string;
  unitPriceSnapshot: number;
  estimatedWeightKg: number;
  description?: string;
  wasteImageUrl?: string;
  actualWeightKg: number;
  itemFinalFee: number;
  processingStatus: ProcessingStatus;
}

export interface IStatusLog {
  status: RequestStatus;
  changedBy: Types.ObjectId;
  role: UserRole;
  note?: string;
  timestamp: Date;
}

export interface IAssignmentLog {
  operatorId: Types.ObjectId;
  assignedBy?: Types.ObjectId | null;
  method: "AUTO" | "MANUAL";
  note?: string;
  assignedAt: Date;
}

export interface ICollectionRequest extends Document {
  requestNumber: string;
  customerId: Types.ObjectId;
  operatorId?: Types.ObjectId | null;
  areaId: Types.ObjectId;
  items: IRequestItem[];
  pickupAddress: string;
  preferredDate: Date;
  preferredTimeSlot: string;
  confirmedPickupDate?: Date;
  confirmedTimeSlot?: string;
  instructions?: string;
  collectionNotes?: string;
  collectionProofImages: string[];
  collectedAt?: Date;
  rejectionReason?: string;
  cancellationReason?: string;
  estimatedFee: number;
  finalFee: number;
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  statusHistory: IStatusLog[];
  assignmentHistory: IAssignmentLog[];
  createdAt: Date;
  updatedAt: Date;
}

const requestItemSchema = new Schema<IRequestItem>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category ID is required"],
    },
    categoryNameSnapshot: {
      type: String,
      required: [true, "Category name snapshot is required"],
      trim: true,
    },
    unitPriceSnapshot: {
      type: Number,
      required: [true, "Unit price snapshot is required"],
      min: [0, "Unit price snapshot cannot be negative"],
    },
    estimatedWeightKg: {
      type: Number,
      required: [true, "Estimated weight is required"],
      min: [0.1, "Estimated weight must be at least 0.1 kg"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Item description cannot exceed 500 characters"],
    },
    wasteImageUrl: {
      type: String,
      trim: true,
    },
    actualWeightKg: {
      type: Number,
      default: 0,
      min: [0, "Actual weight cannot be negative"],
    },
    itemFinalFee: {
      type: Number,
      default: 0,
      min: [0, "Item final fee cannot be negative"],
    },
    processingStatus: {
      type: String,
      enum: PROCESSING_STATUSES,
      default: "PENDING",
      required: true,
    },
  },
  { _id: false },
);

const statusLogSchema = new Schema<IStatusLog>(
  {
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      required: true,
    },
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      required: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, "Status note cannot exceed 500 characters"],
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false },
);

const assignmentLogSchema = new Schema<IAssignmentLog>(
  {
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      required: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      default: null,
    },
    method: {
      type: String,
      enum: ["AUTO", "MANUAL"],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, "Assignment note cannot exceed 500 characters"],
    },
    assignedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false },
);

const collectionRequestSchema = new Schema<ICollectionRequest>(
  {
    requestNumber: {
      type: String,
      required: [true, "Request number is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      required: [true, "Customer ID is required"],
    },
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      default: null,
    },
    areaId: {
      type: Schema.Types.ObjectId,
      ref: "Area",
      required: [true, "Area ID is required"],
    },
    items: {
      type: [requestItemSchema],
      required: true,
      validate: {
        validator: (items: IRequestItem[]) =>
          Array.isArray(items) && items.length > 0,
        message: "At least one waste category item is required",
      },
    },
    pickupAddress: {
      type: String,
      required: [true, "Pickup address is required"],
      trim: true,
      maxlength: [300, "Pickup address cannot exceed 300 characters"],
    },
    preferredDate: {
      type: Date,
      required: [true, "Preferred pickup date is required"],
    },
    preferredTimeSlot: {
      type: String,
      required: [true, "Preferred time slot is required"],
      trim: true,
    },
    confirmedPickupDate: {
      type: Date,
    },
    confirmedTimeSlot: {
      type: String,
      trim: true,
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: [500, "Instructions cannot exceed 500 characters"],
    },
    collectionNotes: {
      type: String,
      trim: true,
      maxlength: [1000, "Collection notes cannot exceed 1000 characters"],
    },
    collectionProofImages: {
      type: [String],
      default: [],
    },
    collectedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, "Rejection reason cannot exceed 500 characters"],
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [500, "Cancellation reason cannot exceed 500 characters"],
    },
    estimatedFee: {
      type: Number,
      required: [true, "Estimated fee is required"],
      min: [0, "Estimated fee cannot be negative"],
    },
    finalFee: {
      type: Number,
      default: 0,
      min: [0, "Final fee cannot be negative"],
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "REQUESTED",
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "UNPAID",
      required: true,
    },
    statusHistory: {
      type: [statusLogSchema],
      default: [],
    },
    assignmentHistory: {
      type: [assignmentLogSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

collectionRequestSchema.index({ customerId: 1, createdAt: -1 });
collectionRequestSchema.index({ operatorId: 1, status: 1 });
collectionRequestSchema.index({ areaId: 1, status: 1 });
collectionRequestSchema.index({ status: 1, paymentStatus: 1 });

export const CollectionRequest = model<ICollectionRequest>(
  "CollectionRequest",
  collectionRequestSchema,
);
