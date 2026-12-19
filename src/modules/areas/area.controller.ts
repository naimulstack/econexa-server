import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as areaService from "./area.service.js";

export const getActiveAreas = catchAsync(
  async (_req: Request, res: Response) => {
    const areas = await areaService.getActiveAreas();

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Active areas retrieved successfully",
      data: areas,
    });
  },
);

export const getAllAreas = catchAsync(
  async (req: Request, res: Response) => {
    const result = await areaService.getAllAreas(
      req.query as areaService.ListAreasQuery,
    );

    res.status(200).json({
      success: true,
      message: "Areas retrieved successfully",
      data: result.items,
      meta: result.meta,
    });
  },
);

export const getAreaById = catchAsync(
  async (req: Request, res: Response) => {
    const area = await areaService.getAreaById(String(req.params.id));

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Area retrieved successfully",
      data: area,
    });
  },
);

export const createArea = catchAsync(
  async (req: Request, res: Response) => {
    const area = await areaService.createArea(
      req.body as areaService.CreateAreaInput,
    );

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Area created successfully",
      data: area,
    });
  },
);

export const updateArea = catchAsync(
  async (req: Request, res: Response) => {
    const area = await areaService.updateArea(
      String(req.params.id),
      req.body as areaService.UpdateAreaInput,
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Area updated successfully",
      data: area,
    });
  },
);

export const deleteArea = catchAsync(
  async (req: Request, res: Response) => {
    const result = await areaService.deleteOrDeactivateArea(
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message:
        result.mode === "deactivated"
          ? "Area is used in existing requests and has been deactivated"
          : "Area deleted successfully",
      data: result.area,
    });
  },
);
