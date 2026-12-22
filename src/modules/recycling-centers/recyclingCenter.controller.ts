
import type { Request, Response } from "express";

import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";

import { RecyclingCenterServices } from "./recyclingCenter.service.js";

export const createRecyclingCenter = catchAsync(
  async (req: Request, res: Response) => {
    const result = await RecyclingCenterServices.createRecyclingCenter(
      req.body,
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Recycling center created successfully",
      data: result,
    });
  },
);

export const getAllRecyclingCenters = catchAsync(
  async (req: Request, res: Response) => {
    const result = await RecyclingCenterServices.getAllRecyclingCenters(
      req.query,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling centers retrieved successfully",
      data: result,
    });
  },
);

export const getSingleRecyclingCenter = catchAsync(
  async (req: Request, res: Response) => {
    const result = await RecyclingCenterServices.getSingleRecyclingCenter(
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center retrieved successfully",
      data: result,
    });
  },
);

export const getActiveRecyclingCenters = catchAsync(
  async (_req: Request, res: Response) => {
    const result =
      await RecyclingCenterServices.getActiveRecyclingCenters();

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active recycling centers retrieved successfully",
      data: result,
    });
  },
);

export const updateRecyclingCenter = catchAsync(
  async (req: Request, res: Response) => {
    const result = await RecyclingCenterServices.updateRecyclingCenter(
      String(req.params.id),
      req.body,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center updated successfully",
      data: result,
    });
  },
);

export const deleteRecyclingCenter = catchAsync(
  async (req: Request, res: Response) => {
    const result = await RecyclingCenterServices.deleteRecyclingCenter(
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Recycling center deleted successfully",
      data: result,
    });
  },
);
