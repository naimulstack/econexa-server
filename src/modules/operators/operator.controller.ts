import type { Request, Response } from "express";
import { auth } from "../../config/auth.js";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { UserProfile } from "../users/userProfile.model.js";

export const createOperator = catchAsync(
  async (req: Request, res: Response) => {
    const { name, email, phone, password } = req.body as {
      name: string;
      email: string;
      phone: string;
      password: string;
    };

    const existing = await UserProfile.findOne({ email: email.toLowerCase() });
    if (existing) {
      throw new AppError(409, "An account with this email already exists");
    }

    const result = await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
        phone,
      },
    });

    if (!result?.user?.id) {
      throw new AppError(500, "Failed to create operator account");
    }

    const operatorProfile = await UserProfile.findOneAndUpdate(
      { authUserId: result.user.id },
      {
        authUserId: result.user.id,
        name: result.user.name,
        email: result.user.email.toLowerCase(),
        phone,
        role: "OPERATOR",
        isActive: true,
      },
      { upsert: true, new: true },
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Operator account created successfully",
      data: operatorProfile,
    });
  },
);
