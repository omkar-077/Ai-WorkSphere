# WorkSphere AI – REST API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: `Authorization: Bearer <JWT>` (required for all endpoints unless marked **Public**).

---

## Health
- `GET /health` (**Public**) — Backend & AI microservice health status.

## Auth (`/api/auth`)
- `POST /auth/register` (**Public**, rate-limited) — Register directly as `hr_admin`, `manager`, or `employee` (`fullName`, `email`, `password`, `role`, optional `departmentId` / `departmentName` / `departmentCode` / `jobTitle` / `phone`), or with an optional `invitationToken`.
- `POST /auth/login` (**Public**, rate-limited) — Authenticate and receive JWT + user object.
- `POST /auth/forgot-password` (**Public**, rate-limited) — Generate expiring reset token.
- `POST /auth/reset-password` (**Public**, rate-limited) — Reset password using token.
- `GET /auth/me` — Retrieve authenticated user profile.
- `POST /auth/logout` — Record logout audit event.
- `POST /auth/change-password` — Update password for logged-in user.

## Invitations (`/api/invitations`)
- `GET /invitations/validate/:token` (**Public**) — Validate token for Registration UI.
- `GET /invitations` *(HR Admin)* — List all issued invitations.
- `POST /invitations` *(HR Admin)* — Issue invitation (`manager` or `employee` only).
- `PATCH /invitations/:id/revoke` *(HR Admin)* — Revoke pending invitation.

## Users (`/api/users`)
- `PATCH /users/profile` — Update own profile (`fullName`, `jobTitle`, `phone`, `bio`).
- `GET /users/team` *(HR Admin, Manager)* — List active team members.
- `GET /users` *(HR Admin, Manager)* — Paginated user list with search/role/status filters.
- `GET /users/:id` — Get user details (self, HR, or user's manager).
- `POST /users` *(HR Admin)* — Directly create employee/manager/HR account.
- `PATCH /users/:id` *(HR Admin)* — Update user role, department, manager, details.
- `PATCH /users/:id/toggle-active` *(HR Admin)* — Activate/deactivate account.

## Departments (`/api/departments`)
- `GET /departments/public` (**Public**) — Active department names/codes for the registration form.
- `GET /departments` — List departments with active member counts.
- `POST /departments` *(HR Admin)* — Create department.
- `PATCH /departments/:id` *(HR Admin)* — Update department & assign manager.
- `DELETE /departments/:id` *(HR Admin)* — Delete empty department.

## Tasks (`/api/tasks`)
- `GET /tasks` — RBAC-scoped task list (`search`, `priority`, `status`, `deadlineFilter`, `mine`, `page`, `limit`).
- `POST /tasks` *(HR Admin, Manager)* — Create task with optional `multipart/form-data` `attachments`.
- `GET /tasks/:id` — View task details (authorized users only).
- `PATCH /tasks/:id` *(HR Admin, Manager)* — Update task details/assignees/attachments.
- `PATCH /tasks/:id/status` — Update workflow status & progress (employees cannot directly set `Completed`).
- `POST /tasks/:id/extension-request` — Request deadline extension.
- `PATCH /tasks/:id/extension-review` *(HR Admin, Manager)* — Approve/reject extension request.
- `GET /tasks/:id/attachments/:attachmentId/download` — Download authorized task attachment.
- `DELETE /tasks/:id` *(HR Admin, Manager)* — Delete task, comments, submissions, and files.

## Task Comments (`/api/task-comments`)
- `GET /task-comments/task/:taskId` — List comments for task.
- `POST /task-comments` — Post comment with optional attachments.

## Submissions (`/api/submissions`)
- `GET /submissions/task/:taskId` — List submissions for task.
- `POST /submissions` — Submit completed work with deliverables (`attachments`). Moves task to `Under Review`.
- `PATCH /submissions/:id/review` *(HR Admin, Manager)* — Approve (`Completed`) or request modifications (`Revision Requested`).
- `GET /submissions/:id/attachments/:attachmentId/download` — Download submission deliverable.

## Documents (`/api/documents`)
- `GET /documents` — List RBAC-filtered documents.
- `GET /documents/:id/download` — Download authorized document.
- `POST /documents` *(HR Admin, Manager)* — Upload PDF/DOCX/TXT (`file`) and trigger RAG indexing.
- `PATCH /documents/:id` *(HR Admin, Manager)* — Update metadata and reindex if scope/title changed.
- `POST /documents/:id/reprocess` *(HR Admin, Manager)* — Re-extract, re-chunk, and re-embed document.
- `DELETE /documents/:id` *(HR Admin, Manager)* — Delete file, metadata, and vectors.

## Conversations & AI Chat (`/api/conversations`, `/api/chat`)
- `GET /conversations` — List user's chat sessions.
- `POST /conversations` — Create new chat session.
- `GET /conversations/:id/messages` — Retrieve message history with citations.
- `PATCH /conversations/:id` — Rename conversation.
- `DELETE /conversations/:id` — Delete conversation and messages.
- `POST /chat` *(rate-limited)* — Send query to RBAC-scoped RAG assistant; returns answer, citations, and grounding status.

## Leave Requests (`/api/leaves`)
- `GET /leaves` — List leave requests (own / team / organization based on role).
- `POST /leaves` — Submit new leave request.
- `PATCH /leaves/:id/review` *(HR Admin, Manager)* — Approve or reject leave request with comment.

## Notifications (`/api/notifications`)
- `GET /notifications` — List notifications with unread count.
- `GET /notifications/unread-count` — Return unread notification badge count.
- `PATCH /notifications/:id/read` — Mark single notification read.
- `PATCH /notifications/mark-all-read` — Mark all notifications read.

## Analytics (`/api/analytics`)
- `GET /analytics/hr` *(HR Admin)* — Org-wide KPIs and charts.
- `GET /analytics/manager` *(HR Admin, Manager)* — Team KPIs and productivity chart.
- `GET /analytics/employee` — Personal KPIs, upcoming deadlines, recent notifications.

## Audit Logs (`/api/audit-logs`)
- `GET /audit-logs` *(HR Admin)* — Paginated administrative and security audit trail.

---

## Internal AI Service (`http://127.0.0.1:8000`)
All `/rag/*` routes require `X-Internal-API-Key`.
- `GET /health` — Service & provider health status.
- `POST /rag/ingest` — Extract, chunk, embed, and store document vectors in MongoDB.
- `DELETE /rag/documents/:document_id` — Delete vectors for a document.
- `POST /rag/query` — Pre-filtered vector search + grounded LLM response with citations.
