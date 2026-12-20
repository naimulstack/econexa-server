
import type { Request, Response, NextFunction } from "express";
import AppError from "../../errors/AppError.js";
import { AdminRequestService } from "./adminRequest.service.js";

import {
  assignOperatorSchema,
  rejectRequestSchema,
  requestParamsSchema,
  requestQuerySchema,
  verifyPaymentSchema,
} from "./adminRequest.validation.js";

// ==========================================
// GET ADMIN PROFILE ID
// ==========================================

const getAdminProfileId = (req: Request): string => {
  if (!req.user?.profileId) {
    throw new AppError(401, "Admin authentication required");
  }

  return req.user.profileId;
};

// ==========================================
// GET ALL REQUESTS
// ==========================================

const getAllRequests = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const queryResult = requestQuerySchema.safeParse(req.query);

    if (!queryResult.success) {
      throw new AppError(400, "Invalid request query parameters");
    }

    const result = await AdminRequestService.getAllRequests(
      queryResult.data,
    );

    res.status(200).json({
      success: true,
      message: "Collection requests retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET REQUEST DETAILS
// ==========================================

const getRequestById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = requestParamsSchema.safeParse(req.params);

    if (!params.success) {
      throw new AppError(400, "Invalid request ID");
    }

    const result = await AdminRequestService.getRequestById(
      params.data.id,
    );

    res.status(200).json({
      success: true,
      message: "Collection request retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// APPROVE REQUEST
// ==========================================

const approveRequest = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = requestParamsSchema.safeParse(req.params);

    if (!params.success) {
      throw new AppError(400, "Invalid request ID");
    }

    const result = await AdminRequestService.approveRequest(
      params.data.id,
      getAdminProfileId(req),
    );

    res.status(200).json({
      success: true,
      message: "Collection request approved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// REJECT REQUEST
// ==========================================

const rejectRequest = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = requestParamsSchema.safeParse(req.params);
    const body = rejectRequestSchema.safeParse(req.body);

    if (!params.success || !body.success) {
      throw new AppError(400, "Invalid rejection data");
    }

    const result = await AdminRequestService.rejectRequest(
      params.data.id,
      getAdminProfileId(req),
      body.data.rejectionReason,
    );

    res.status(200).json({
      success: true,
      message: "Collection request rejected successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// ASSIGN OPERATOR
// ==========================================

const assignOperator = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = requestParamsSchema.safeParse(req.params);
    const body = assignOperatorSchema.safeParse(req.body);

    if (!params.success || !body.success) {
      throw new AppError(400, "Invalid operator assignment data");
    }

    const result = await AdminRequestService.assignOperator(
      params.data.id,
      body.data.operatorId,
      getAdminProfileId(req),
    );

    res.status(200).json({
      success: true,
      message: "Operator assigned successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// CONFIRM PAYMENT
// ==========================================

const verifyPayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = requestParamsSchema.safeParse(req.params);
    const body = verifyPaymentSchema.shape.body.safeParse(req.body ?? {});

    if (!params.success || !body.success) {
      throw new AppError(400, "Invalid payment confirmation data");
    }

    const result = await AdminRequestService.verifyPayment(
      params.data.id,
      getAdminProfileId(req),
      body.data.paymentMethod,
    );

    res.status(200).json({
      success: true,
      message: "Payment confirmed successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// EXPORT CONTROLLER
// ==========================================

export const AdminRequestController = {
  getAllRequests,
  getRequestById,
  approveRequest,
  rejectRequest,
  assignOperator,
  verifyPayment,
};
