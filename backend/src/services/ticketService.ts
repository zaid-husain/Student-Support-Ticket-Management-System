import mongoose, { Types } from "mongoose";
import { Ticket, ITicket } from "../models/Ticket";
import { User } from "../models/User";
import { Message } from "../models/Message";
import { ActivityLog } from "../models/ActivityLog";
import { ReopenRequest } from "../models/ReopenRequest";
import { Feedback } from "../models/Feedback";
import { StaffNote } from "../models/StaffNote";
import { ALLOWED_TRANSITIONS, CATEGORIES } from "../constants";
import { generateTicketReference } from "../utils/crypto";
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} from "../utils/errors";

async function runInTransaction<T>(
  fn: (session: mongoose.ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === "object" &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

// ---------- Ticket Creation ----------

export async function createTicket(
  studentId: Types.ObjectId,
  data: {
    subject: string;
    description: string;
    department: string;
    category: string;
    priority: string;
  }
): Promise<ITicket> {
  const validCategories = CATEGORIES[data.department];
  if (!validCategories || !validCategories.includes(data.category)) {
    throw new AppError(
      `Invalid category '${data.category}' for department '${data.department}'`,
      400,
      "INVALID_CATEGORY"
    );
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = generateTicketReference();
    try {
      return await runInTransaction(async (session) => {
        const [ticket] = await Ticket.create(
          [
            {
              reference,
              subject: data.subject,
              description: data.description,
              studentId,
              department: data.department,
              category: data.category,
              priority: data.priority,
              status: "New",
              assignedTo: null,
            },
          ],
          { session }
        );

        await ActivityLog.create(
          [
            {
              ticketId: ticket._id,
              performedBy: studentId,
              action: "TICKET_CREATED",
              newValue: { reference: ticket.reference, status: "New" },
            },
          ],
          { session }
        );

        return ticket;
      });
    } catch (err) {
      if (isDuplicateKeyError(err) && attempt < 4) {
        continue;
      }
      throw err;
    }
  }

  throw new AppError(
    "Failed to generate unique ticket reference",
    500,
    "REFERENCE_GENERATION_FAILED"
  );
}

// ---------- Ticket Listing ----------

export async function listTickets(
  userId: Types.ObjectId,
  role: string,
  query: {
    page: number;
    limit: number;
    status?: string;
    department?: string;
    priority?: string;
    assignedTo?: string;
    search?: string;
    unassigned?: boolean;
    unresolved?: boolean;
  }
) {
  const filter: Record<string, unknown> = {};

  if (role === "student") {
    filter.studentId = userId;
  }

  if (query.status) {
    filter.status = query.status;
  } else if (query.unresolved) {
    filter.status = { $in: ["New", "In Progress", "Awaiting Student"] };
  }

  if (query.department) filter.department = query.department;
  if (query.priority) filter.priority = query.priority;
  if (query.unassigned) {
    filter.assignedTo = null;
  } else if (query.assignedTo && role === "staff") {
    filter.assignedTo = new Types.ObjectId(query.assignedTo);
  }

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escaped, "i");
    filter.$or = [{ reference: searchRegex }, { subject: searchRegex }];
  }

  const skip = (query.page - 1) * query.limit;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .select("-description")
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate("studentId", "name email")
      .populate("assignedTo", "name email")
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  return {
    tickets,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit) || 1,
    },
  };
}

// ---------- Get Ticket Details ----------

export async function getTicketById(
  ticketId: string,
  userId: Types.ObjectId,
  role: string
): Promise<ITicket> {
  const ticket = await Ticket.findById(ticketId)
    .populate("studentId", "name email")
    .populate("assignedTo", "name email");

  if (!ticket) {
    throw new NotFoundError("Ticket not found");
  }

  const ownerId =
    ticket.studentId instanceof Types.ObjectId
      ? ticket.studentId
      : (ticket.studentId as unknown as { _id: Types.ObjectId })._id;

  if (role === "student" && !ownerId.equals(userId)) {
    throw new ForbiddenError("You do not have permission to access this ticket");
  }

  return ticket;
}

// ---------- Assign Ticket ----------

