import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { createOperator } from "./operator.controller.js";
import { createOperatorSchema } from "./operator.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  requireRole("ADMIN"),
  validateRequest(createOperatorSchema),
  createOperator,
);

export default router;
