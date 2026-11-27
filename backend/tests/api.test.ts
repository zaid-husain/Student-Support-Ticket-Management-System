import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import bcrypt from "bcrypt";
import type { Express } from "express";

let replSet: MongoMemoryReplSet;
let app: Express;

let student1Id: string;
let student2Id: string;
let staff1Id: string;
let staff2Id: string;

async function loginAs(email: string, password: string) {
  const res = await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send({ email, password });
  expect(res.status).toBe(200);
  const cookies = res.headers["set-cookie"] as unknown as string[];
  const csrfToken = res.body.data.csrfToken as string;
  return { cookies, csrfToken, user: res.body.data.user };
}

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.SESSION_TTL_HOURS = "24";
  process.env.APP_ORIGIN = "http://localhost:5173";
  process.env.LOG_LEVEL = "silent";

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const uri = replSet.getUri();
  process.env.MONGO_URI = uri;

  await mongoose.connect(uri);

  // Import app and models after MONGO_URI is set
  const appMod = await import("../src/app");
  app = appMod.default;

  const { User } = await import("../src/models/User");
  const { Session } = await import("../src/models/Session");
  const { Ticket } = await import("../src/models/Ticket");
  const { Message } = await import("../src/models/Message");
  const { Feedback } = await import("../src/models/Feedback");
  const { ReopenRequest } = await import("../src/models/ReopenRequest");
  const { ActivityLog } = await import("../src/models/ActivityLog");
  const { StaffNote } = await import("../src/models/StaffNote");

  // Ensure all collections and unique/partial indexes are created before transactions
  await Promise.all([
    User.init(),
    Session.init(),
    Ticket.init(),
    Message.init(),
    Feedback.init(),
    ReopenRequest.init(),
    ActivityLog.init(),
    StaffNote.init(),
  ]);

  const studentHash = await bcrypt.hash("Student@123", 10);
  const staffHash = await bcrypt.hash("Staff@123", 10);

  const [s1, s2, st1, st2] = await User.create([
    {
      name: "Alice Johnson",
      email: "student1@example.com",
      passwordHash: studentHash,
      role: "student",
    },
    {
      name: "Bob Williams",
      email: "student2@example.com",
      passwordHash: studentHash,
      role: "student",
    },
    {
      name: "Dr. Sarah Mitchell",
      email: "staff1@example.com",
      passwordHash: staffHash,
      role: "staff",
    },
    {
      name: "Prof. James Anderson",
      email: "staff2@example.com",
      passwordHash: staffHash,
      role: "staff",
    },
  ]);

  student1Id = s1._id.toString();
  student2Id = s2._id.toString();
  staff1Id = st1._id.toString();
  staff2Id = st2._id.toString();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

describe("Authentication & Session Security", () => {
  it("allows valid student and staff login and restores session", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");
    expect(s1.user.role).toBe("student");
    expect(s1.user.passwordHash).toBeUndefined();

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", s1.cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("student1@example.com");

    const st1 = await loginAs("staff1@example.com", "Staff@123");
    expect(st1.user.role).toBe("staff");
  });

  it("rejects invalid email and wrong password", async () => {
    const badPass = await request(app)
      .post("/api/auth/login")
      .send({ email: "student1@example.com", password: "WrongPassword" });
    expect(badPass.status).toBe(401);

    const badEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "Student@123" });
    expect(badEmail.status).toBe(401);
  });

  it("rejects unauthenticated access to protected endpoints", async () => {
    const res = await request(app).get("/api/tickets");
    expect(res.status).toBe(401);
  });

  it("revokes session on logout and rejects reused cookie", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(app)
      .get("/api/auth/me")
      .set("Cookie", s1.cookies);
    expect(meAfterLogout.status).toBe(401);
  });

  it("rejects mutations missing or having invalid CSRF tokens", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");

    const noCsrf = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .send({
        subject: "Test",
        description: "Test desc",
        department: "Finance",
        category: "Fee Payment",
        priority: "Medium",
      });
    expect(noCsrf.status).toBe(403);

    const badCsrf = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", "invalid-token")
      .send({
        subject: "Test",
        description: "Test desc",
        department: "Finance",
        category: "Fee Payment",
        priority: "Medium",
      });
    expect(badCsrf.status).toBe(403);
  });

  it("rejects expired sessions", async () => {
    const { Session } = await import("../src/models/Session");
    const { generateToken, hashToken } = await import("../src/utils/crypto");
    const expiredToken = generateToken();
    await Session.create({
      userId: student1Id,
      tokenHash: hashToken(expiredToken),
      csrfTokenHash: hashToken("csrf"),
      expiresAt: new Date(Date.now() - 60000),
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", [`ticket_session=${expiredToken}`]);
    expect(res.status).toBe(401);
  });
});

