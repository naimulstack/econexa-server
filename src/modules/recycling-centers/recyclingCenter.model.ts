
import { Schema, model, Types, type Document } from "mongoose";

export interface IRecyclingCenter extends Document {
  name: string;
  address: string;
  areaId: Types.ObjectId;
  contactPhone?: string;
  acceptedCategoryIds: Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const recyclingCenterSchema = new Schema<IRecyclingCenter>(
  {
    name: {
      type: String,
      required: [true, "Recycling center name is required"],
      unique: true,
      trim: true,
      minlength: [2, "Center name must be at least 2 characters"],
      maxlength: [120, "Center name cannot exceed 120 characters"],
    },

    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
      maxlength: [300, "Address cannot exceed 300 characters"],
    },

    areaId: {
      type: Schema.Types.ObjectId,
      ref: "Area",
      required: [true, "Area is required"],
    },

    contactPhone: {
      type: String,
      trim: true,
    },

    acceptedCategoryIds: {
      type: [
        {
          type: Schema.Types.ObjectId,
          ref: "Category",
        },
      ],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

recyclingCenterSchema.index({ areaId: 1, isActive: 1 });

export const RecyclingCenter = model<IRecyclingCenter>(
  "RecyclingCenter",
  recyclingCenterSchema,
);
