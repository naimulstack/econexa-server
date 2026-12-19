import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { Area, type IArea } from "./area.model.js";

export interface CreateAreaInput {
  name: string;
  city: string;
  description?: string;
  isActive?: boolean;
}

export interface UpdateAreaInput {
  name?: string;
  city?: string;
  description?: string;
  isActive?: boolean;
}

export interface ListAreasQuery {
  search?: string;
  city?: string;
  isActive?: string;
  page?: string;
  limit?: string;
}

const assertValidId = (id: string): void => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid area ID");
  }
};

export const getActiveAreas = async (): Promise<IArea[]> => {
  return Area.find({ isActive: true }).sort({ city: 1, name: 1 });
};

export const getAllAreas = async (query: ListAreasQuery) => {
  const filter: Record<string, unknown> = {};

  if (query.search?.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ name: regex }, { city: regex }, { description: regex }];
  }

  if (query.city?.trim()) {
    filter.city = new RegExp(
      `^${query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i",
    );
  }

  if (query.isActive === "true") filter.isActive = true;
  if (query.isActive === "false") filter.isActive = false;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Area.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Area.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getAreaById = async (id: string): Promise<IArea> => {
  assertValidId(id);

  const area = await Area.findById(id);
  if (!area) {
    throw new AppError(404, "Area not found");
  }

  return area;
};

export const createArea = async (payload: CreateAreaInput): Promise<IArea> => {
  const existing = await Area.findOne({
    name: new RegExp(`^${payload.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });

  if (existing) {
    throw new AppError(409, "An area with this name already exists");
  }

  return Area.create(payload);
};

export const updateArea = async (
  id: string,
  payload: UpdateAreaInput,
): Promise<IArea> => {
  assertValidId(id);

  if (payload.name) {
    const escaped = payload.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const conflict = await Area.findOne({
      _id: { $ne: id },
      name: new RegExp(`^${escaped}$`, "i"),
    });

    if (conflict) {
      throw new AppError(409, "Another area with this name already exists");
    }
  }

  const updated = await Area.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError(404, "Area not found");
  }

  return updated;
};

export const deleteOrDeactivateArea = async (id: string) => {
  assertValidId(id);

  const area = await Area.findById(id);
  if (!area) {
    throw new AppError(404, "Area not found");
  }

  const used = await CollectionRequest.exists({ areaId: id });

  if (used) {
    area.isActive = false;
    await area.save();

    return {
      mode: "deactivated" as const,
      area,
    };
  }

  await area.deleteOne();

  return {
    mode: "deleted" as const,
    area,
  };
};