describe("Authorization, Validation, and Ticket Lifecycle", () => {
  let student1TicketId: string;

  it("rejects missing fields, invalid priority, and mass assignment", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");

    const missing = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ subject: "" });
    expect(missing.status).toBe(400);

    const badPriority = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({
        subject: "Bad priority",
        description: "Desc",
        department: "Finance",
        category: "Fee Payment",
        priority: "Critical",
      });
    expect(badPriority.status).toBe(400);

    const massAssign = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({
        subject: "Override attempt",
        description: "Desc",
        department: "Finance",
        category: "Fee Payment",
        priority: "Medium",
        status: "Closed",
        assignedTo: staff1Id,
      });
    expect(massAssign.status).toBe(400);
  });

  it("creates a ticket with New status, TKT- reference, and null assignee", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");

    const res = await request(app)
      .post("/api/tickets")
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({
        subject: "Tuition fee receipt mismatch",
        description: "Receipt shows old semester balance.",
        department: "Finance",
        category: "Fee Payment",
        priority: "High",
      });

    expect(res.status).toBe(201);
    const t = res.body.data.ticket;
    expect(t.status).toBe("New");
    expect(t.assignedTo).toBeNull();
    expect(t.reference).toMatch(/^TKT-[A-Z0-9]{8}$/);
    student1TicketId = t._id;
  });

  it("prevents student from accessing another student's ticket, messages, feedback, or staff APIs", async () => {
    const s2 = await loginAs("student2@example.com", "Student@123");

    const getTicket = await request(app)
      .get(`/api/tickets/${student1TicketId}`)
      .set("Cookie", s2.cookies);
    expect(getTicket.status).toBe(403);

    const getMsgs = await request(app)
      .get(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", s2.cookies);
    expect(getMsgs.status).toBe(403);

    const postMsg = await request(app)
      .post(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", s2.cookies)
      .set("x-csrf-token", s2.csrfToken)
      .send({ message: "Sneaky reply" });
    expect(postMsg.status).toBe(403);

    const getFeedback = await request(app)
      .get(`/api/tickets/${student1TicketId}/feedback`)
      .set("Cookie", s2.cookies);
    expect(getFeedback.status).toBe(403);

    const staffUsers = await request(app)
      .get("/api/staff/users")
      .set("Cookie", s2.cookies);
    expect(staffUsers.status).toBe(403);

    const assign = await request(app)
      .patch(`/api/tickets/${student1TicketId}/assign`)
      .set("Cookie", s2.cookies)
      .set("x-csrf-token", s2.csrfToken)
      .send({ staffId: staff1Id });
    expect(assign.status).toBe(403);

    const statusUpdate = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", s2.cookies)
      .set("x-csrf-token", s2.csrfToken)
      .send({ status: "Closed" });
    expect(statusUpdate.status).toBe(403);

    const staffNotes = await request(app)
      .get(`/api/tickets/${student1TicketId}/notes`)
      .set("Cookie", s2.cookies);
    expect(staffNotes.status).toBe(403);
  });

  it("returns 404 for nonexistent ticket", async () => {
    const s1 = await loginAs("student1@example.com", "Student@123");
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/tickets/${fakeId}`)
      .set("Cookie", s1.cookies);
    expect(res.status).toBe(404);
  });

  it("enforces workflow rules: assignment before In Progress, no New->Closed, no assign to student", async () => {
    const st1 = await loginAs("staff1@example.com", "Staff@123");

    // Unassigned -> In Progress fails
    const unassignedMove = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "In Progress" });
    expect(unassignedMove.status).toBe(400);

    // New -> Closed fails
    const directClose = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Closed" });
    expect(directClose.status).toBe(400);

    // Assign to student fails
    const assignStudent = await request(app)
      .patch(`/api/tickets/${student1TicketId}/assign`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ staffId: student1Id });
    expect(assignStudent.status).toBe(400);

    // Assign to valid staff succeeds
    const assignStaff = await request(app)
      .patch(`/api/tickets/${student1TicketId}/assign`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ staffId: staff1Id });
    expect(assignStaff.status).toBe(200);

    // Now move to In Progress succeeds
    const toInProgress = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "In Progress" });
    expect(toInProgress.status).toBe(200);
    expect(toInProgress.body.data.ticket.status).toBe("In Progress");
  });

  it("handles Awaiting Student auto-transition for student reply only", async () => {
    const st1 = await loginAs("staff1@example.com", "Staff@123");
    const s1 = await loginAs("student1@example.com", "Student@123");

    // Move to Awaiting Student
    const awaitRes = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Awaiting Student" });
    expect(awaitRes.status).toBe(200);

    // Staff reply does NOT auto-transition
    const staffReply = await request(app)
      .post(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ message: "Please attach your receipt number." });
    expect(staffReply.status).toBe(201);
    expect(staffReply.body.data.ticket.status).toBe("Awaiting Student");

    // Student reply auto-transitions Awaiting Student -> In Progress
    const studentReply = await request(app)
      .post(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ message: "My receipt number is REC-9988." });
    expect(studentReply.status).toBe(201);
    expect(studentReply.body.data.ticket.status).toBe("In Progress");
  });

  it("enforces resolution summary, blocks replies on Resolved/Closed, and handles reopening & feedback", async () => {
    const st1 = await loginAs("staff1@example.com", "Staff@123");
    const st2 = await loginAs("staff2@example.com", "Staff@123");
    const s1 = await loginAs("student1@example.com", "Student@123");
    const s2 = await loginAs("student2@example.com", "Student@123");

    // Empty resolution summary rejected
    const emptyResolve = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Resolved", resolutionSummary: "   " });
    expect(emptyResolve.status).toBe(400);

    // Valid resolve
    const resolveRes = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({
        status: "Resolved",
        resolutionSummary: "Ledger updated with receipt REC-9988.",
      });
    expect(resolveRes.status).toBe(200);

    // Normal reply rejected on Resolved ticket
    const replyResolved = await request(app)
      .post(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ message: "One more thing" });
    expect(replyResolved.status).toBe(400);

    // Feedback before closure rejected
    const earlyFeedback = await request(app)
      .post(`/api/tickets/${student1TicketId}/feedback`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ rating: 5, comment: "Great!" });
    expect(earlyFeedback.status).toBe(400);

    // Empty reopen reason rejected
    const emptyReopen = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ reason: "  " });
    expect(emptyReopen.status).toBe(400);

    // Another student cannot reopen
    const otherReopen = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s2.cookies)
      .set("x-csrf-token", s2.csrfToken)
      .send({ reason: "Not mine" });
    expect(otherReopen.status).toBe(403);

    // Student requests reopen
    const reopenReq1 = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ reason: "Balance still shows pending on mobile view." });
    expect(reopenReq1.status).toBe(201);
    const reqId1 = reopenReq1.body.data.request._id;

    // Duplicate pending reopen rejected
    const dupReopen = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ reason: "Second request" });
    expect(dupReopen.status).toBe(409);

    // Cannot close while reopen request is pending
    const closeWhilePending = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Closed" });
    expect(closeWhilePending.status).toBe(400);

    // Staff rejects reopen -> remains Resolved
    const rejectReopen = await request(app)
      .patch(`/api/reopen-requests/${reqId1}/review`)
      .set("Cookie", st2.cookies)
      .set("x-csrf-token", st2.csrfToken)
      .send({ action: "Rejected", reviewComment: "Verified cache refresh solves it." });
    expect(rejectReopen.status).toBe(200);

    // Student submits another reopen request -> Staff approves -> In Progress
    const reopenReq2 = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ reason: "Still broken after cache refresh." });
    expect(reopenReq2.status).toBe(201);
    const reqId2 = reopenReq2.body.data.request._id;

    const approveReopen = await request(app)
      .patch(`/api/reopen-requests/${reqId2}/review`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ action: "Approved", reviewComment: "Investigating further." });
    expect(approveReopen.status).toBe(200);

    const ticketAfterApprove = await request(app)
      .get(`/api/tickets/${student1TicketId}`)
      .set("Cookie", s1.cookies);
    expect(ticketAfterApprove.body.data.ticket.status).toBe("In Progress");

    // Staff adds private note (invisible to student)
    const addNote = await request(app)
      .post(`/api/tickets/${student1TicketId}/notes`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ note: "Internal audit check required on gateway." });
    expect(addNote.status).toBe(201);

    const getNotes = await request(app)
      .get(`/api/tickets/${student1TicketId}/notes`)
      .set("Cookie", st1.cookies);
    expect(getNotes.status).toBe(200);
    expect(getNotes.body.data.notes.length).toBe(1);

    // Re-resolve and Close
    await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Resolved", resolutionSummary: "Gateway sync completed." });

    const closeRes = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "Closed" });
    expect(closeRes.status).toBe(200);

    // Closed ticket rejects replies, status changes, and reopening
    const replyClosed = await request(app)
      .post(`/api/tickets/${student1TicketId}/messages`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ message: "Reply after close" });
    expect(replyClosed.status).toBe(400);

    const statusAfterClose = await request(app)
      .patch(`/api/tickets/${student1TicketId}/status`)
      .set("Cookie", st1.cookies)
      .set("x-csrf-token", st1.csrfToken)
      .send({ status: "In Progress" });
    expect(statusAfterClose.status).toBe(400);

    const reopenClosed = await request(app)
      .post(`/api/tickets/${student1TicketId}/reopen-requests`)
      .set("Cookie", s1.cookies)
      .set("x-csrf-token", s1.csrfToken)
      .send({ reason: "Reopen closed" });
    expect(reopenClosed.status).toBe(400);

    // Concurrent feedback submissions: only 1 succeeds, duplicates return 409
    const [fb1, fb2] = await Promise.all([
      request(app)
        .post(`/api/tickets/${student1TicketId}/feedback`)
        .set("Cookie", s1.cookies)
        .set("x-csrf-token", s1.csrfToken)
        .send({ rating: 5, comment: "Resolved completely!" }),
      request(app)
        .post(`/api/tickets/${student1TicketId}/feedback`)
        .set("Cookie", s1.cookies)
        .set("x-csrf-token", s1.csrfToken)
        .send({ rating: 4, comment: "Duplicate attempt!" }),
    ]);

    const statuses = [fb1.status, fb2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Verify activity log recorded lifecycle
    const activityRes = await request(app)
      .get(`/api/tickets/${student1TicketId}/activity`)
      .set("Cookie", s1.cookies);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data.logs.length).toBeGreaterThan(3);
  });
});
