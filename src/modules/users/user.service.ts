
import AppError from "../../errors/AppError.js";
import { UserProfile } from "./userProfile.model.js";

export const getMyProfileFromDB = async (profileId: string) => {
  const profile = await UserProfile.findById(profileId).select(
    "-__v",
  );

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
