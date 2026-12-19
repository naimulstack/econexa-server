import { Types } from "mongoose";
import AppError from "../../errors/AppError.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { RecyclingRecord } from "../recycling/recyclingRecord.model.js";
import { Category, type ICategory } from "./category.model.js";

const toSlug = (name: string): string =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export interface CreateCategoryInput {
  name: string;
  description: string;
  acceptedExamples?: string[];
  pricePerKg: number;
  imageUrl: string;
  isActive?: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  acceptedExamples?: string[];
  pricePerKg?: number;
  imageUrl?: string;
  isActive?: boolean;
}

export interface ListCategoriesQuery {
  search?: string;
  isActive?: string;
  sort?: string;
  page?: string;
  limit?: string;
}

const assertValidId = (id: string): void => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid category ID");
  }
};

export const getActiveCategories = async (): Promise<ICategory[]> => {
  return Category.find({ isActive: true }).sort({ name: 1 });
};

export const getAllCategories = async (query: ListCategoriesQuery) => {
  const filter: Record<string, unknown> = {};

  if (query.search?.trim()) {
    const regex = new RegExp(query.search.trim(), "i");
    filter.$or = [{ name: regex }, { description: regex }];
  }

  if (query.isActive === "true") filter.isActive = true;
  if (query.isActive === "false") filter.isActive = false;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const sortOption: Record<string, 1 | -1> =
    query.sort === "price_asc"
      ? { pricePerKg: 1 }
      : query.sort === "price_desc"
        ? { pricePerKg: -1 }
        : query.sort === "oldest"
          ? { createdAt: 1 }
          : { createdAt: -1 };

  const [items, total] = await Promise.all([
    Category.find(filter).sort(sortOption).skip(skip).limit(limit),
    Category.countDocuments(filter),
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

export const getCategoryById = async (id: string): Promise<ICategory> => {
  assertValidId(id);

  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, "Category not found");
  }

  return category;
};

export const createCategory = async (
  payload: CreateCategoryInput,
): Promise<ICategory> => {
  const slug = toSlug(payload.name);

  const existing = await Category.findOne({
    $or: [{ name: new RegExp(`^${payload.name.trim()}$`, "i") }, { slug }],
  });

  if (existing) {
    throw new AppError(409, "A category with this name already exists");
  }

  return Category.create({
    ...payload,
    slug,
  });
};

export const updateCategory = async (
  id: string,
  payload: UpdateCategoryInput,
): Promise<ICategory> => {
  assertValidId(id);

  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, "Category not found");
  }

  const updateData: UpdateCategoryInput & { slug?: string } = { ...payload };

  if (payload.name && payload.name.trim() !== category.name) {
    const slug = toSlug(payload.name);
    const conflict = await Category.findOne({
      _id: { $ne: id },
      $or: [{ name: new RegExp(`^${payload.name.trim()}$`, "i") }, { slug }],
    });
    if (conflict) {
      throw new AppError(409, "Another category with this name already exists");
    }
    updateData.slug = slug;
  }

  const updated = await Category.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
  });

  if (!updated) {
    throw new AppError(404, "Category not found");
  }

  return updated;
};

export const deleteOrDeactivateCategory = async (id: string) => {
  assertValidId(id);

  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, "Category not found");
  }

  const [usedInRequests, usedInRecycling] = await Promise.all([
    CollectionRequest.exists({ "items.categoryId": id }),
    RecyclingRecord.exists({ categoryId: id }),
  ]);

  if (usedInRequests || usedInRecycling) {
    category.isActive = false;
    await category.save();
    return {
      mode: "deactivated" as const,
      category,
    };
  }

  await category.deleteOne();
  return {
    mode: "deleted" as const,
    category,
  };
};
