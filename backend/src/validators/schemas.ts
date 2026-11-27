import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const ticketIdParamSchema = z
  .object({
    ticketId: objectIdSchema,
  })
  .strict();

export const requestIdParamSchema = z
  .object({
    requestId: objectIdSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(254, "Email too long")
      .transform((e) => e.toLowerCase()),
    password: z.string().min(1, "Password is required").max(128, "Password too long"),
  })
  .strict();

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be 100 characters or fewer"),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(254, "Email too long")
      .transform((e) => e.toLowerCase()),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be 72 characters or fewer")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number")
      .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role: z.enum(["student", "staff"], {
      errorMap: () => ({ message: "Role must be student or staff" }),
    }),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const createTicketSchema = z
  .object({
    subject: z
      .string()
      .trim()
      .min(1, "Subject is required")
      .max(200, "Subject must be 200 characters or fewer"),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(5000, "Description must be 5000 characters or fewer"),
    department: z.enum([
      "Academics",
      "Placement",
      "Finance",
      "Technical Support",
      "Administration",
    ]),
    category: z
      .string()
      .trim()
      .min(1, "Category is required")
      .max(100, "Category too long"),
    priority: z.enum(["Low", "Medium", "High", "Urgent"]).default("Medium"),
  })
  .strict();

export const assignTicketSchema = z
  .object({
    staffId: objectIdSchema,
  })
  .strict();

export const updateStatusSchema = z
  .object({
    status: z.enum(["New", "In Progress", "Awaiting Student", "Resolved", "Closed"]),
    resolutionSummary: z
      .string()
      .trim()
      .max(5000, "Resolution summary too long")
      .optional(),
  })
  .strict();

export const createMessageSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, "Message is required")
      .max(5000, "Message must be 5000 characters or fewer"),
  })
  .strict();

export const createReopenRequestSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, "Reason is required")
      .max(2000, "Reason must be 2000 characters or fewer"),
  })
  .strict();

export const reviewReopenRequestSchema = z
  .object({
    action: z.enum(["Approved", "Rejected"]),
    reviewComment: z.string().trim().max(2000, "Review comment too long").optional(),
  })
  .strict();

export const createFeedbackSchema = z
  .object({
    rating: z
      .number()
      .int("Rating must be an integer")
      .min(1, "Rating must be at least 1")
      .max(5, "Rating must be at most 5"),
    comment: z
      .string()
      .trim()
      .min(1, "Feedback comment is required")
      .max(2000, "Comment must be 2000 characters or fewer"),
  })
  .strict();

export const createStaffNoteSchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(1, "Note is required")
      .max(5000, "Note must be 5000 characters or fewer"),
  })
  .strict();

export const ticketListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z
      .enum(["New", "In Progress", "Awaiting Student", "Resolved", "Closed"])
      .optional(),
    department: z
      .enum([
        "Academics",
        "Placement",
        "Finance",
        "Technical Support",
        "Administration",
      ])
      .optional(),
    priority: z.enum(["Low", "Medium", "High", "Urgent"]).optional(),
    assignedTo: objectIdSchema.optional(),
    search: z.string().trim().max(100).optional(),
    unassigned: z.enum(["true", "false"]).optional(),
    unresolved: z.enum(["true", "false"]).optional(),
  })
  .strict();

export const basicPaginationQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
