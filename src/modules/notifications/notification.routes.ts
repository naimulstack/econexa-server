import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as notificationController from "./notification.controller.js";
import {
  notificationIdParamSchema,
  notificationListQuerySchema,
} from "./notification.validation.js";

const router = Router();

// All authenticated roles can access their own notifications only.
router.use(verifyJWT);

router.get(
  "/",
  validateRequest(notificationListQuerySchema),
  notificationController.getMyNotifications,
);
router.get(
  "/unread-count",
  notificationController.getMyUnreadNotificationCount,
);
router.patch(
  "/read-all",
  notificationController.markAllNotificationsRead,
);
router.patch(
  "/:id/read",
  validateRequest(notificationIdParamSchema),
  notificationController.markNotificationRead,
);

export default router;
