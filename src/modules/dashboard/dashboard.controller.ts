import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import AppError from "../../errors/AppError.js";

import {
  getCustomerSummary,
  getCustomerRecentRequests,
  getCustomerMonthlyWaste,
  getCustomerCategoryStats,
  getAdminDashboardAnalytics,
} from "./dashboard.service.js";

const getAuthUserId = (req: Request): string => {
  if (!req.user?.authUserId) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user.authUserId;
};

export const customerDashboardSummary = catchAsync(
  async (req: Request, res: Response) => {
    const data = await getCustomerSummary(getAuthUserId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Dashboard summary retrieved successfully",
      data,
    });
  },
);

export const customerRecentRequests = catchAsync(
  async (req: Request, res: Response) => {
    const data = await getCustomerRecentRequests(getAuthUserId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recent requests retrieved successfully",
      data,
    });
  },
);

export const customerMonthlyWaste = catchAsync(
  async (req: Request, res: Response) => {
    const data = await getCustomerMonthlyWaste(getAuthUserId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Monthly waste retrieved successfully",
      data,
    });
  },
);

export const customerCategoryStats = catchAsync(
  async (req: Request, res: Response) => {
    const data = await getCustomerCategoryStats(getAuthUserId(req));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Category statistics retrieved successfully",
      data,
    });
  },
);

export const adminDashboardAnalytics = catchAsync(
  async (_req: Request, res: Response) => {
    const data = await getAdminDashboardAnalytics();

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Admin dashboard analytics retrieved successfully",
      data,
    });
  },
);
