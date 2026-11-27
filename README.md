# Student Support & Ticket Management System

A full-stack, role-based support request and ticket management platform built for educational institutions. Students can raise support tickets across departments, communicate with staff, request reopening of resolved tickets, and submit post-closure feedback. Staff can manage all tickets, assign ownership, transition ticket statuses along a strictly enforced lifecycle, review reopening requests, and record private internal notes.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Axios, Lucide React, React Hot Toast |
| **Backend** | Node.js, Express, TypeScript (strict), Helmet, Cookie Parser, Express Rate Limit, Pino, Zod |
| **Database** | MongoDB + Mongoose (with transactions & optimistic concurrency control) |
| **Authentication** | Email/password with bcrypt (cost factor 12), opaque random session tokens (SHA-256 hashed in MongoDB), HttpOnly cookies, session-bound CSRF tokens |
| **Testing** | Vitest, Supertest, MongoDB Memory Server (replica set) |

---

## Architecture Overview

```text
React Frontend (Vite / SPA)
        │  Same-origin /api proxy + HttpOnly session cookie + X-CSRF-Token header
        ▼
Express REST API
        ├── Helmet, CORS allowlist, Rate Limiting, Origin & Content-Type checks
        ├── Authentication (requireAuth) & CSRF (requireCsrf) & RBAC (requireRole)
        ├── Zod Request Validation (body, params, query; strict schemas)
        ├── Controllers (thin HTTP mapping)
        ├── Services (centralized ticket lifecycle, transactions, concurrency guards)
        └── Mongoose Models ──► MongoDB (Replica Set / Atlas)
```

---

## Database Design & Indexes

1. **Users (`users`)**: `name`, `email` (unique, normalized lowercase), `passwordHash` (`select: false` & stripped from `toJSON`), `role` (`"student" | "staff"`), `isActive`, timestamps.
2. **Sessions (`sessions`)**: `userId`, `tokenHash` (unique SHA-256), `csrfTokenHash` (SHA-256), `expiresAt` (TTL index + explicit query validation).
3. **Tickets (`tickets`)**: `reference` (unique `TKT-XXXXXXXX`), `subject`, `description`, `studentId`, `department`, `category`, `priority`, `status`, `assignedTo`, `resolutionSummary`, `resolvedAt`, `closedAt`, timestamps, `__v` optimistic concurrency.
   - Compound indexes: `{ studentId: 1, updatedAt: -1 }`, `{ status: 1, updatedAt: -1 }`, `{ assignedTo: 1, status: 1, updatedAt: -1 }`, `{ department: 1, status: 1 }`, `{ priority: 1, updatedAt: -1 }`.
4. **Messages (`messages`)**: `ticketId`, `senderId`, `message`, `createdAt`. Index: `{ ticketId: 1, createdAt: -1 }`.
5. **ReopenRequests (`reopenrequests`)**: `ticketId`, `requestedBy`, `reason`, `requestStatus` (`Pending | Approved | Rejected`), `reviewedBy`, `reviewComment`, `reviewedAt`, `createdAt`.
   - Partial unique index on `{ ticketId: 1 }` where `requestStatus === "Pending"` to guarantee at most one pending reopening request per ticket.
6. **Feedback (`feedbacks`)**: `ticketId` (unique index ensuring one feedback per ticket), `studentId`, `rating` (1–5), `comment`, `createdAt`.
7. **ActivityLogs (`activitylogs`)**: `ticketId`, `performedBy`, `action`, `oldValue`, `newValue`, `createdAt`. Index: `{ ticketId: 1, createdAt: -1 }`.
8. **StaffNotes (`staffnotes`)**: `ticketId`, `authorId`, `note`, `createdAt`. Strictly separated from student-accessible collections and endpoints.

---

## Ticket Lifecycle & Business Rules

