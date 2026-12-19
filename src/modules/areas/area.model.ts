import { Schema, model, type Document } from "mongoose";

export interface IArea extends Document {
  name: string;
  city: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const areaSchema = new Schema<IArea>(
  {
    name: {
      type: String,
      required: [true, "Area name is required"],
      unique: true,
      trim: true,
      minlength: [2, "Area name must be at least 2 characters"],
      maxlength: [100, "Area name cannot exceed 100 characters"],
    },
    city: {
      type: String,
      required: [true, "City or district is required"],
      trim: true,
      maxlength: [100, "City cannot exceed 100 characters"],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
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

areaSchema.index({ isActive: 1, city: 1 });

export const Area = model<IArea>("Area", areaSchema);
