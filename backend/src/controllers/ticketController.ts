import { Request, Response, NextFunction } from "express";
import * as ticketService from "../services/ticketService";
import { User } from "../models/User";

export async function createTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await ticketService.createTicket(req.user!._id, {
      subject: req.body.subject,
      description: req.body.description,
      department: req.body.department,
      category: req.body.category,
      priority: req.body.priority,
    });

    res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      data: { ticket },
    });
  } catch (err) {
    next(err);
  }
}

export async function listTickets(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await ticketService.listTickets(
      req.user!._id,
      req.user!.role,
      {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
        status: req.query.status as string | undefined,
        department: req.query.department as string | undefined,
        priority: req.query.priority as string | undefined,
        assignedTo: req.query.assignedTo as string | undefined,
        search: req.query.search as string | undefined,
        unassigned: req.query.unassigned === "true",
        unresolved: req.query.unresolved === "true",
      }
    );

    res.json({
      success: true,
      message: "Tickets retrieved",
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await ticketService.getTicketById(
      req.params.ticketId,
      req.user!._id,
      req.user!.role
    );

    res.json({
      success: true,
      message: "Ticket retrieved",
      data: { ticket },
    });
  } catch (err) {
    next(err);
  }
}

export async function assignTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await ticketService.assignTicket(
      req.params.ticketId,
      req.body.staffId,
      req.user!._id
    );

    res.json({
      success: true,
      message: "Ticket assigned successfully",
      data: { ticket },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await ticketService.updateTicketStatus(
      req.params.ticketId,
      req.body.status,
      req.body.resolutionSummary,
      req.user!._id
    );

    res.json({
      success: true,
      message: "Ticket status updated",
      data: { ticket },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMessages(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await ticketService.getMessages(
      req.params.ticketId,
      req.user!._id,
      req.user!.role,
      Number(req.query.page) || 1,
      Number(req.query.limit) || 50
    );

    res.json({
      success: true,
      message: "Messages retrieved",
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function createMessage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await ticketService.createMessage(
      req.params.ticketId,
      req.user!._id,
      req.user!.role,
      req.body.message
    );

    res.status(201).json({
      success: true,
      message: "Message sent",
      data: { message: result.message, ticket: result.ticket },
    });
  } catch (err) {
    next(err);
  }
}

export async function createReopenRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const request = await ticketService.createReopenRequest(
      req.params.ticketId,
      req.user!._id,
      req.body.reason
    );

    res.status(201).json({
      success: true,
      message: "Reopening request submitted",
      data: { request },
    });
  } catch (err) {
    next(err);
  }
}

export async function getReopenRequests(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requests = await ticketService.getReopenRequests(
      req.params.ticketId,
      req.user!._id,
      req.user!.role
    );

    res.json({
      success: true,
      message: "Reopen requests retrieved",
      data: { requests },
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewReopenRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const request = await ticketService.reviewReopenRequest(
      req.params.requestId,
      req.body.action,
      req.body.reviewComment,
      req.user!._id
    );

    res.json({
      success: true,
      message: `Reopening request ${req.body.action.toLowerCase()}`,
      data: { request },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllReopenRequests(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await ticketService.getAllReopenRequests(
      Number(req.query.page) || 1,
      Number(req.query.limit) || 20
    );

    res.json({
      success: true,
      message: "All reopen requests retrieved",
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function createFeedback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const feedback = await ticketService.createFeedback(
      req.params.ticketId,
      req.user!._id,
      req.body.rating,
      req.body.comment
    );

    res.status(201).json({
      success: true,
      message: "Feedback submitted",
      data: { feedback },
    });
  } catch (err) {
    next(err);
  }
}

export async function getFeedback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const feedback = await ticketService.getFeedback(
      req.params.ticketId,
      req.user!._id,
      req.user!.role
    );

    res.json({
      success: true,
      message: feedback ? "Feedback retrieved" : "No feedback yet",
      data: { feedback },
    });
  } catch (err) {
    next(err);
  }
}

export async function getStaffNotes(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notes = await ticketService.getStaffNotes(req.params.ticketId);
    res.json({
      success: true,
      message: "Staff notes retrieved",
      data: { notes },
    });
  } catch (err) {
    next(err);
  }
}

export async function createStaffNote(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const note = await ticketService.createStaffNote(
      req.params.ticketId,
      req.user!._id,
      req.body.note
    );

    res.status(201).json({
      success: true,
      message: "Staff note added",
      data: { note },
    });
  } catch (err) {
    next(err);
  }
}

export async function getStudentDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await ticketService.getStudentDashboard(req.user!._id);
    res.json({ success: true, message: "Dashboard data retrieved", data });
  } catch (err) {
    next(err);
  }
}

export async function getStaffDashboard(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await ticketService.getStaffDashboard();
    res.json({ success: true, message: "Dashboard data retrieved", data });
  } catch (err) {
    next(err);
  }
}

export async function getStaffUsers(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const users = await User.find(
      { role: "staff", isActive: true },
      { name: 1, email: 1 }
    ).lean();

    res.json({
      success: true,
      message: "Staff users retrieved",
      data: { users },
    });
  } catch (err) {
    next(err);
  }
}

export async function getActivityLog(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const logs = await ticketService.getActivityLog(
      req.params.ticketId,
      req.user!._id,
      req.user!.role
    );

    res.json({
      success: true,
      message: "Activity log retrieved",
      data: { logs },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await ticketService.deleteTicket(req.params.ticketId);

    res.json({
      success: true,
      message: "Ticket deleted successfully",
      data: {},
    });
  } catch (err) {
    next(err);
  }
}
