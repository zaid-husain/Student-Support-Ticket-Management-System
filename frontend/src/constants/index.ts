import type { Department, TicketPriority, TicketStatus } from "../types";

export const DEPARTMENTS: Department[] = [
  "Academics",
  "Placement",
  "Finance",
  "Technical Support",
  "Administration",
];

export const CATEGORIES: Record<Department, string[]> = {
  Academics: ["Examination", "Attendance", "Results", "Course Material"],
  Placement: ["Registration", "Interview", "Application Status"],
  Finance: ["Fee Payment", "Refund", "Scholarship"],
  "Technical Support": ["Login Issue", "Portal Error", "Account Access"],
  Administration: ["Documents", "ID Card", "General Request"],
};

export const PRIORITIES: TicketPriority[] = ["Low", "Medium", "High", "Urgent"];

export const STATUSES: TicketStatus[] = [
  "New",
  "In Progress",
  "Awaiting Student",
  "Resolved",
  "Closed",
];

export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  New: ["In Progress"],
  "In Progress": ["Awaiting Student", "Resolved"],
  "Awaiting Student": ["In Progress", "Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};

export const STATUS_STYLES: Record<TicketStatus, string> = {
  New: "bg-blue-50 text-blue-700 border-blue-200",
  "In Progress": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Awaiting Student": "bg-amber-50 text-amber-800 border-amber-200",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Closed: "bg-slate-100 text-slate-700 border-slate-300",
};

export const PRIORITY_STYLES: Record<TicketPriority, string> = {
  Low: "bg-slate-100 text-slate-700 border-slate-200",
  Medium: "bg-blue-50 text-blue-700 border-blue-200",
  High: "bg-orange-50 text-orange-700 border-orange-200",
  Urgent: "bg-red-50 text-red-700 border-red-200",
};