export async function assignTicket(
  ticketId: string,
  staffId: string,
  performedBy: Types.ObjectId
): Promise<ITicket> {
  return runInTransaction(async (session) => {
    const targetStaff = await User.findOne({
      _id: new Types.ObjectId(staffId),
      role: "staff",
      isActive: true,
    }).session(session);

    if (!targetStaff) {
      throw new AppError(
        "Cannot assign to this user. Assignee must be an active staff member.",
        400,
        "INVALID_ASSIGNEE"
      );
    }

    const existing = await Ticket.findById(ticketId).session(session);
    if (!existing) {
      throw new NotFoundError("Ticket not found");
    }

    if (existing.status === "Closed") {
      throw new AppError("Cannot assign a closed ticket", 400, "TICKET_CLOSED");
    }

    const oldAssignee = existing.assignedTo;

    const updated = await Ticket.findOneAndUpdate(
      {
        _id: existing._id,
        status: { $ne: "Closed" },
        __v: existing.__v,
      },
      {
        $set: { assignedTo: targetStaff._id },
        $inc: { __v: 1 },
      },
      { new: true, session }
    )
      .populate("studentId", "name email")
      .populate("assignedTo", "name email");

    if (!updated) {
      throw new ConflictError(
        "Ticket was modified concurrently. Please refresh and try again."
      );
    }

    await ActivityLog.create(
      [
        {
          ticketId: updated._id,
          performedBy,
          action: "TICKET_ASSIGNED",
          oldValue: oldAssignee?.toString() || null,
          newValue: {
            staffId: targetStaff._id.toString(),
            staffName: targetStaff.name,
          },
        },
      ],
      { session }
    );

    return updated;
  });
}

// ---------- Update Ticket Status ----------

export async function updateTicketStatus(
  ticketId: string,
  newStatus: string,
  resolutionSummary: string | undefined,
  performedBy: Types.ObjectId
): Promise<ITicket> {
  return runInTransaction(async (session) => {
    const ticket = await Ticket.findById(ticketId).session(session);
    if (!ticket) {
      throw new NotFoundError("Ticket not found");
    }

    const currentStatus = ticket.status;
    const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];

    if (!allowed.includes(newStatus)) {
      throw new AppError(
        `Cannot transition from '${currentStatus}' to '${newStatus}'`,
        400,
        "INVALID_STATUS_TRANSITION"
      );
    }

    if (newStatus === "In Progress" && !ticket.assignedTo) {
      throw new AppError(
        "Ticket must be assigned to a staff member before moving to In Progress",
        400,
        "ASSIGNMENT_REQUIRED"
      );
    }

    const updateSet: Record<string, unknown> = { status: newStatus };

    if (newStatus === "Resolved") {
      const summary = resolutionSummary?.trim();
      if (!summary) {
        throw new AppError(
          "Resolution summary is required",
          400,
          "RESOLUTION_SUMMARY_REQUIRED"
        );
      }
      updateSet.resolutionSummary = summary;
      updateSet.resolvedAt = new Date();
    }

    if (newStatus === "Closed") {
      const pendingReopen = await ReopenRequest.findOne({
        ticketId: ticket._id,
        requestStatus: "Pending",
      }).session(session);
      if (pendingReopen) {
        throw new AppError(
          "Cannot close ticket while a reopening request is pending",
          400,
          "PENDING_REOPEN_REQUEST"
        );
      }
      updateSet.closedAt = new Date();
    }

    const updated = await Ticket.findOneAndUpdate(
      {
        _id: ticket._id,
        status: currentStatus,
        __v: ticket.__v,
      },
      {
        $set: updateSet,
        $inc: { __v: 1 },
      },
      { new: true, session }
    )
      .populate("studentId", "name email")
      .populate("assignedTo", "name email");

    if (!updated) {
      throw new ConflictError(
        "Ticket was modified concurrently. Please refresh and try again."
      );
    }

    await ActivityLog.create(
      [
        {
          ticketId: updated._id,
          performedBy,
          action: "STATUS_CHANGED",
          oldValue: currentStatus,
          newValue: newStatus,
        },
      ],
      { session }
    );

    return updated;
  });
}

// ---------- Messages ----------

