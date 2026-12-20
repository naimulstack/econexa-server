import type { Request, Response } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as operatorPortalService from "./operatorPortal.service.js";

const getOperatorProfileId = (req: Request): string => {
  if (!req.user?.profileId) {
    throw new AppError(401, "Unauthorized");
  }
  return req.user.profileId;
};

export const getDashboard = catchAsync(async (req: Request, res: Response) => {
  const data = await operatorPortalService.getOperatorDashboardData(
    getOperatorProfileId(req),
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Operator dashboard retrieved successfully",
    data,
  });
});

export const getAssignedRequests = catchAsync(
  async (req: Request, res: Response) => {
    const result = await operatorPortalService.getOperatorAssignedRequests(
      getOperatorProfileId(req),
      req.query as {
        search?: string;
        status?: string;
        page?: string;
        limit?: string;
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

export const getRequestDetails = catchAsync(
  async (req: Request, res: Response) => {
    const data = await operatorPortalService.getOperatorRequestDetails(
      getOperatorProfileId(req),
      String(req.params.id),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Request details retrieved successfully",
      data,
    });
  },
);

export const schedulePickup = catchAsync(
  async (req: Request, res: Response) => {
    const { confirmedPickupDate, confirmedTimeSlot } = req.body as {
      confirmedPickupDate: Date | string;
      confirmedTimeSlot: string;
    };
    const parsedPickupDate = new Date(confirmedPickupDate);
    const data = await operatorPortalService.confirmPickupSchedule(
      getOperatorProfileId(req),
      String(req.params.id),
      parsedPickupDate,
      confirmedTimeSlot,
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Pickup schedule confirmed",
      data,
    });
  },
);

export const collectWaste = catchAsync(async (req: Request, res: Response) => {
  const data = await operatorPortalService.recordWasteCollection(
    getOperatorProfileId(req),
    String(req.params.id),
    req.body,
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Waste collection recorded and final fee calculated",
    data,
  });
});

export const saveRecycling = catchAsync(async (req: Request, res: Response) => {
  const data = await operatorPortalService.saveRecyclingRecord(
    getOperatorProfileId(req),
    String(req.params.requestId),
    req.body,
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Recycling record saved successfully",
    data,
  });
});

export const completeRequest = catchAsync(
  async (req: Request, res: Response) => {
    const data = await operatorPortalService.completeRecyclingRequest(
      getOperatorProfileId(req),
      String(req.params.requestId),
    );
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Request marked as COMPLETED",
      data,
    });
  },
);
