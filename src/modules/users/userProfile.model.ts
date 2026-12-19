
import { Schema, model, type Document } from "mongoose";
import { USER_ROLES, type UserRole } from "../../types/enums.js";

export interface IUserProfile extends Document {
  authUserId: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;

  dateOfBirth?: Date;
  gender?: "MALE" | "FEMALE" | "OTHER";

  division?: string;
  district?: string;
  city?: string;
  streetAddress?: string;
  postalCode?: string;

  about?: string;
  avatarUrl?: string;

  assignedAreaId?: Schema.Types.ObjectId | null;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

const userProfileSchema = new Schema<IUserProfile>(
  {
    authUserId: {
      type: String,
      required: [true, "Auth user ID is required"],
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email address"],
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 20,
    },

    role: {
      type: String,
      enum: USER_ROLES,
      default: "CUSTOMER",
      required: true,
    },

    dateOfBirth: {
      type: Date,
    },

    gender: {
      type: String,
      enum: ["MALE", "FEMALE", "OTHER"],
    },

    division: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    district: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    city: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    streetAddress: {
      type: String,
      trim: true,
      maxlength: 300,
    },

    postalCode: {
      type: String,
      trim: true,
      maxlength: 20,
    },

    about: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    avatarUrl: {
      type: String,
      trim: true,
    },

    assignedAreaId: {
      type: Schema.Types.ObjectId,
      ref: "Area",
      default: null,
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

userProfileSchema.index({ role: 1, isActive: 1 });

export const UserProfile = model<IUserProfile>(
  "UserProfile",
  userProfileSchema,
);
