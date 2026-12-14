# DevFlow — Engineering & Interview Guide

This guide explains the architectural decisions, security controls, data flows, and trade-offs implemented in **DevFlow** to support technical interviews and portfolio walkthroughs.

---

## 1. Technology Choices & Rationale

- **Next.js (App Router) + TypeScript + Tailwind CSS**: Provides file-based routing, fast client/server transitions, strict static typing aligned with API DTOs, and a consistent utility-first design system without heavy UI library lock-in.
- **Node.js + Express.js (`/api/v1`)**: Separates the backend API cleanly from the frontend rather than coupling everything into Next.js API routes. This mirrors real-world SaaS architectures where web, mobile, and CLI clients share a single versioned REST API with explicit middleware pipelines.
- **PostgreSQL + Prisma ORM**: Project management data is highly relational (users, workspaces, memberships, invitations, projects, tasks). PostgreSQL enforces foreign keys, unique constraints (`(workspaceId, userId)`), and composite indexes, while Prisma provides type-safe queries and reproducible SQL migrations.
- **Zod**: Acts as a single declarative validation layer for request bodies, query strings, route params, and startup environment variables (`apps/api/src/config/env.ts`).

---

## 2. Frontend-to-Backend Communication

- The frontend configures `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api/v1`) in `apps/web/src/lib/api.ts`.
- All requests use `fetch(..., { credentials: 'include' })` so the browser automatically sends the `HttpOnly` session cookie across `localhost:3000` → `localhost:4000`.
- Express enables `cors({ origin: env.corsOrigins, credentials: true })` so only configured frontend origins can make credentialed browser requests.
- Errors are normalized into `{ success: false, error: { code, message, details } }` and wrapped by `ApiClientError` on the frontend for consistent toast notifications and inline form feedback.

---

## 3. Authentication, Sessions & Security Controls

1. **Password Hashing**: Passwords are hashed using `bcryptjs` with a salt factor of 12 (`apps/api/src/lib/password.ts`). Plaintext passwords are never stored or returned in API responses.
2. **HTTP-Only Cookie Sessions**: On `/auth/register` or `/auth/login`, a JWT (`sub`, `email`) is signed using `JWT_SECRET` and stored in an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie (`Secure` in `production`). Storing the token in an `HttpOnly` cookie instead of `localStorage` mitigates XSS token theft.
3. **Database-Backed Session Verification (`requireAuth`)**: `apps/api/src/middleware/auth.ts` verifies the JWT signature and checks that the user still exists in PostgreSQL on every protected request.
4. **CSRF Defense-in-Depth (`verifyCsrfOrigin`)**: Alongside `SameSite=Lax`, `apps/api/src/middleware/csrf.ts` inspects `Origin` and `Referer` headers on all `POST`, `PUT`, `PATCH`, and `DELETE` requests and rejects cross-origin browser requests with `403 Forbidden`.
5. **Rate Limiting & Headers**: `express-rate-limit` throttles `/auth/login` and `/auth/register` (`30` requests per 15-minute window outside `test` mode), and `helmet` sets defensive HTTP security headers.

---

## 4. RBAC & Multi-Tenant Authorization

Authorization is always enforced server-side inside `apps/api/src/services/authorization.service.ts`—never trusted from frontend state:

