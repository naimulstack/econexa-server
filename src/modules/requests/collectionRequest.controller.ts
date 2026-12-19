import type { Request, Response } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as requestService from "./collectionRequest.service.js";

const getAuthenticatedUser = (req: Request) => {
  if (!req.user) {
    throw new AppError(401, "Unauthorized");
  }

  return req.user;
};

export const createCollectionRequest = catchAsync(
  async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);

    const request = await requestService.createCollectionRequestIntoDB(
      user.authUserId,
      req.body as requestService.CreateCollectionRequestInput,
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Pickup request submitted successfully",
      data: request,
    });
  },
);

export const listCollectionRequests = catchAsync(
  async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);

    const result = await requestService.listCollectionRequestsFromDB(
      user.profileId,
      user.role,
      req.query as requestService.ListRequestsQuery,
    );

    res.status(200).json({
      success: true,
      message: "Collection requests retrieved successfully",
      data: result.items,
      meta: result.meta,
    });
  },
);

export const getCollectionRequestById = catchAsync(
  async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);

    const request = await requestService.getCollectionRequestByIdFromDB(
      user.profileId,
      user.role,
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request retrieved successfully",
      data: request,
    });
  },
);

export const cancelCollectionRequest = catchAsync(
  async (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    const body = (req.body ?? {}) as { cancellationReason?: string };

    const request = await requestService.cancelCollectionRequestIntoDB(
      user.profileId,
      user.role,
      String(req.params.id),
      body.cancellationReason,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Collection request cancelled successfully",
      data: request,
    });
  },
);
