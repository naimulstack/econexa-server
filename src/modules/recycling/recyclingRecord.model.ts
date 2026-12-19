import { Schema, model, Types, type Document } from "mongoose";
import { PROCESSING_STATUSES, type ProcessingStatus } from "../../types/enums.js";

export interface IRecyclingRecord extends Document {
  requestId: Types.ObjectId;
  operatorId: Types.ObjectId;
  categoryId: Types.ObjectId;
  categoryNameSnapshot: string;
  centerId?: Types.ObjectId | null;
  actualWeightKg: number;
  recyclableWeightKg: number;
  nonRecyclableWeightKg: number;
  notes?: string;
  processingStatus: ProcessingStatus;
  processedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recyclingRecordSchema = new Schema<IRecyclingRecord>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: "CollectionRequest",
      required: [true, "Collection request ID is required"],
    },
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: "UserProfile",
      required: [true, "Operator ID is required"],
    },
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
    centerId: {
      type: Schema.Types.ObjectId,
      ref: "RecyclingCenter",
      default: null,
    },
    actualWeightKg: {
      type: Number,
      required: [true, "Actual weight is required"],
      min: [0, "Actual weight cannot be negative"],
    },
    recyclableWeightKg: {
      type: Number,
      required: [true, "Recyclable weight is required"],
      min: [0, "Recyclable weight cannot be negative"],
    },
    nonRecyclableWeightKg: {
      type: Number,
      required: [true, "Non-recyclable weight is required"],
      min: [0, "Non-recyclable weight cannot be negative"],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, "Processing notes cannot exceed 1000 characters"],
    },
    processingStatus: {
      type: String,
      enum: PROCESSING_STATUSES,
      default: "PROCESSED",
      required: true,
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

recyclingRecordSchema.pre("validate", function () {
  const sum = this.recyclableWeightKg + this.nonRecyclableWeightKg;
  if (Math.abs(sum - this.actualWeightKg) > 0.001) {
    this.invalidate(
      "recyclableWeightKg",
      "Recyclable weight plus non-recyclable weight must equal actual collected weight",
    );
  }
});

recyclingRecordSchema.index({ requestId: 1, categoryId: 1 }, { unique: true });
recyclingRecordSchema.index({ centerId: 1, processedAt: -1 });

export const RecyclingRecord = model<IRecyclingRecord>(
  "RecyclingRecord",
  recyclingRecordSchema,
);
