
import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import AppError from "../../errors/AppError.js";
import { CollectionRequestService } from "./collectionRequest.service.js";
import * as operatorPortalService from "../operatorPortal/operatorPortal.service.js";

const getAuthUserId = (req: Request) => {
  if (!req.user?.authUserId) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user.authUserId;
};

// CREATE REQUEST
export const createCollectionRequest = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await CollectionRequestService.createCollectionRequest(
        getAuthUserId(req),
        req.body,
      );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Pickup request submitted successfully",
      data: result,
    });
  },
);

// GET MY REQUESTS
export const getMyCollectionRequests = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await CollectionRequestService.getMyCollectionRequests(
        getAuthUserId(req),
      );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Your pickup requests retrieved successfully",
      data: result,
    });
  },
);

// GET REQUEST DETAILS
export const getMyCollectionRequestById = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await CollectionRequestService.getMyCollectionRequestById(
        getAuthUserId(req),
        req.params.id as string,
      );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Pickup request retrieved successfully",
      data: result,
    });
  },
);

// CANCEL REQUEST
export const cancelCollectionRequest = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await CollectionRequestService.cancelCollectionRequest(
        getAuthUserId(req),
        req.params.id as string,
        req.body.cancellationReason,
      );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Pickup request cancelled successfully",
      data: result,
    });
  },
);

// ==========================================
// OPERATOR: MY ASSIGNED REQUESTS
// ==========================================

const getOperatorProfileId = (req: Request): string => {
  if (!req.user?.profileId) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user.profileId;
};

export const getMyAssignedRequests = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await operatorPortalService.getOperatorAssignedRequests(
        getOperatorProfileId(req),
        req.query as {
          search?: string;
          status?: string;
          page?: string;
          limit?: string;
          sort?: string;
        },
      );

    res.status(200).json({
      success: true,
      message: "Assigned requests retrieved successfully",
      data: result.items,
      meta: result.meta,
    });
  },
);

export const getMyAssignedRequestById = catchAsync(
  async (req: Request, res: Response) => {
    const result = await operatorPortalService.getOperatorRequestDetails(
      getOperatorProfileId(req),
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Assigned request retrieved successfully",
      data: result,
    });
  },
);