export async function getMessages(
  ticketId: string,
  userId: Types.ObjectId,
  role: string,
  page: number = 1,
  limit: number = 50
) {
  await getTicketById(ticketId, userId, role);

  const skip = (page - 1) * limit;
  const [messages, total] = await Promise.all([
    Message.find({ ticketId: new Types.ObjectId(ticketId) })
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .populate("senderId", "name email role")
      .lean(),
    Message.countDocuments({ ticketId: new Types.ObjectId(ticketId) }),
  ]);

  return {
    messages,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function createMessage(
  ticketId: string,
  senderId: Types.ObjectId,
  senderRole: string,
  messageText: string
) {
  return runInTransaction(async (session) => {
    const ticket = await Ticket.findById(ticketId).session(session);
    if (!ticket) {
      throw new NotFoundError("Ticket not found");
    }

    if (senderRole === "student" && !ticket.studentId.equals(senderId)) {
      throw new ForbiddenError("You do not have permission to reply to this ticket");
    }

    const conversationAllowed = ["New", "In Progress", "Awaiting Student"];
    if (!conversationAllowed.includes(ticket.status)) {
      throw new AppError(
        `Cannot send messages when ticket is ${ticket.status}`,
        400,
        "CONVERSATION_CLOSED"
      );
    }

    const [msg] = await Message.create(
      [
        {
          ticketId: ticket._id,
          senderId,
          message: messageText,
        },
      ],
      { session }
    );

    const shouldAutoTransition =
      senderRole === "student" && ticket.status === "Awaiting Student";

    const updateSet: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (shouldAutoTransition) {
      updateSet.status = "In Progress";
    }

    const updatedTicket = await Ticket.findOneAndUpdate(
      {
        _id: ticket._id,
        status: ticket.status,
        __v: ticket.__v,
      },
      {
        $set: updateSet,
        $inc: { __v: 1 },
      },
      { new: true, session }
    )
      .populate("studentId", "name email")
      .populate("assignedTo", "name email");

    if (!updatedTicket) {
      throw new ConflictError(
        "Ticket status changed concurrently. Please refresh and try again."
      );
    }

    if (shouldAutoTransition) {
      await ActivityLog.create(
        [
          {
            ticketId: ticket._id,
            performedBy: senderId,
            action: "STATUS_CHANGED",
            oldValue: "Awaiting Student",
            newValue: "In Progress",
          },
        ],
        { session }
      );
    }

    const populatedMsg = await Message.findById(msg._id)
      .populate("senderId", "name email role")
      .session(session)
      .lean();

    return { message: populatedMsg || msg, ticket: updatedTicket };
  });
}

// ---------- Reopen Requests ----------

export async function createReopenRequest(
  ticketId: string,
  studentId: Types.ObjectId,
  reason: string
) {
  return runInTransaction(async (session) => {
    const ticket = await Ticket.findById(ticketId).session(session);
    if (!ticket) {
      throw new NotFoundError("Ticket not found");
    }

    if (!ticket.studentId.equals(studentId)) {
      throw new ForbiddenError("You can only request reopening for your own tickets");
    }

    if (ticket.status !== "Resolved") {
      throw new AppError(
        "Only resolved tickets can receive reopening requests",
        400,
        "INVALID_TICKET_STATUS"
      );
    }

    // Lock ticket version so concurrent Close operation detects conflict
    const lockedTicket = await Ticket.findOneAndUpdate(
      {
        _id: ticket._id,
        status: "Resolved",
        __v: ticket.__v,
      },
      {
        $set: { updatedAt: new Date() },
        $inc: { __v: 1 },
      },
      { new: true, session }
    );

    if (!lockedTicket) {
      throw new ConflictError(
        "Ticket was modified concurrently. Please refresh and try again."
      );
    }

    let request;
    try {
      [request] = await ReopenRequest.create(
        [
          {
            ticketId: ticket._id,
            requestedBy: studentId,
            reason,
          },
        ],
        { session }
      );
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError(
          "A reopening request is already pending for this ticket"
        );
      }
      throw err;
    }

    await ActivityLog.create(
      [
        {
          ticketId: ticket._id,
          performedBy: studentId,
          action: "REOPEN_REQUESTED",
          newValue: { reason },
        },
      ],
      { session }
    );

    return request;
  });
}

export async function getReopenRequests(
  ticketId: string,
  userId: Types.ObjectId,
  role: string
) {
  await getTicketById(ticketId, userId, role);

  return ReopenRequest.find({ ticketId: new Types.ObjectId(ticketId) })
    .sort({ createdAt: -1 })
    .populate("requestedBy", "name email")
    .populate("reviewedBy", "name email")
    .lean();
}

export async function reviewReopenRequest(
  requestId: string,
  action: "Approved" | "Rejected",
  reviewComment: string | undefined,
  reviewerId: Types.ObjectId
) {
  return runInTransaction(async (session) => {
    const updatedRequest = await ReopenRequest.findOneAndUpdate(
      {
        _id: new Types.ObjectId(requestId),
        requestStatus: "Pending",
      },
      {
        $set: {
          requestStatus: action,
          reviewedBy: reviewerId,
          reviewComment: reviewComment || null,
          reviewedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!updatedRequest) {
      const existing = await ReopenRequest.findById(requestId).session(session);
      if (!existing) {
        throw new NotFoundError("Reopening request not found");
      }
      throw new ConflictError("This reopening request has already been reviewed");
    }

    const ticket = await Ticket.findById(updatedRequest.ticketId).session(session);
    if (!ticket) {
      throw new NotFoundError("Associated ticket not found");
    }

    if (ticket.status !== "Resolved") {
      throw new AppError(
        "Ticket is no longer in Resolved status",
        400,
        "INVALID_TICKET_STATUS"
      );
    }

    if (action === "Approved") {
      const previousResolution = ticket.resolutionSummary;
      const updatedTicket = await Ticket.findOneAndUpdate(
        {
          _id: ticket._id,
          status: "Resolved",
          __v: ticket.__v,
        },
        {
          $set: {
            status: "In Progress",
            assignedTo: ticket.assignedTo || reviewerId,
            resolutionSummary: null,
            resolvedAt: null,
          },
          $inc: { __v: 1 },
        },
        { new: true, session }
      );

      if (!updatedTicket) {
        throw new ConflictError(
          "Ticket was modified concurrently. Please refresh and try again."
        );
      }

      await ActivityLog.create(
        [
          {
            ticketId: ticket._id,
            performedBy: reviewerId,
            action: "REOPEN_APPROVED",
            oldValue: {
              status: "Resolved",
              previousResolutionSummary: previousResolution,
            },
            newValue: {
              status: "In Progress",
              reviewComment: reviewComment || null,
            },
          },
        ],
        { session }
      );
    } else {
      await ActivityLog.create(
        [
          {
            ticketId: ticket._id,
            performedBy: reviewerId,
            action: "REOPEN_REJECTED",
            newValue: { reviewComment: reviewComment || null },
          },
        ],
        { session }
      );
    }

    return updatedRequest;
  });
}

export async function getAllReopenRequests(
  page: number = 1,
  limit: number = 20
) {
  const skip = (page - 1) * limit;
  const [requests, total] = await Promise.all([
    ReopenRequest.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("requestedBy", "name email")
      .populate("reviewedBy", "name email")
      .populate("ticketId", "reference subject status")
      .lean(),
    ReopenRequest.countDocuments(),
  ]);

  return {
    requests,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

// ---------- Feedback ----------

export async function createFeedback(
  ticketId: string,
  studentId: Types.ObjectId,
  rating: number,
  comment: string
) {
  return runInTransaction(async (session) => {
    const ticket = await Ticket.findById(ticketId).session(session);

    if (!ticket) {
      throw new NotFoundError("Ticket not found");
    }

    if (!ticket.studentId.equals(studentId)) {
      throw new ForbiddenError("You can only submit feedback for your own tickets");
    }

    if (ticket.status !== "Closed") {
      throw new AppError(
        "Feedback can only be submitted for closed tickets",
        400,
        "TICKET_NOT_CLOSED"
      );
    }

    let feedback;
    try {
      [feedback] = await Feedback.create(
        [
          {
            ticketId: ticket._id,
            studentId,
            rating,
            comment,
          },
        ],
        { session }
      );
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError("Feedback already submitted for this ticket");
      }
      throw err;
    }

    await ActivityLog.create(
      [
        {
          ticketId: ticket._id,
          performedBy: studentId,
          action: "FEEDBACK_SUBMITTED",
          newValue: { rating },
        },
      ],
      { session }
    );

    return feedback;
  });
}

export async function getFeedback(
  ticketId: string,
  userId: Types.ObjectId,
  role: string
) {
  await getTicketById(ticketId, userId, role);

  return Feedback.findOne({ ticketId: new Types.ObjectId(ticketId) })
    .populate("studentId", "name email")
    .lean();
}

// ---------- Staff Notes (Private - Staff Only) ----------

export async function getStaffNotes(ticketId: string) {
  const ticket = await Ticket.findById(ticketId).select("_id").lean();
  if (!ticket) {
    throw new NotFoundError("Ticket not found");
  }

  return StaffNote.find({ ticketId: new Types.ObjectId(ticketId) })
    .sort({ createdAt: -1 })
    .populate("authorId", "name email")
    .lean();
}

export async function createStaffNote(
  ticketId: string,
  authorId: Types.ObjectId,
  noteText: string
) {
  const ticket = await Ticket.findById(ticketId).select("_id").lean();
  if (!ticket) {
    throw new NotFoundError("Ticket not found");
  }

  const note = await StaffNote.create({
    ticketId: ticket._id,
    authorId,
    note: noteText,
  });

  return StaffNote.findById(note._id)
    .populate("authorId", "name email")
    .lean();
}

// ---------- Dashboard ----------

export async function getStudentDashboard(studentId: Types.ObjectId) {
  const stats = await Ticket.aggregate([
    { $match: { studentId: new Types.ObjectId(studentId) } },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
      },
    },
  ]);

  const counts: Record<string, number> = {
    total: 0,
    New: 0,
    "In Progress": 0,
    "Awaiting Student": 0,
    Resolved: 0,
    Closed: 0,
  };

  stats.forEach((s: { _id: string; count: number }) => {
    counts[s._id] = s.count;
    counts.total += s.count;
  });

  const recentTickets = await Ticket.find({ studentId })
    .select("-description")
    .sort({ updatedAt: -1 })
    .limit(5)
    .populate("assignedTo", "name email")
    .lean();

  return { counts, recentTickets };
}

export async function getStaffDashboard() {
  const [statusStats, urgentCount, unassignedCount, pendingReopenCount] =
    await Promise.all([
      Ticket.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Ticket.countDocuments({
        priority: "Urgent",
        status: { $nin: ["Resolved", "Closed"] },
      }),
      Ticket.countDocuments({ assignedTo: null, status: { $ne: "Closed" } }),
      ReopenRequest.countDocuments({ requestStatus: "Pending" }),
    ]);

  const counts: Record<string, number> = {
    total: 0,
    New: 0,
    "In Progress": 0,
    "Awaiting Student": 0,
    Resolved: 0,
    Closed: 0,
    pending: 0,
    urgent: urgentCount,
    unassigned: unassignedCount,
    pendingReopenRequests: pendingReopenCount,
  };

  statusStats.forEach((s: { _id: string; count: number }) => {
    counts[s._id] = s.count;
    counts.total += s.count;
  });

  counts.pending =
    (counts.New || 0) +
    (counts["In Progress"] || 0) +
    (counts["Awaiting Student"] || 0);

  return { counts };
}

// ---------- Activity Log ----------

export async function getActivityLog(
  ticketId: string,
  userId: Types.ObjectId,
  role: string
) {
  await getTicketById(ticketId, userId, role);

  return ActivityLog.find({ ticketId: new Types.ObjectId(ticketId) })
    .sort({ createdAt: -1 })
    .populate("performedBy", "name email role")
    .lean();
}

// ---------- Delete Ticket (staff only) ----------

export async function deleteTicket(ticketId: string): Promise<void> {
  await runInTransaction(async (session) => {
    const ticket = await Ticket.findById(ticketId).session(session);
    if (!ticket) {
      throw new NotFoundError("Ticket not found");
    }

    // Cascade-delete all related documents in one transaction
    await Promise.all([
      Message.deleteMany({ ticketId: ticket._id }).session(session),
      ActivityLog.deleteMany({ ticketId: ticket._id }).session(session),
      StaffNote.deleteMany({ ticketId: ticket._id }).session(session),
      ReopenRequest.deleteMany({ ticketId: ticket._id }).session(session),
      Feedback.deleteMany({ ticketId: ticket._id }).session(session),
    ]);

    await ticket.deleteOne({ session });
  });
}
