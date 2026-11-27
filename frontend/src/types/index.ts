export type UserRole = "student" | "staff";

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
}

export type TicketStatus =
  | "New"
  | "In Progress"
  | "Awaiting Student"
  | "Resolved"
  | "Closed";

export type TicketPriority = "Low" | "Medium" | "High" | "Urgent";

export type Department =
  | "Academics"
  | "Placement"
  | "Finance"
  | "Technical Support"
  | "Administration";

export interface PopulatedUser {
  _id: string;
  name: string;
  email: string;
  role?: UserRole;
}

export interface Ticket {
  _id: string;
  reference: string;
  subject: string;
  description?: string;
  studentId: PopulatedUser | string;
  department: Department;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: PopulatedUser | null;
  resolutionSummary: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  _id: string;
  ticketId: string;
  senderId: PopulatedUser;
  message: string;
  createdAt: string;
}

export interface ReopenRequest {
  _id: string;
  ticketId: string | { _id: string; reference: string; subject: string; status: TicketStatus };
  requestedBy: PopulatedUser;
  reason: string;
  requestStatus: "Pending" | "Approved" | "Rejected";
  reviewedBy: PopulatedUser | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface Feedback {
  _id: string;
  ticketId: string;
  studentId: PopulatedUser;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ActivityLog {
  _id: string;
  ticketId: string;
  performedBy: PopulatedUser;
  action: string;
  oldValue: unknown;
  newValue: unknown;
  createdAt: string;
}

export interface StaffNote {
  _id: string;
  ticketId: string;
  authorId: PopulatedUser;
  note: string;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}