- **`requireWorkspaceMembership(workspaceId, userId, allowedRoles?)`**: Verifies the workspace exists (`404` otherwise), confirms the caller has a `WorkspaceMember` record (`403` otherwise), and checks their role (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`).
- **`requireProjectAccess` & `requireTaskAccess`**: Walk the ownership chain (`Task → Project → Workspace`) and check the caller's `WorkspaceMember` role, eliminating Insecure Direct Object Reference (IDOR) vulnerabilities.
- **Role Matrix**:
  - `VIEWER`: Read-only access to workspace, projects, tasks, and analytics. Blocked (`403`) from creating/updating/deleting projects or tasks.
  - `MEMBER`: Can create projects and create/update tasks, and delete tasks they created; cannot delete projects or manage workspace members/settings.
  - `ADMIN`: Full project/task control + can invite/remove `MEMBER` and `VIEWER` users, but **cannot** modify `OWNER` or promote anyone to `ADMIN`/`OWNER` (prevents privilege escalation).
  - `OWNER`: Full control including deleting the workspace and promoting/demoting `ADMIN` members.
- **Cross-Workspace Assignment Guard**: `assertUserInWorkspace(project.workspaceId, assigneeId)` ensures a task cannot be assigned to a user outside that project's workspace (`400 Bad Request`).

---

## 5. Kanban Persistence & Analytics Calculation

- **Kanban State Changes**: Dragging a card or selecting a destination status in `KanbanBoard.tsx` triggers an optimistic UI update followed by `PATCH /api/v1/tasks/:taskId` with `{ status }`. On the backend, `task.service.ts` verifies write permission, computes the next column `position`, persists to PostgreSQL, and returns the updated task. If the request fails, the UI rolls back to the previous state and shows an error toast.
- **Live Analytics**: `GET /api/v1/workspaces/:workspaceId/analytics` (`analytics.service.ts`) queries all projects and tasks in the workspace from PostgreSQL and computes `totalProjects`, `completedTasks`, `pendingTasks`, `overdueTasks` (`dueDate < now && status !== 'DONE'`), `completionRate`, `tasksByStatus`, `tasksByPriority`, per-project completion breakdowns, and upcoming deadlines on demand.

---

## 6. Docker & GitHub Actions CI

- **Docker Compose**: Runs three networked containers on `devflow-net`:
  1. `postgres` (`postgres:16-alpine`) with persistent volume `devflow_pgdata` and `pg_isready` healthcheck.
  2. `api` (`docker/api.Dockerfile`, multi-stage build, non-root user) waits for `postgres` health, runs `npx prisma migrate deploy`, and serves Express on `:4000`.
  3. `web` (`docker/web.Dockerfile`, Next.js `standalone` output, non-root user) waits for `api` health and serves the UI on `:3000`.
- **GitHub Actions (`.github/workflows/ci.yml`)**: Provisions a PostgreSQL 16 service container, installs dependencies via `npm ci`, runs ESLint, Prettier check, TypeScript typechecks, applies Prisma migrations, executes Vitest + Supertest integration tests and React Testing Library component tests, and verifies production builds for both apps.

---

## 7. Key Trade-Offs & Potential Improvements

1. **Same-Origin vs. Cross-Origin Cookies in Production**: Using `http://localhost:3000` and `http://localhost:4000` works locally because cookies are scoped by host (`localhost`), not port. In production, deploying API and Web under the same site (e.g., `app.example.com` and `api.example.com` with `SameSite=Lax` + `Domain=.example.com`, or behind a reverse proxy at `/api/v1`) avoids third-party cookie restrictions.
2. **On-Demand Analytics vs. Materialized Rollups**: Computing analytics directly from normalized tables guarantees zero cache staleness at portfolio/SMB scale; at high volume, adding indexed SQL aggregate queries or Redis caching would reduce query cost.
3. **Optimistic Updates vs. Real-Time Collaboration**: Current mutations refresh state cleanly per user action; adding WebSockets (e.g., Socket.IO or SSE) would stream Kanban changes across connected team browsers instantaneously.

---

## 8. Database-Backed Activity Audit Trail

- **Why Audit Logging Was Added**: Collaborative SaaS tools need accountability—who changed a task's status, reassigned work, archived a project, or promoted a teammate's role—without relying on ephemeral console logs.
- **Data Model & Retention (`ActivityLog`)**:
  - `ActivityLog` stores `id`, `workspaceId` (indexed), `actorId` (`onDelete: SetNull`) + `actorName` snapshot, `action` (`ActivityAction` enum), `resourceType` (`ActivityResourceType` enum), `resourceId` (non-FK string) + `resourceName` snapshot, human-readable `summary`, structured JSON `changes` (`before`, `after`, `context`), and `createdAt`.
  - Storing `resourceId` and `resourceName` without foreign-key constraints to `Project` or `Task` ensures deleting a project or task never breaks or cascade-deletes historical audit records.
  - Composite index `[workspaceId, createdAt(sort: Desc), id(sort: Desc)]` enables deterministic, stable ordering across pages.
- **Server-Side Event Recording & Transaction Consistency**:
  - Every mutation (`workspace.service.ts`, `project.service.ts`, `task.service.ts`) executes its database write and `recordActivity(tx, ...)` inside the same `prisma.$transaction(async (tx) => { ... })`.
  - If validation, RBAC, or persistence fails, the transaction rolls back so failed operations never leave misleading audit records.
  - Diffs compute only modified fields and exclude passwords, invitation tokens, and unnecessary personal data.
  - There is intentionally **no** `POST /activity` endpoint, preventing clients from forging arbitrary audit entries.
- **Authorization & Workspace Isolation**:
  - `GET /api/v1/workspaces/:workspaceId/activity` requires `requireAuth` and `requireWorkspaceMembership`.
  - `GET /api/v1/workspaces/:workspaceId/activity/:activityId` queries `{ id: activityId, workspaceId }`, returning `404` if an event belongs to a different workspace (preventing IDOR).
- **Tests & Known Limitations**:
  - Covered by [activity.test.ts](file:///c:/Users/SAMANT%20KUMAR%20MISHRA/OneDrive/Desktop/DevFlow/apps/api/tests/activity.test.ts) and [page.test.tsx](file:///c:/Users/SAMANT%20KUMAR%20MISHRA/OneDrive/Desktop/DevFlow/apps/web/src/app/activity/page.test.tsx).
  - Known limitation: audit records grow append-only per workspace; a future enhancement would add scheduled retention archival or CSV/JSON export.
