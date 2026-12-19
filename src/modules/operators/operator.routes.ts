import { Router } from "express";
import { requireRole, verifyJWT } from "../../middlewares/auth.middleware.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import {
  createOperator,
  deleteOrDeactivateOperator,
  getAllOperators,
  updateOperator,
} from "./operator.controller.js";
import {
  createOperatorSchema,
  operatorIdParamSchema,
  updateOperatorSchema,
} from "./operator.validation.js";

const router = Router();

router.use(verifyJWT, requireRole("ADMIN"));

router.get("/", getAllOperators);
router.post("/", validateRequest(createOperatorSchema), createOperator);
router.patch("/:id", validateRequest(updateOperatorSchema), updateOperator);
router.delete(
  "/:id",
  validateRequest(operatorIdParamSchema),
  deleteOrDeactivateOperator,
);

export default router;