```text
New ──(assigned staff required)──► In Progress ◄──(student reply)── Awaiting Student
                                       │                                  │
                                       └──────────(summary required)──────┴──► Resolved ──► Closed
                                                                                  ▲            │
                                                    (staff approves reopen) ──────┴────────────┘ (final)
```

Enforced strictly at the backend service/transaction layer:
- New tickets always start in `New` with `assignedTo: null` and a unique `TKT-` reference.
- Tickets must be assigned to an active `staff` account before transitioning to `In Progress`.
- Assigning tickets to `student` accounts is rejected.
- Student replies on `Awaiting Student` tickets atomically save the message and transition the ticket to `In Progress`; staff replies do not trigger this transition.
- Transitioning to `Resolved` requires a non-empty `resolutionSummary`.
- `Resolved` and `Closed` tickets reject normal conversation messages.
- Only the ticket owner can request reopening of a `Resolved` ticket with a mandatory reason; `Closed` tickets cannot be closed while a reopening request is `Pending`, and `Closed` tickets cannot be reopened.
- Only the ticket owner can submit rating (1–5) and feedback once after the ticket is `Closed` (enforced by transaction + unique database index).

---

## Security Measures

- **Password Security**: `bcrypt` hashing (12 rounds), normalized emails, 72-byte password check, password hashes excluded from projections and JSON serialization.
- **Opaque Cookie Sessions**: Cryptographically random 32-byte tokens stored as SHA-256 hashes in MongoDB; raw token stored in `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); session rotated on login and revoked on logout.
- **CSRF & Origin Hardening**: Session-bound CSRF tokens verified with `crypto.timingSafeEqual` on all authenticated mutations (`POST`, `PATCH`), strict `Origin` validation, and `Content-Type: application/json` enforcement.
- **RBAC & IDOR Prevention**: `requireAuth`, `requireRole`, and service-level ownership verification (`studentId === req.user._id`) on tickets, messages, reopening requests, feedback, and activity logs; `403` on cross-student access and `404` on nonexistent resources.
- **Input & Mass Assignment Protection**: Strict Zod schemas (`.strict()`) on body, URL params, and query parameters; explicit field mapping instead of spreading `req.body`.
- **Rate Limiting & Headers**: `helmet`, `express-rate-limit` on login, general API, ticket creation, and message endpoints, `Cache-Control: no-store`, and Pino log redaction of cookies, CSRF tokens, and passwords.

---

## Implemented Features

### Mandatory
- Email/password login, session persistence across page refreshes, role-based redirect, and secure logout.
- Student ticket creation (subject, description, department, category, priority), student ticket listing, and ticket detail view.
- Staff ticket queue with all student tickets, student details, assignment to self or other active staff, status transitions, resolution summaries, and closure confirmation.
- Full conversation thread with status restrictions and automatic `Awaiting Student` → `In Progress` transition on student reply.
- Controlled reopening request and staff approval/rejection workflow.
- One-time student rating & feedback after ticket closure.

### Bonus Features
- **Ticket Filters & Search**: Server-side search by reference/subject and filtering by status, department, priority, assignee, unassigned, and unresolved tickets (with 300ms debounced search).
- **Dashboard Analytics**: Role-specific summary counts for Student and Staff dashboards with clickable filter links.
- **Ticket Activity History**: Chronological audit trail of ticket lifecycle actions.
- **Private Staff Notes**: Internal staff-only notes endpoint and tab completely inaccessible to students.
- **Automated Integration Tests**: Comprehensive Vitest + Supertest suite backed by `MongoMemoryReplSet`.

---

## Local Setup Instructions

### Prerequisites
- Node.js 18+ (tested with Node v22.14.0)
- MongoDB connection string supporting transactions (MongoDB Atlas or a local MongoDB replica set)

### 1. Install Dependencies
From the repository root (`ticket-management`):
```bash
npm install
```
Or install workspaces individually:
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment Configuration
Create `backend/.env` based on `backend/.env.example`:
```env
NODE_ENV=development
PORT=5000
MONGO_URI=your_mongodb_replica_set_or_atlas_uri
APP_ORIGIN=http://localhost:5173
SESSION_TTL_HOURS=24
LOG_LEVEL=info
```

Optionally create `frontend/.env` based on `frontend/.env.example`:
```env
VITE_API_BASE_URL=/api
VITE_ENABLE_DEMO_LOGIN=true
```

### 3. Seed Demo Data
```bash
npm run seed
```

### 4. Run in Development
```bash
npm run dev
```
- Frontend: `http://localhost:5173` (proxies `/api/*` to `http://localhost:5000`)
- Backend: `http://localhost:5000`

