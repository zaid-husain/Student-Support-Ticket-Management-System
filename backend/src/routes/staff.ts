import { Router } from "express";
import * as tc from "../controllers/ticketController";
import { requireAuth, requireRole, requireCsrf } from "../middleware/auth";
import { validateRequest } from "../middleware/validation";
import {
  requestIdParamSchema,
  reviewReopenRequestSchema,
  basicPaginationQuerySchema,
} from "../validators/schemas";

const router = Router();

router.use(requireAuth);
router.use(requireRole("staff"));

router.get("/users", tc.getStaffUsers);

router.get(
  "/reopen-requests",
  validateRequest(basicPaginationQuerySchema, "query"),
  tc.getAllReopenRequests
);

router.patch(
  "/reopen-requests/:requestId/review",
  requireCsrf,
  validateRequest(requestIdParamSchema, "params"),
  validateRequest(reviewReopenRequestSchema),
  tc.reviewReopenRequest
);

router.get("/dashboard", tc.getStaffDashboard);

export default router;
