import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import type { UserRole } from "../../types/enums.js";
import { UserProfile } from "./userProfile.model.js";

export const getMyProfileFromDB = async (profileId: string) => {
  const profile = await UserProfile.findById(profileId).select("-__v");

  if (!profile) {
    throw new AppError(404, "User profile not found");
  }

  return profile;
};

export const updateMyProfileIntoDB = async (
  profileId: string,
  payload: Record<string, unknown>,
) => {
  const updateData: Record<string, unknown> = { ...payload };
  const unsetData: Record<string, 1> = {};

  for (const field of ["dateOfBirth", "gender", "avatarUrl"] as const) {
    if (updateData[field] === "") {
      delete updateData[field];
      unsetData[field] = 1;
    }
  }

  const updateQuery: Record<string, unknown> = {};

  if (Object.keys(updateData).length > 0) {
    updateQuery.$set = updateData;
  }

  if (Object.keys(unsetData).length > 0) {
    updateQuery.$unset = unsetData;
  }

  const updatedProfile = await UserProfile.findByIdAndUpdate(
    profileId,
    updateQuery,
    {
      new: true,
      runValidators: true,
    },
  ).select("-__v");

  if (!updatedProfile) {
    throw new AppError(404, "User profile not found");
  }

  return updatedProfile;
};

export interface ListUsersQuery {
  search?: string;
  role?: string;
  page?: string;
  limit?: string;
}

export const getAllUsersFromDB = async (query: ListUsersQuery) => {
  const filter: Record<string, unknown> = {};

  if (query.search?.trim()) {
    const regex = new RegExp(query.search.trim(), "i");
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  if (
    query.role === "CUSTOMER" ||
    query.role === "OPERATOR" ||
    query.role === "ADMIN"
  ) {
    filter.role = query.role;
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    UserProfile.find(filter)
      .select("name email phone role isActive avatarUrl assignedAreaId createdAt")
      .populate("assignedAreaId", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    UserProfile.countDocuments(filter),
  ]);

  return {
    items: users,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const updateUserRoleIntoDB = async (
  targetProfileId: string,
  newRole: UserRole,
  currentAdminProfileId: string,
) => {
  if (!Types.ObjectId.isValid(targetProfileId)) {
    throw new AppError(400, "Invalid user ID");
  }

  if (targetProfileId === currentAdminProfileId) {
    throw new AppError(400, "You cannot change your own role");
  }

  const user = await UserProfile.findById(targetProfileId);
  if (!user) {
    throw new AppError(404, "User profile not found");
  }

  if (user.role === newRole) {
    return user;
  }

  user.role = newRole;
  await user.save();

  return user;
};
