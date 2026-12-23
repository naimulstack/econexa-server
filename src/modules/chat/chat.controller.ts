import type { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync.js";
import sendResponse from "../../utils/sendResponse.js";
import * as chatService from "./chat.service.js";

export const createChat = catchAsync(async (req: Request, res: Response) => {
  const chat = await chatService.createChat(String(req.body.message));

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Chat created successfully",
    data: chat,
  });
});
