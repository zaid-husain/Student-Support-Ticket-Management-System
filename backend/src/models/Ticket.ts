import { Schema, model, Document, Types } from "mongoose";

export type TicketStatus =
  | "New"
  | "In Progress"
  | "Awaiting Student"
  | "Resolved"
  | "Closed";

export type TicketPriority = "Low" | "Medium" | "High" | "Urgent";

export const TICKET_STATUSES: TicketStatus[] = [
  "New",
  "In Progress",
  "Awaiting Student",
  "Resolved",
  "Closed",
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  "Low",
  "Medium",
  "High",
  "Urgent",
];

export const DEPARTMENTS = [
  "Academics",
  "Placement",
  "Finance",
  "Technical Support",
  "Administration",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const CATEGORIES: Record<Department, string[]> = {
  Academics: ["Examination", "Attendance", "Results", "Course Material"],
  Placement: ["Registration", "Interview", "Application Status"],
  Finance: ["Fee Payment", "Refund", "Scholarship"],
  "Technical Support": ["Login Issue", "Portal Error", "Account Access"],
  Administration: ["Documents", "ID Card", "General Request"],
};

export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  New: ["In Progress"],
  "In Progress": ["Awaiting Student", "Resolved"],
  "Awaiting Student": ["In Progress", "Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};

export interface ITicket extends Document {
  _id: Types.ObjectId;
  reference: string;
  subject: string;
  description: string;
  studentId: Types.ObjectId;
  department: Department;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: Types.ObjectId | null;
  resolutionSummary: string | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    reference: { type: String, required: true, unique: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    department: {
      type: String,
      enum: DEPARTMENTS,
      required: true,
    },
    category: { type: String, required: true },
    priority: {
      type: String,
      enum: TICKET_PRIORITIES,
      required: true,
      default: "Medium",
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: "New",
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolutionSummary: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true, optimisticConcurrency: true }
);

// Performance indexes
ticketSchema.index({ studentId: 1, updatedAt: -1 });
ticketSchema.index({ status: 1, updatedAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1, updatedAt: -1 });
ticketSchema.index({ department: 1, status: 1 });
ticketSchema.index({ priority: 1, updatedAt: -1 });

export const Ticket = model<ITicket>("Ticket", ticketSchema);
