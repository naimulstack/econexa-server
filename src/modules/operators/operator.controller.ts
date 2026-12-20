import { Types } from "mongoose";
import type { Request, Response } from "express";
import { auth } from "../../config/auth.js";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import { CollectionRequest } from "../requests/collectionRequest.model.js";
import { RecyclingRecord } from "../recycling/recyclingRecord.model.js";
import { UserProfile } from "../users/userProfile.model.js";
import { Area } from "../areas/area.model.js";
import {
  getOperatorPendingWorkload,
  getPendingWorkloadMap,
} from "../requests/requestAssignment.service.js";

const ensureActiveAreaExists = async (areaId: string) => {
  if (!Types.ObjectId.isValid(areaId)) {
    throw new AppError(400, "Invalid area ID");
  }

  const area = await Area.findOne({ _id: areaId, isActive: true });
  if (!area) {
    throw new AppError(404, "Active area not found");
  }

  return area;
};

export const createOperator = catchAsync(
  async (req: Request, res: Response) => {
    const { name, email, phone, password, assignedAreaId } = req.body as {
      name: string;
      email: string;
      phone: string;
      password: string;
      assignedAreaId?: string;
    };

    if (assignedAreaId) {
      await ensureActiveAreaExists(assignedAreaId);
    }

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
        ...(assignedAreaId
          ? { assignedAreaId: new Types.ObjectId(assignedAreaId) }
          : {}),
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

export const getAllOperators = catchAsync(
  async (req: Request, res: Response) => {
    const { search, isActive, areaId, page, limit } = req.query as {
      search?: string;
      isActive?: string;
      areaId?: string;
      page?: string;
      limit?: string;
    };

    const filter: Record<string, unknown> = { role: "OPERATOR" };

    if (search?.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    if (isActive === "true") filter.isActive = true;
    if (isActive === "false") filter.isActive = false;

    if (areaId) {
      if (!Types.ObjectId.isValid(areaId)) {
        throw new AppError(400, "Invalid area ID");
      }
      filter.assignedAreaId = new Types.ObjectId(areaId);
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (currentPage - 1) * pageLimit;

    const [operators, filteredTotal, totalOperators, totalActiveOperators] =
      await Promise.all([
        UserProfile.find(filter)
          .select("-__v")
          .populate("assignedAreaId", "name city")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(pageLimit)
          .lean(),
        UserProfile.countDocuments(filter),
        UserProfile.countDocuments({ role: "OPERATOR" }),
        UserProfile.countDocuments({ role: "OPERATOR", isActive: true }),
      ]);

    const workloadMap = await getPendingWorkloadMap(
      operators.map((op) => op._id as Types.ObjectId),
    );

    const items = operators.map((op) => {
      const pendingWorkload = workloadMap.get(op._id.toString()) ?? 0;
      return {
        ...op,
        pendingWorkload,
        assignedRequestCount: pendingWorkload,
      };
    });

    res.status(200).json({
      success: true,
      message: "Operators retrieved successfully",
      data: {
        items,
        stats: {
          totalOperators,
          totalActiveOperators,
          totalInactiveOperators: Math.max(
            0,
            totalOperators - totalActiveOperators,
          ),
        },
      },
      meta: {
        page: currentPage,
        limit: pageLimit,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / pageLimit) || 1,
      },
    });
  },
);

export const updateOperator = catchAsync(
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, "Invalid operator ID");
    }

    const operator = await UserProfile.findOne({ _id: id, role: "OPERATOR" });
    if (!operator) {
      throw new AppError(404, "Operator not found");
    }

    const { name, phone, isActive, assignedAreaId } = req.body as {
      name?: string;
      phone?: string;
      isActive?: boolean;
      assignedAreaId?: string | null;
    };

    if (assignedAreaId !== undefined && assignedAreaId !== null) {
      await ensureActiveAreaExists(assignedAreaId);
    }

    if (name !== undefined) operator.name = name;
    if (phone !== undefined) operator.phone = phone;
    if (isActive !== undefined) operator.isActive = isActive;
    if (assignedAreaId === null) {
      operator.assignedAreaId = null;
    } else if (assignedAreaId !== undefined) {
      operator.set("assignedAreaId", new Types.ObjectId(assignedAreaId));
    }

    await operator.save();

    const updated = await UserProfile.findById(operator._id)
      .select("-__v")
      .populate("assignedAreaId", "name city")
      .lean();

    const pendingWorkload = await getOperatorPendingWorkload(id);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operator updated successfully",
      data: {
        ...(updated ?? operator.toObject()),
        pendingWorkload,
        assignedRequestCount: pendingWorkload,
      },
    });
  },
);

export const deleteOrDeactivateOperator = catchAsync(
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, "Invalid operator ID");
    }

    const operator = await UserProfile.findOne({ _id: id, role: "OPERATOR" });
    if (!operator) {
      throw new AppError(404, "Operator not found");
    }

    const [usedInRequests, usedInRecycling] = await Promise.all([
      CollectionRequest.exists({ operatorId: id }),
      RecyclingRecord.exists({ operatorId: id }),
    ]);

    if (usedInRequests || usedInRecycling) {
      operator.isActive = false;
      await operator.save();
      sendResponse(res, {
        statusCode: 200,
        success: true,
        message:
          "Operator has existing collection records and has been deactivated",
        data: operator,
      });
      return;
    }

    await operator.deleteOne();
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Operator removed successfully",
      data: operator,
    });
  },
);