### 5. Run Tests & Production Builds
```bash
npm test
npm run build
```

---

## Demo Login Credentials

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Student 1 | Alice Johnson | `student1@example.com` | `Student@123` |
| Student 2 | Bob Williams | `student2@example.com` | `Student@123` |
| Staff 1 | Dr. Sarah Mitchell | `staff1@example.com` | `Staff@123` |
| Staff 2 | Prof. James Anderson | `staff2@example.com` | `Staff@123` |

Seeded tickets (`TKT-1001` through `TKT-1006`) span `New` (unassigned), `In Progress`, `Awaiting Student`, `Resolved`, and `Closed` (including `TKT-1005` closed without feedback so evaluators can immediately test feedback submission).

---

## API Endpoints

- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`
- **Tickets**: `POST /api/tickets`, `GET /api/tickets`, `GET /api/tickets/:ticketId`, `PATCH /api/tickets/:ticketId/assign`, `PATCH /api/tickets/:ticketId/status`
- **Messages**: `GET /api/tickets/:ticketId/messages`, `POST /api/tickets/:ticketId/messages`
- **Reopening**: `POST /api/tickets/:ticketId/reopen-requests`, `GET /api/tickets/:ticketId/reopen-requests`, `GET /api/staff/reopen-requests`, `PATCH /api/reopen-requests/:requestId/review`
- **Feedback**: `POST /api/tickets/:ticketId/feedback`, `GET /api/tickets/:ticketId/feedback`
- **Activity & Staff Notes**: `GET /api/tickets/:ticketId/activity`, `GET /api/tickets/:ticketId/notes` (staff only), `POST /api/tickets/:ticketId/notes` (staff only)
- **Staff & Dashboards**: `GET /api/staff/users`, `GET /api/staff/dashboard`, `GET /api/tickets/dashboard/student`
- **Health**: `GET /health`, `GET /ready`

---

## Key Technical Decisions & Assumptions

1. **Categories per Department**: Since the assignment lists departments without fixed categories, curated department-specific categories are enforced on both frontend and backend (`Academics`, `Placement`, `Finance`, `Technical Support`, `Administration`).
2. **Reopening Workflow**: Modeled via a dedicated `ReopenRequest` collection requiring staff approval/rejection (`Approved` transitions `Resolved` → `In Progress` and preserves the prior resolution in `ActivityLog`; `Rejected` keeps the ticket `Resolved`). Closing is blocked while a reopening request is `Pending`.
3. **Staff Permissions**: Any authenticated staff member can view, assign, respond to, resolve, and close tickets to avoid deadlocks when an assigned staff member is unavailable.
4. **Transactions**: Dependent multi-document updates use MongoDB transactions (`withTransaction`) + optimistic concurrency version checks (`__v`), requiring MongoDB Atlas or a local replica set.
5. **No Unnecessary Complexity**: Avoided Redis, WebSockets, GraphQL, or microservices as they are unnecessary for an institutional support desk at this scale.

---

## Known Limitations

- **Deployment / External MongoDB**: Live cloud deployment and seeding against an external MongoDB Atlas cluster depend on providing a `MONGO_URI` in `backend/.env`; automated integration tests run locally against an isolated `MongoMemoryReplSet` instance.
- **Attachments & Notifications**: File uploads and email/push notifications are out of scope for this assessment.