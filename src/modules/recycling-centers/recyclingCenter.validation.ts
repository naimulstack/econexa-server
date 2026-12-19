
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";

export interface CreateRecyclingCenterInput {
  name: string;
  address: string;
  areaId: string;
  contactPhone?: string;
  acceptedCategoryIds?: string[];
  isActive?: boolean;
}

export type UpdateRecyclingCenterInput =
  Partial<CreateRecyclingCenterInput>;

export const validateCreateRecyclingCenter = (
  data: CreateRecyclingCenterInput,
) => {
  if (!data.name || data.name.trim().length < 2) {
    throw new AppError(400, "Center name must be at least 2 characters");
  }

  if (data.name.trim().length > 120) {
    throw new AppError(400, "Center name cannot exceed 120 characters");
  }

  if (!data.address || !data.address.trim()) {
    throw new AppError(400, "Address is required");
  }

  if (data.address.trim().length > 300) {
    throw new AppError(400, "Address cannot exceed 300 characters");
  }

  if (!data.areaId || !Types.ObjectId.isValid(data.areaId)) {
    throw new AppError(400, "A valid area is required");
  }

  if (
    data.acceptedCategoryIds &&
    !Array.isArray(data.acceptedCategoryIds)
  ) {
    throw new AppError(400, "Accepted categories must be an array");
  }

  if (
    data.acceptedCategoryIds?.some(
      (id) => !Types.ObjectId.isValid(id),
    )
  ) {
    throw new AppError(400, "Invalid category ID");
  }
};

export const validateUpdateRecyclingCenter = (
  data: UpdateRecyclingCenterInput,
) => {
  if (Object.keys(data).length === 0) {
    throw new AppError(400, "At least one field is required to update");
  }

  if (
    data.name !== undefined &&
    (typeof data.name !== "string" ||
      data.name.trim().length < 2 ||
      data.name.trim().length > 120)
  ) {
    throw new AppError(400, "Invalid center name");
  }

  if (
    data.address !== undefined &&
    (typeof data.address !== "string" ||
      !data.address.trim() ||
      data.address.trim().length > 300)
  ) {
    throw new AppError(400, "Invalid address");
  }

  if (
    data.areaId !== undefined &&
    (typeof data.areaId !== "string" ||
      !Types.ObjectId.isValid(data.areaId))
  ) {
    throw new AppError(400, "Invalid area ID");
  }

  if (
    data.acceptedCategoryIds !== undefined &&
    (!Array.isArray(data.acceptedCategoryIds) ||
      data.acceptedCategoryIds.some(
        (id) => typeof id !== "string" || !Types.ObjectId.isValid(id),
      ))
  ) {
    throw new AppError(400, "Invalid category IDs");
  }

  if (
    data.isActive !== undefined &&
    typeof data.isActive !== "boolean"
  ) {
    throw new AppError(400, "isActive must be a boolean");
  }
};
