import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as categoryService from "./category.service.js";

export const getActiveCategories = catchAsync(
  async (_req: Request, res: Response) => {
    const categories = await categoryService.getActiveCategories();

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active categories retrieved successfully",
      data: categories,
    });
  },
);

export const getAllCategories = catchAsync(
  async (req: Request, res: Response) => {
    const result = await categoryService.getAllCategories(
      req.query as categoryService.ListCategoriesQuery,
    );

    res.status(200).json({
      success: true,
      message: "Categories retrieved successfully",
      data: result.items,
      meta: result.meta,
    });
  },
);

export const getCategoryById = catchAsync(
  async (req: Request, res: Response) => {
    const category = await categoryService.getCategoryById(
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Category retrieved successfully",
      data: category,
    });
  },
);

export const createCategory = catchAsync(
  async (req: Request, res: Response) => {
    const category = await categoryService.createCategory(
      req.body as categoryService.CreateCategoryInput,
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Category created successfully",
      data: category,
    });
  },
);

export const updateCategory = catchAsync(
  async (req: Request, res: Response) => {
    const category = await categoryService.updateCategory(
      String(req.params.id),
      req.body as categoryService.UpdateCategoryInput,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  },
);

export const deleteCategory = catchAsync(
  async (req: Request, res: Response) => {
    const result = await categoryService.deleteOrDeactivateCategory(
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message:
        result.mode === "deactivated"
          ? "Category is used in existing records and has been deactivated"
          : "Category deleted successfully",
      data: result.category,
    });
  },
);
