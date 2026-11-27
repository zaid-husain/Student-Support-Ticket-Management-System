import { apiClient } from "./api";
import type {
  Ticket,
  Message,
  ReopenRequest,
  Feedback,
  ActivityLog,
  StaffNote,
  Pagination,
  PopulatedUser,
} from "../types";

export interface TicketFilters {
  page?: number;
  limit?: number;
  status?: string;
  department?: string;
  priority?: string;
  assignedTo?: string;
  search?: string;
  unassigned?: boolean;
  unresolved?: boolean;
}

export async function getTickets(
  filters: TicketFilters,
  signal?: AbortSignal
): Promise<{ tickets: Ticket[]; pagination: Pagination }> {
  const params: Record<string, string | number | boolean> = {};
  if (filters.page) params.page = filters.page;
  if (filters.limit) params.limit = filters.limit;
  if (filters.status) params.status = filters.status;
  if (filters.department) params.department = filters.department;
  if (filters.priority) params.priority = filters.priority;
  if (filters.assignedTo) params.assignedTo = filters.assignedTo;
  if (filters.search) params.search = filters.search;
  if (filters.unassigned) params.unassigned = "true";
  if (filters.unresolved) params.unresolved = "true";

  const res = await apiClient.get("/tickets", { params, signal });
  return res.data.data;
}

export async function getTicket(ticketId: string): Promise<Ticket> {
  const res = await apiClient.get(`/tickets/${ticketId}`);
  return res.data.data.ticket;
}

export async function createTicket(payload: {
  subject: string;
  description: string;
  department: string;
  category: string;
  priority: string;
}): Promise<Ticket> {
  const res = await apiClient.post("/tickets", payload);
  return res.data.data.ticket;
}

export async function assignTicket(
  ticketId: string,
  staffId: string
): Promise<Ticket> {
  const res = await apiClient.patch(`/tickets/${ticketId}/assign`, { staffId });
  return res.data.data.ticket;
}

export async function updateTicketStatus(
  ticketId: string,
  status: string,
  resolutionSummary?: string
): Promise<Ticket> {
  const res = await apiClient.patch(`/tickets/${ticketId}/status`, {
    status,
    ...(resolutionSummary !== undefined ? { resolutionSummary } : {}),
  });
  return res.data.data.ticket;
}

export async function getMessages(
  ticketId: string,
  page = 1,
  limit = 50
): Promise<{ messages: Message[]; pagination: Pagination }> {
  const res = await apiClient.get(`/tickets/${ticketId}/messages`, {
    params: { page, limit },
  });
  return res.data.data;
}

export async function sendMessage(
  ticketId: string,
  message: string
): Promise<{ message: Message; ticket: Ticket }> {
  const res = await apiClient.post(`/tickets/${ticketId}/messages`, { message });
  return res.data.data;
}

export async function getReopenRequests(
  ticketId: string
): Promise<ReopenRequest[]> {
  const res = await apiClient.get(`/tickets/${ticketId}/reopen-requests`);
  return res.data.data.requests;
}

export async function createReopenRequest(
  ticketId: string,
  reason: string
): Promise<ReopenRequest> {
  const res = await apiClient.post(`/tickets/${ticketId}/reopen-requests`, {
    reason,
  });
  return res.data.data.request;
}

export async function getAllReopenRequests(
  page = 1,
  limit = 20
): Promise<{ requests: ReopenRequest[]; pagination: Pagination }> {
  const res = await apiClient.get("/staff/reopen-requests", {
    params: { page, limit },
  });
  return res.data.data;
}

export async function reviewReopenRequest(
  requestId: string,
  action: "Approved" | "Rejected",
  reviewComment?: string
): Promise<ReopenRequest> {
  const res = await apiClient.patch(`/reopen-requests/${requestId}/review`, {
    action,
    ...(reviewComment ? { reviewComment } : {}),
  });
  return res.data.data.request;
}

export async function getFeedback(ticketId: string): Promise<Feedback | null> {
  const res = await apiClient.get(`/tickets/${ticketId}/feedback`);
  return res.data.data.feedback;
}

export async function submitFeedback(
  ticketId: string,
  rating: number,
  comment: string
): Promise<Feedback> {
  const res = await apiClient.post(`/tickets/${ticketId}/feedback`, {
    rating,
    comment,
  });
  return res.data.data.feedback;
}

export async function getActivityLogs(ticketId: string): Promise<ActivityLog[]> {
  const res = await apiClient.get(`/tickets/${ticketId}/activity`);
  return res.data.data.logs;
}

export async function getStaffNotes(ticketId: string): Promise<StaffNote[]> {
  const res = await apiClient.get(`/tickets/${ticketId}/notes`);
  return res.data.data.notes;
}

export async function addStaffNote(
  ticketId: string,
  note: string
): Promise<StaffNote> {
  const res = await apiClient.post(`/tickets/${ticketId}/notes`, { note });
  return res.data.data.note;
}

export async function getStaffUsers(): Promise<PopulatedUser[]> {
  const res = await apiClient.get("/staff/users");
  return res.data.data.users;
}

export async function getStudentDashboard(): Promise<{
  counts: Record<string, number>;
  recentTickets: Ticket[];
}> {
  const res = await apiClient.get("/tickets/dashboard/student");
  return res.data.data;
}

export async function getStaffDashboard(): Promise<{
  counts: Record<string, number>;
}> {
  const res = await apiClient.get("/staff/dashboard");
  return res.data.data;
}

export async function deleteTicket(ticketId: string): Promise<void> {
  await apiClient.delete(`/tickets/${ticketId}`);
}
