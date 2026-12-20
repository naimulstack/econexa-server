import type { Request, Response } from "express";
import AppError from "../../errors/AppError.js";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as notificationService from "./notification.service.js";
import { notificationListQuerySchema } from "./notification.validation.js";

const getRecipientProfileId = (req: Request): string => {
  if (!req.user?.profileId) {
    throw new AppError(401, "Unauthorized");
  }
  return req.user.profileId;
};

// ==========================================
// GET MY NOTIFICATIONS
// ==========================================

export const getMyNotifications = catchAsync(
  async (req: Request, res: Response) => {
    const parsed = notificationListQuerySchema.shape.query.safeParse(
      req.query,
    );

    if (!parsed.success) {
      throw new AppError(400, "Invalid notification query parameters");
    }

    const result = await notificationService.getUserNotifications(
      getRecipientProfileId(req),
      parsed.data,
    );

    res.status(200).json({
      success: true,
      message: "Notifications retrieved successfully",
      data: result.items,
      meta: result.meta,
    });
  },
);

// ==========================================
// GET UNREAD COUNT
// ==========================================

export const getMyUnreadNotificationCount = catchAsync(
  async (req: Request, res: Response) => {
    const data = await notificationService.getUnreadNotificationCount(
      getRecipientProfileId(req),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Unread notification count retrieved successfully",
      data,
    });
  },
);

// ==========================================
// MARK SINGLE NOTIFICATION AS READ
// ==========================================

export const markNotificationRead = catchAsync(
  async (req: Request, res: Response) => {
    const data = await notificationService.markNotificationAsRead(
      getRecipientProfileId(req),
      String(req.params.id),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Notification marked as read",
      data,
    });
  },
);

// ==========================================
// MARK ALL NOTIFICATIONS AS READ
// ==========================================

export const markAllNotificationsRead = catchAsync(
  async (req: Request, res: Response) => {
    const data = await notificationService.markAllNotificationsAsRead(
      getRecipientProfileId(req),
    );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "All notifications marked as read",
      data,
    });
  },
);
