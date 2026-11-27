import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { User } from "../models/User";
import { Ticket } from "../models/Ticket";
import { Message } from "../models/Message";
import { Feedback } from "../models/Feedback";
import { ActivityLog } from "../models/ActivityLog";
import { connectDB } from "../config/db";

const SALT_ROUNDS = 12;

async function seed() {
  await connectDB();

  console.log("Seeding Student Support & Ticket Management System database...\n");

  const passwordStudent = await bcrypt.hash("Student@123", SALT_ROUNDS);
  const passwordStaff = await bcrypt.hash("Staff@123", SALT_ROUNDS);

  const student1 = await User.findOneAndUpdate(
    { email: "student1@example.com" },
    {
      name: "Alice Johnson",
      email: "student1@example.com",
      passwordHash: passwordStudent,
      role: "student",
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const student2 = await User.findOneAndUpdate(
    { email: "student2@example.com" },
    {
      name: "Bob Williams",
      email: "student2@example.com",
      passwordHash: passwordStudent,
      role: "student",
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const staff1 = await User.findOneAndUpdate(
    { email: "staff1@example.com" },
    {
      name: "Dr. Sarah Mitchell",
      email: "staff1@example.com",
      passwordHash: passwordStaff,
      role: "staff",
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const staff2 = await User.findOneAndUpdate(
    { email: "staff2@example.com" },
    {
      name: "Prof. James Anderson",
      email: "staff2@example.com",
      passwordHash: passwordStaff,
      role: "staff",
      isActive: true,
    },
    { upsert: true, new: true }
  );

  console.log("Users seeded.");

  async function upsertTicket(data: Record<string, unknown>) {
    return Ticket.findOneAndUpdate(
      { reference: data.reference },
      data,
      { upsert: true, new: true }
    );
  }

  const ticket1 = await upsertTicket({
    reference: "TKT-1001",
    subject: "Fee payment not updated after online transaction",
    description:
      "I made an online payment for semester fees on Nov 20th, but the portal still shows my fee as unpaid. Transaction ID: TXN20261120001. Please update the records as soon as possible since the late fee deadline is approaching.",
    studentId: student1!._id,
    department: "Finance",
    category: "Fee Payment",
    priority: "High",
    status: "New",
    assignedTo: null,
  });

  const ticket2 = await upsertTicket({
    reference: "TKT-1002",
    subject: "Examination result discrepancy in Data Structures",
    description:
      "My examination result for the Data Structures course (CS301) shows 42/100, but I believe there is an error. I completed all sections and my internal assessment was 38/40. I would like to request a re-evaluation of my answer sheet.",
    studentId: student1!._id,
    department: "Academics",
    category: "Examination",
    priority: "Medium",
    status: "In Progress",
    assignedTo: staff1!._id,
  });

  const ticket3 = await upsertTicket({
    reference: "TKT-1003",
    subject: "Campus placement registration form not accepting entries",
    description:
      "I am trying to register for the upcoming campus placement drive, but the registration form returns an error saying 'Invalid student ID' even though my ID is valid. The deadline is Nov 30th.",
    studentId: student2!._id,
    department: "Placement",
    category: "Registration",
    priority: "Urgent",
    status: "Awaiting Student",
    assignedTo: staff2!._id,
  });

  const ticket4 = await upsertTicket({
    reference: "TKT-1004",
    subject: "Cannot login to student portal after password reset",
    description:
      "After resetting my password through the forgot-password link, I am unable to log into the student portal. It says 'Invalid credentials' even though I am using the new password.",
    studentId: student2!._id,
    department: "Technical Support",
    category: "Login Issue",
    priority: "High",
    status: "Resolved",
    assignedTo: staff1!._id,
    resolutionSummary:
      "Cleared the authentication cache for the student account after password reset. Verified login works normally.",
    resolvedAt: new Date("2026-11-25T10:00:00Z"),
  });

  // Closed ticket WITHOUT feedback so evaluator can test feedback submission
  const ticket5 = await upsertTicket({
    reference: "TKT-1005",
    subject: "ID card replacement request due to damage",
    description:
      "My student ID card was damaged in the rain and is no longer scannable at the library or cafeteria turnstiles. I need a replacement ID card issued.",
    studentId: student1!._id,
    department: "Administration",
    category: "ID Card",
    priority: "Low",
    status: "Closed",
    assignedTo: staff2!._id,
    resolutionSummary:
      "A replacement ID card has been printed and is ready for pickup at the administration office (Room 102). The previous card was deactivated.",
    resolvedAt: new Date("2026-11-22T14:00:00Z"),
    closedAt: new Date("2026-11-23T09:00:00Z"),
  });

  // Closed ticket WITH feedback to demonstrate existing feedback
  const ticket6 = await upsertTicket({
    reference: "TKT-1006",
    subject: "Scholarship disbursement status inquiry",
    description:
      "My merit scholarship approval letter was issued last month, but the stipend has not yet reflected in my student finance ledger.",
    studentId: student2!._id,
    department: "Finance",
    category: "Scholarship",
    priority: "Medium",
    status: "Closed",
    assignedTo: staff1!._id,
    resolutionSummary:
      "Confirmed with the accounts department that the scholarship batch was processed and credited to your tuition ledger.",
    resolvedAt: new Date("2026-11-18T11:00:00Z"),
    closedAt: new Date("2026-11-19T16:00:00Z"),
  });

  console.log("Tickets seeded.");

  // Seed messages idempotently (only if ticket has no messages yet)
  async function seedMessagesIfEmpty(
    ticketId: mongoose.Types.ObjectId,
    messages: Array<{
      senderId: mongoose.Types.ObjectId;
      message: string;
      createdAt: Date;
    }>
  ) {
    const count = await Message.countDocuments({ ticketId });
    if (count === 0) {
      await Message.insertMany(
        messages.map((m) => ({
          ticketId,
          senderId: m.senderId,
          message: m.message,
          createdAt: m.createdAt,
        }))
      );
    }
  }

  await seedMessagesIfEmpty(ticket2!._id, [
    {
      senderId: student1!._id,
      message:
        "Hi, I submitted this request because my Data Structures exam result seems incorrect. Can you please look into it?",
      createdAt: new Date("2026-11-24T09:00:00Z"),
    },
    {
      senderId: staff1!._id,
      message:
        "Hello Alice, I have forwarded your re-evaluation request to the examination department. They will review your answer sheet within 3-5 working days.",
      createdAt: new Date("2026-11-24T10:30:00Z"),
    },
    {
      senderId: student1!._id,
      message: "Thank you, Dr. Mitchell. Please let me know once the review is complete.",
      createdAt: new Date("2026-11-24T11:00:00Z"),
    },
  ]);

  await seedMessagesIfEmpty(ticket3!._id, [
    {
      senderId: student2!._id,
      message: "The placement registration form keeps rejecting my student ID.",
      createdAt: new Date("2026-11-25T08:00:00Z"),
    },
    {
      senderId: staff2!._id,
      message:
        "Hi Bob, could you please reply with your full enrollment number (starting with 'EN') so I can verify your profile in the placement portal?",
      createdAt: new Date("2026-11-25T09:30:00Z"),
    },
  ]);

  await seedMessagesIfEmpty(ticket4!._id, [
    {
      senderId: student2!._id,
      message: "I cannot log in after resetting my password.",
      createdAt: new Date("2026-11-24T14:00:00Z"),
    },
    {
      senderId: staff1!._id,
      message:
        "I cleared the stale authentication cache on your account. Please try signing in again.",
      createdAt: new Date("2026-11-24T15:00:00Z"),
    },
    {
      senderId: student2!._id,
      message: "It works now. Thank you!",
      createdAt: new Date("2026-11-24T15:30:00Z"),
    },
  ]);

  await seedMessagesIfEmpty(ticket5!._id, [
    {
      senderId: student1!._id,
      message: "My ID card was damaged by rain and no longer scans.",
      createdAt: new Date("2026-11-20T10:00:00Z"),
    },
    {
      senderId: staff2!._id,
      message:
        "A replacement ID card has been printed and is ready for pickup at Room 102.",
      createdAt: new Date("2026-11-20T11:00:00Z"),
    },
  ]);

  await seedMessagesIfEmpty(ticket6!._id, [
    {
      senderId: student2!._id,
      message: "Checking when my approved merit scholarship will reflect in my ledger.",
      createdAt: new Date("2026-11-17T09:00:00Z"),
    },
    {
      senderId: staff1!._id,
      message: "The scholarship credit has been posted to your tuition ledger.",
      createdAt: new Date("2026-11-18T11:00:00Z"),
    },
  ]);

  console.log("Messages seeded.");

  // Seed feedback ONLY for ticket6 (leaving ticket5 closed without feedback)
  await Feedback.findOneAndUpdate(
    { ticketId: ticket6!._id },
    {
      ticketId: ticket6!._id,
      studentId: student2!._id,
      rating: 5,
      comment: "Very helpful and prompt resolution from the finance support team.",
    },
    { upsert: true, new: true }
  );

  // Seed initial activity logs if missing
  for (const t of [ticket1, ticket2, ticket3, ticket4, ticket5, ticket6]) {
    const existingLog = await ActivityLog.findOne({ ticketId: t!._id }).lean();
    if (!existingLog) {
      await ActivityLog.create({
        ticketId: t!._id,
        performedBy: t!.studentId,
        action: "TICKET_CREATED",
        newValue: { reference: t!.reference, status: "New" },
      });
    }
  }

  console.log("Feedback & activity logs seeded.\n");
  console.log("Demo Accounts:");
  console.log("  Student 1: student1@example.com / Student@123");
  console.log("  Student 2: student2@example.com / Student@123");
  console.log("  Staff 1:   staff1@example.com   / Staff@123");
  console.log("  Staff 2:   staff2@example.com   / Staff@123");

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
