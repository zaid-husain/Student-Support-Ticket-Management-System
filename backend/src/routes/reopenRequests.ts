import { Router } from "express";
import * as tc from "../controllers/ticketController";
import { requireAuth, requireRole, requireCsrf } from "../middleware/auth";
import { validateRequest } from "../middleware/validation";
import {
  requestIdParamSchema,
  reviewReopenRequestSchema,
} from "../validators/schemas";

const router = Router();

router.use(requireAuth);
router.use(requireRole("staff"));

router.patch(
  "/:requestId/review",
  requireCsrf,
  validateRequest(requestIdParamSchema, "params"),
  validateRequest(reviewReopenRequestSchema),
  tc.reviewReopenRequest
);

export default router;
