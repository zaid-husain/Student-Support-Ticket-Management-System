export const TICKET_STATUSES = [
  "New",
  "In Progress",
  "Awaiting Student",
  "Resolved",
  "Closed",
] as const;

export const TICKET_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;

export const DEPARTMENTS = [
  "Academics",
  "Placement",
  "Finance",
  "Technical Support",
  "Administration",
] as const;

export const CATEGORIES: Record<string, string[]> = {
  Academics: ["Examination", "Attendance", "Results", "Course Material"],
  Placement: ["Registration", "Interview", "Application Status"],
  Finance: ["Fee Payment", "Refund", "Scholarship"],
  "Technical Support": ["Login Issue", "Portal Error", "Account Access"],
  Administration: ["Documents", "ID Card", "General Request"],
};

export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  New: ["In Progress"],
  "In Progress": ["Awaiting Student", "Resolved"],
  "Awaiting Student": ["In Progress", "Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};

export const STATUS_COLORS: Record<string, string> = {
  New: "blue",
  "In Progress": "indigo",
  "Awaiting Student": "amber",
  Resolved: "green",
  Closed: "gray",
};

export const SESSION_COOKIE_NAME = "ticket_session";
export const CSRF_HEADER_NAME = "x-csrf-token";
