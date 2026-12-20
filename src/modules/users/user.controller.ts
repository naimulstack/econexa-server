import type { Request, Response } from "express";
import AppError from "../../errors/AppError.js";
import type { UserRole } from "../../types/enums.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";

import {
  getAllUsersFromDB,
  getMyProfileFromDB,
  updateMyProfileIntoDB,
  updateProfilePictureIntoDB,
  updateUserRoleIntoDB,
  type ListUsersQuery,
} from "./user.service.js";

export const getMyProfile = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }

    const profile = await getMyProfileFromDB(String(req.user.profileId));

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

export const uploadProfilePicture = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }

    if (!req.file) {
      throw new AppError(400, "Profile image file is required");
    }

    const updatedProfile = await updateProfilePictureIntoDB(
      String(req.user.profileId),
      {
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        originalname: req.file.originalname,
        size: req.file.size,
      },
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Profile picture updated successfully",
      data: updatedProfile,
    });
  },
);

export const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await getAllUsersFromDB(req.query as ListUsersQuery);

  res.status(200).json({
    success: true,
    message: "Users retrieved successfully",
    data: result.items,
    meta: result.meta,
  });
});

export const updateUserRole = catchAsync(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }

    const { role } = req.body as { role: UserRole };
    const updatedUser = await updateUserRoleIntoDB(
      String(req.params.id),
      role,
      String(req.user.profileId),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: `User role updated to ${role} successfully`,
      data: updatedUser,
    });
  },
);
