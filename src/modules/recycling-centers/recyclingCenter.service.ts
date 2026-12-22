
import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { RecyclingCenter } from "./recyclingCenter.model.js";
import { Area } from "../areas/area.model.js";
import { Category } from "../categories/category.model.js";

import {
  validateCreateRecyclingCenter,
  validateUpdateRecyclingCenter,
  type CreateRecyclingCenterInput,
  type UpdateRecyclingCenterInput,
} from "./recyclingCenter.validation.js";

const populateOptions = [
  {
    path: "areaId",
    select: "name",
  },
  {
    path: "acceptedCategoryIds",
    select: "name",
  },
];

const checkReferences = async (
  areaId?: string,
  categoryIds?: string[],
) => {
  if (areaId) {
    const area = await Area.findById(areaId);

    if (!area) {
      throw new AppError(404, "Area not found");
    }

    if (!area.isActive) {
      throw new AppError(400, "Selected area is inactive");
    }
  }

  if (categoryIds && categoryIds.length > 0) {
    const categories = await Category.find({
      _id: { $in: categoryIds },
    });

    if (categories.length !== new Set(categoryIds).size) {
      throw new AppError(404, "One or more categories were not found");
    }

    if (categories.some((category) => !category.isActive)) {
      throw new AppError(400, "One or more selected categories are inactive");
    }
  }
};

// CREATE
const createRecyclingCenter = async (
  payload: CreateRecyclingCenterInput,
) => {
  validateCreateRecyclingCenter(payload);

  await checkReferences(
    payload.areaId,
    payload.acceptedCategoryIds,
  );

  const existingCenter = await RecyclingCenter.findOne({
    name: payload.name.trim(),
  });

  if (existingCenter) {
    throw new AppError(409, "A recycling center with this name already exists");
  }

  const center = await RecyclingCenter.create({
    ...payload,
    name: payload.name.trim(),
    address: payload.address.trim(),
    acceptedCategoryIds: payload.acceptedCategoryIds ?? [],
  });

  return RecyclingCenter.findById(center._id).populate(populateOptions);
};

// GET ALL
interface GetAllCentersQuery {
  search?: string;
  areaId?: string;
  categoryId?: string;
  isActive?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

const getAllRecyclingCenters = async (
  query: GetAllCentersQuery,
) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.search?.trim()) {
    filter.$or = [
      { name: { $regex: query.search.trim(), $options: "i" } },
      { address: { $regex: query.search.trim(), $options: "i" } },
    ];
  }

  if (query.areaId) {
    if (!Types.ObjectId.isValid(query.areaId)) {
      throw new AppError(400, "Invalid area ID");
    }

    filter.areaId = new Types.ObjectId(query.areaId);
  }

  if (query.categoryId) {
    if (!Types.ObjectId.isValid(query.categoryId)) {
      throw new AppError(400, "Invalid category ID");
    }

    filter.acceptedCategoryIds = new Types.ObjectId(query.categoryId);
  }

  if (query.isActive === "true") {
    filter.isActive = true;
  } else if (query.isActive === "false") {
    filter.isActive = false;
  }

  let sort: Record<string, 1 | -1> = { createdAt: -1 };

  if (query.sort === "oldest") {
    sort = { createdAt: 1 };
  } else if (query.sort === "name_asc") {
    sort = { name: 1 };
  }

  const [items, total] = await Promise.all([
    RecyclingCenter.find(filter)
      .populate(populateOptions)
      .sort(sort)
      .skip(skip)
      .limit(limit),

    RecyclingCenter.countDocuments(filter),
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

// GET SINGLE
const getSingleRecyclingCenter = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid recycling center ID");
  }

  const center = await RecyclingCenter.findById(id).populate(
    populateOptions,
  );

  if (!center) {
    throw new AppError(404, "Recycling center not found");
  }

  return center;
};

// GET ACTIVE
const getActiveRecyclingCenters = async () => {
  return RecyclingCenter.find({ isActive: true })
    .populate(populateOptions)
    .sort({ name: 1 });
};

// UPDATE
const updateRecyclingCenter = async (
  id: string,
  payload: UpdateRecyclingCenterInput,
) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid recycling center ID");
  }

  validateUpdateRecyclingCenter(payload);

  const existingCenter = await RecyclingCenter.findById(id);

  if (!existingCenter) {
    throw new AppError(404, "Recycling center not found");
  }

  if (payload.areaId) {
    await checkReferences(payload.areaId);
  }

  if (payload.acceptedCategoryIds) {
    await checkReferences(
      undefined,
      payload.acceptedCategoryIds,
    );
  }

  if (payload.name) {
    const duplicate = await RecyclingCenter.findOne({
      name: payload.name.trim(),
      _id: { $ne: id },
    });

    if (duplicate) {
      throw new AppError(409, "Another center already uses this name");
    }
  }

  const updateData = {
    ...payload,
    ...(payload.name !== undefined && {
      name: payload.name.trim(),
    }),
    ...(payload.address !== undefined && {
      address: payload.address.trim(),
    }),
  };

  return RecyclingCenter.findByIdAndUpdate(
    id,
    updateData,
    {
      new: true,
      runValidators: true,
    },
  ).populate(populateOptions);
};

// DELETE
const deleteRecyclingCenter = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid recycling center ID");
  }

  const center = await RecyclingCenter.findByIdAndDelete(id);

  if (!center) {
    throw new AppError(404, "Recycling center not found");
  }

  return center;
};

export const RecyclingCenterServices = {
  createRecyclingCenter,
  getAllRecyclingCenters,
  getSingleRecyclingCenter,
  getActiveRecyclingCenters,
  updateRecyclingCenter,
  deleteRecyclingCenter,
};
