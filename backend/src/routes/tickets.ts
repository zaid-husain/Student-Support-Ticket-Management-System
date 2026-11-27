import { Router } from "express";
import * as tc from "../controllers/ticketController";
import { requireAuth, requireRole, requireCsrf } from "../middleware/auth";
import { validateRequest } from "../middleware/validation";
import {
  ticketIdParamSchema,
  createTicketSchema,
  assignTicketSchema,
  updateStatusSchema,
  createMessageSchema,
  createReopenRequestSchema,
  createFeedbackSchema,
  createStaffNoteSchema,
  ticketListQuerySchema,
  basicPaginationQuerySchema,
} from "../validators/schemas";
import { ticketCreateLimiter, messageLimiter } from "../middleware/rateLimit";

const router = Router();

router.use(requireAuth);

// Dashboards
router.get("/dashboard/student", tc.getStudentDashboard);
router.get("/dashboard/staff", requireRole("staff"), tc.getStaffDashboard);

// Ticket CRUD & listing
router.post(
  "/",
  requireRole("student"),
  requireCsrf,
  ticketCreateLimiter,
  validateRequest(createTicketSchema),
  tc.createTicket
);

router.get("/", validateRequest(ticketListQuerySchema, "query"), tc.listTickets);

router.get(
  "/:ticketId",
  validateRequest(ticketIdParamSchema, "params"),
  tc.getTicket
);

// Assignment (staff only)
router.patch(
  "/:ticketId/assign",
  requireRole("staff"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(assignTicketSchema),
  tc.assignTicket
);

// Status update (staff only)
router.patch(
  "/:ticketId/status",
  requireRole("staff"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(updateStatusSchema),
  tc.updateStatus
);

// Delete ticket (staff only)
router.delete(
  "/:ticketId",
  requireRole("staff"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  tc.deleteTicket
);

// Messages
router.get(
  "/:ticketId/messages",
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(basicPaginationQuerySchema, "query"),
  tc.getMessages
);

router.post(
  "/:ticketId/messages",
  requireCsrf,
  messageLimiter,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(createMessageSchema),
  tc.createMessage
);

// Reopen requests
router.post(
  "/:ticketId/reopen-requests",
  requireRole("student"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(createReopenRequestSchema),
  tc.createReopenRequest
);

router.get(
  "/:ticketId/reopen-requests",
  validateRequest(ticketIdParamSchema, "params"),
  tc.getReopenRequests
);

// Feedback
router.post(
  "/:ticketId/feedback",
  requireRole("student"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(createFeedbackSchema),
  tc.createFeedback
);

router.get(
  "/:ticketId/feedback",
  validateRequest(ticketIdParamSchema, "params"),
  tc.getFeedback
);

// Activity log
router.get(
  "/:ticketId/activity",
  validateRequest(ticketIdParamSchema, "params"),
  tc.getActivityLog
);

// Private Staff Notes (strictly staff-only)
router.get(
  "/:ticketId/notes",
  requireRole("staff"),
  validateRequest(ticketIdParamSchema, "params"),
  tc.getStaffNotes
);

router.post(
  "/:ticketId/notes",
  requireRole("staff"),
  requireCsrf,
  validateRequest(ticketIdParamSchema, "params"),
  validateRequest(createStaffNoteSchema),
  tc.createStaffNote
);

export default router;
