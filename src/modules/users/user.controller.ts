
import type { Request, Response } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";

import {
  getMyProfileFromDB,
  updateMyProfileIntoDB,
} from "./user.service.js";

export const getMyProfile = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }

    const profile = await getMyProfileFromDB(
      String(req.user.profileId),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Profile retrieved successfully",
      data: profile,
    });
  },
);

export const updateMyProfile = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }

    const updatedProfile = await updateMyProfileIntoDB(
      String(req.user.profileId),
      req.body,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Profile updated successfully",
      data: updatedProfile,
    });
  },
);
