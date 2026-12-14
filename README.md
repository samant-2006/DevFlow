# DevFlow — Collaborative Project Management Platform

A production-style, multi-tenant project management SaaS platform built with **Next.js**, **Express.js**, **PostgreSQL**, and **Prisma ORM**. DevFlow combines isolated team workspaces, server-enforced role-based access control (RBAC), an interactive Kanban workflow, live database-driven analytics, Light/Dark themes, and a transactional **Activity Audit Trail** with structured before/after change diffs.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6.6-2D3748?style=flat-square&logo=prisma)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=flat-square&logo=githubactions&logoColor=white)

<p>
  <a href="#features">Features</a> •
  <a href="#screenshots">Screenshots</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#local-setup">Local Setup</a> •
  <a href="#security">Security</a> •
  <a href="#testing-and-ci">Testing &amp; CI</a> •
  <a href="#api-documentation">API Documentation</a>
</p>

---

## Features

### Implemented Functionality

- **Authentication & Session Security**: Registration, login, logout, and profile updates (`GET`/`PATCH /api/v1/auth/me`) backed by `bcryptjs` password hashing (cost 12) and signed JWTs stored in `HttpOnly`, `SameSite=Lax` cookies.
- **Multi-Tenant Workspaces & RBAC**: Isolated team workspaces supporting `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER` roles, token-based email invitations (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`), direct member addition, role updates with privilege-escalation guards, and member removal.
- **Project & Task Management**: Create, search, filter, update, archive, and delete projects (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`) and tasks (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`; priorities `LOW`, `MEDIUM`, `HIGH`, `URGENT`) with due dates, assignees, and pagination.
- **Interactive Kanban Board**: Column-based board with drag-and-drop and accessible keyboard/select status transitions persisted to PostgreSQL via `PATCH /api/v1/tasks/:taskId` with optimistic UI updates and error rollback.
- **Database-Driven Analytics**: Real-time workspace metrics computed from PostgreSQL records (total projects, total/completed/pending/overdue tasks, completion percentage, status & priority distributions, per-project progress, and upcoming deadlines).
- **Database-Backed Activity Audit Trail**: Server-side transactional `ActivityLog` recording workspace, membership, invitation, project, and task events with human-readable summaries, structured `before`/`after` diffs, preserved history on deleted resources, search/action/resource/actor/date-range filters, and pagination.
- **Light, Dark & System Themes**: Centralized CSS variable design tokens with an accessible header/settings theme toggle persisted in `localStorage` and pre-hydration FOUC prevention.
- **Interactive API Docs & DevOps**: Swagger UI (`/api/v1/docs`) and OpenAPI JSON (`/api/v1/openapi.json`), multi-stage Dockerfiles + Docker Compose, and a GitHub Actions CI workflow.

> See [Roadmap & Known Limitations](#roadmap-and-known-limitations) for items intentionally scoped for future iterations.

---

## Screenshots

Automated browser screenshot capture on authenticated local pages was withheld by the host environment's privacy policy. Once the app is running locally (`http://localhost:3000`), capture the following portfolio screenshots into `docs/screenshots/` and embed them here:

| Suggested File                         | Route                   | What to Capture                                                                                         |
| -------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `docs/screenshots/dashboard-light.png` | `/dashboard`            | KPI cards, completion donut, status/priority charts, project progress (Desktop `1440×900`, Light theme) |
| `docs/screenshots/dashboard-dark.png`  | `/dashboard`            | Same view after toggling Dark theme in the header                                                       |
| `docs/screenshots/kanban-board.png`    | `/projects/<projectId>` | Four-column Kanban board with priority badges, due dates, and filter toolbar                            |
| `docs/screenshots/activity-audit.png`  | `/activity`             | Activity Audit Trail timeline with `before → after` diff pills and filter controls                      |
| `docs/screenshots/mobile-drawer.png`   | `/dashboard`            | Mobile layout (`390×844`) showing responsive cards and slide-over navigation drawer                     |

After saving the PNG files in `docs/screenshots/`, you can embed them with standard Markdown:

```markdown
![DevFlow Dashboard](docs/screenshots/dashboard-light.png)
![DevFlow Kanban Board](docs/screenshots/kanban-board.png)
![DevFlow Activity Audit Trail](docs/screenshots/activity-audit.png)
```

---

## Architecture

DevFlow is organized as an npm workspaces monorepo with a Next.js App Router frontend communicating over REST (`/api/v1`) with a layered Express API backed by PostgreSQL and Prisma ORM.

```mermaid
flowchart LR
  Browser["Browser (React UI)"] -->|"Page Routes & SSR"| Web["Next.js App Router (:3000)"]
  Browser -->|"REST JSON /api/v1 + HttpOnly Cookie"| Api["Express REST API (:4000)"]
  Api -->|"Helmet, CORS, Rate Limit, CSRF Origin, Auth & Zod"| Middleware["Validation / Auth / Authorization"]
  Middleware -->|"Typed DTOs & RBAC Guards"| Services["Domain Services"]
  Services -->|"Prisma Client ($transaction)"| Prisma["Prisma ORM"]
  Prisma -->|"SQL + Indexes + FKs"| Db[("PostgreSQL (:5432)")]
```

### Workspace Isolation & Audit Trail Integrity

- **Workspace Isolation & IDOR Prevention**: Every workspace, project, task, analytics, and activity handler passes through shared server-side helpers in `apps/api/src/services/authorization.service.ts` (`requireWorkspaceMembership`, `requireProjectAccess`, `requireTaskAccess`). Task assignments additionally call `assertUserInWorkspace` to block cross-workspace task assignments (`400 Bad Request`).
- **Trusted Server-Side Audit Recording**: Mutations in `workspace.service.ts`, `project.service.ts`, and `task.service.ts` execute inside `prisma.$transaction` alongside `recordActivity(tx, ...)`. The actor is derived strictly from the verified JWT session (`req.user.id`), and workspace IDs are derived from validated database records. Failed or unauthorized operations roll back atomically without writing audit rows, and there is no client-facing `POST /activity` endpoint.
- **Deletion-Safe History**: `ActivityLog` uses `onDelete: SetNull` on `actorId` (retaining `actorName`) and stores `resourceType`, `resourceId`, and `resourceName` without foreign-key cascades to `Project` or `Task`, preserving audit history after projects, tasks, or users are deleted.

### Database Schema (ERD)

```mermaid
erDiagram
  User ||--o{ Workspace : owns
  User ||--o{ WorkspaceMember : joins
  User ||--o{ Invitation : sends
  User ||--o{ Project : creates
  User ||--o{ ProjectMember : participates
  User ||--o{ Task : assigned
  User ||--o{ Task : creates
  User ||--o{ ActivityLog : triggers
  Workspace ||--o{ WorkspaceMember : has
  Workspace ||--o{ Invitation : issues
  Workspace ||--o{ Project : contains
  Workspace ||--o{ ActivityLog : records
  Project ||--o{ ProjectMember : includes
  Project ||--o{ Task : tracks

  User {
    string id PK
    string name
    string email UK
    string passwordHash
  }
  Workspace {
    string id PK
    string name
    string slug UK
    string ownerId FK
  }
  WorkspaceMember {
    string id PK
    string workspaceId FK
    string userId FK
    enum role
  }
  Invitation {
    string id PK
    string workspaceId FK
    string email
    enum role
    string token UK
    enum status
  }
  Project {
    string id PK
    string workspaceId FK
    string name
    enum status
    string createdById FK
  }
  Task {
    string id PK
    string projectId FK
    string title
    enum status
    enum priority
    int position
    datetime dueDate
    string assigneeId FK
    string createdById FK
  }
  ActivityLog {
    string id PK
    string workspaceId FK
    string actorId FK
    string actorName
    enum action
    enum resourceType
    string resourceId
    string resourceName
    string summary
    json changes
    datetime createdAt
  }
```

> For an in-depth walkthrough of architectural decisions and trade-offs, see [docs/INTERVIEW_GUIDE.md](docs/INTERVIEW_GUIDE.md).

---

## Tech Stack

| Layer                 | Technologies & Verified Versions                                                                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**          | Next.js (`^15.3.0`, App Router), React (`^19.0.0`), TypeScript (`^5.8.2`), Tailwind CSS (`^3.4.17`), Lucide React (`^0.487.0`)                                                                                                                                            |
| **Backend**           | Node.js (`>=20.0.0`), Express (`^4.21.2`), TypeScript (`^5.8.2`), Zod (`^3.24.2`), `bcryptjs` (`^2.4.3`), `jsonwebtoken` (`^9.0.2`), `helmet` (`^8.1.0`), `express-rate-limit` (`^7.5.0`), `cors` (`^2.8.5`), `cookie-parser` (`^1.4.7`), `swagger-ui-express` (`^5.0.1`) |
| **Database**          | PostgreSQL (`16-alpine` in Docker), Prisma ORM (`^6.6.0` / `@prisma/client@^6.6.0`)                                                                                                                                                                                       |
| **Testing & Quality** | Vitest (`^3.1.1`), Supertest (`^7.1.0`), React Testing Library (`^16.3.0`), `@testing-library/jest-dom` (`^6.6.3`), ESLint (`^9.24.0`), Prettier (`^3.5.3`)                                                                                                               |
| **DevOps**            | Docker, Docker Compose, GitHub Actions CI                                                                                                                                                                                                                                 |

### Repository Structure

```text
devflow/
├── apps/
│   ├── api/                        # Express REST API (/api/v1)
│   │   ├── src/
│   │   │   ├── config/             # Zod-validated environment configuration
│   │   │   ├── controllers/        # HTTP request/response handlers
│   │   │   ├── lib/                # Prisma client, JWT, bcrypt, errors, OpenAPI spec
│   │   │   ├── middleware/         # Auth, CSRF origin check, rate limit, Zod validate, errors
│   │   │   ├── routes/             # Versioned /api/v1 route modules
│   │   │   ├── services/           # Business logic, RBAC, analytics, transactional ActivityLog
│   │   │   ├── types/              # Express Request.user module augmentation
│   │   │   └── validators/         # Zod schemas for params, query, and body
│   │   └── tests/                  # Vitest + Supertest API integration tests
│   └── web/                        # Next.js App Router frontend
│       └── src/
│           ├── app/                # /, /login, /register, /dashboard, /projects, /activity, /tasks/[taskId], /members, /settings
│           ├── components/         # AppShell, ThemeToggle, and reusable design-system primitives
│           ├── features/           # AnalyticsCharts, KanbanBoard, CreateProjectModal, TaskModal
│           ├── hooks/              # AuthContext, ThemeProvider, ToastProvider
│           ├── lib/                # Typed fetch API client & formatting helpers
│           └── types/              # Shared frontend TypeScript domain interfaces
├── docs/
│   └── INTERVIEW_GUIDE.md          # Architectural Q&A and design trade-offs
├── prisma/
│   ├── migrations/                 # Versioned PostgreSQL migrations
│   ├── schema.prisma               # Normalized relational schema + ActivityLog
│   └── seed.ts                     # Idempotent development seed script
├── docker/
│   ├── api.Dockerfile              # Multi-stage API container (runs prisma migrate deploy)
│   └── web.Dockerfile              # Multi-stage Next.js standalone container
├── .github/workflows/ci.yml        # CI workflow (lint, format, typecheck, test, build)
├── docker-compose.yml
├── .env.example
└── package.json
```

---

## Local Setup

### Prerequisites

- **Node.js** `>= 20.0.0` and **npm** `>= 10`
- **PostgreSQL** `>= 15` running locally (or **Docker Desktop** with Docker Compose)

### Option A: Local Development (Node.js + PostgreSQL)

#### 1. Install Dependencies

```powershell
npm install
```

#### 2. Configure Environment Variables

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL connection string and a strong `JWT_SECRET` (at least 32 characters):

| Variable              | Required | Description                                                                  | Default / Example                                                        |
| --------------------- | -------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`        | Yes      | PostgreSQL connection URL                                                    | `postgresql://devflow:devflow@localhost:5432/devflow?schema=public`      |
| `TEST_DATABASE_URL`   | Optional | Isolated database URL used by `apps/api/tests` when set                      | `postgresql://devflow:devflow@localhost:5432/devflow_test?schema=public` |
| `NODE_ENV`            | Yes      | Runtime environment (`development`, `test`, `production`)                    | `development`                                                            |
| `API_PORT`            | Yes      | Port for the Express API server                                              | `4000`                                                                   |
| `JWT_SECRET`          | Yes      | Signing secret for session JWTs (minimum 32 characters)                      | `replace-with-a-strong-random-secret-at-least-32-characters-long`        |
| `JWT_EXPIRES_IN`      | Yes      | JWT token lifetime                                                           | `7d`                                                                     |
| `COOKIE_NAME`         | Yes      | Session cookie name                                                          | `devflow_token`                                                          |
| `COOKIE_SECURE`       | Optional | Overrides cookie `Secure` flag (`false` for local HTTP, `true` behind HTTPS) | `false` (defaults to `NODE_ENV === "production"`)                        |
| `CORS_ORIGIN`         | Yes      | Comma-separated allowed frontend origins                                     | `http://localhost:3000`                                                  |
| `NEXT_PUBLIC_API_URL` | Yes      | Backend `/api/v1` base URL for the Next.js frontend                          | `http://localhost:4000/api/v1`                                           |

#### 3. Generate Prisma Client, Run Migrations & Seed (Optional)

```powershell
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

> Use `npm run prisma:migrate:deploy` instead of `prisma:migrate` in CI/production environments where you want to apply existing migrations without prompting.

#### 4. Start Development Servers

```powershell
npm run dev
```

Or run each workspace individually:

```powershell
npm run dev:api
npm run dev:web
```

- **Frontend**: `http://localhost:3000`
- **API Health**: `http://localhost:4000/api/v1/health`
- **Swagger UI**: `http://localhost:4000/api/v1/docs`

### Option B: Complete Stack with Docker Compose

```powershell
docker compose up --build
```

This starts three containers on the `devflow-net` bridge network:

1. `devflow-postgres` (`postgres:16-alpine`) with persistent volume `devflow_pgdata` and `pg_isready` health check.
2. `devflow-api` running `npx prisma migrate deploy` and starting the Express API on port `4000` with `/api/v1/health` health check.
3. `devflow-web` serving the Next.js standalone build on port `3000`.

To stop containers while preserving `devflow_pgdata`:

```powershell
docker compose down
```

---

## Security

- **Password & Session Handling**: Passwords are hashed with `bcryptjs` (salt rounds: 12) and never returned in API responses. Authenticated sessions use signed JWTs inside `HttpOnly`, `SameSite=Lax` cookies; `requireAuth` re-verifies that the user exists in PostgreSQL on each protected request.
- **CSRF, CORS, Headers & Rate Limiting**: `verifyCsrfOrigin` checks `Origin`/`Referer` headers on `POST`, `PUT`, `PATCH`, and `DELETE` requests against `CORS_ORIGIN`. `helmet` sets defensive headers, and `express-rate-limit` throttles `/api/v1/auth/login` and `/api/v1/auth/register`.
- **Server-Side RBAC & Validation**: Every protected endpoint validates `params`, `query`, and `body` with Zod and enforces workspace membership and role permissions (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) on the server—preventing privilege escalation (e.g. `ADMIN` promoting to `ADMIN`/`OWNER`), IDOR, and cross-workspace task assignment.
- **Audit Log Integrity**: Audit records are written exclusively by server-side domain services inside database transactions with sanitized `before`/`after` payloads (no passwords, invitation tokens, or sensitive credentials).
- **Secret Hygiene**: Never commit `.env` files or real credentials. `.gitignore` and `.dockerignore` explicitly exclude `.env` and local database artifacts.

### Seeded Local Demo Accounts (Development Only)

If you run `npm run prisma:seed`, four demo accounts are created with password **`DemoPass123!`**:

| Email                        | Name           | Seeded Workspace & Role                                 |
| ---------------------------- | -------------- | ------------------------------------------------------- |
| `alex.owner@devflow.demo`    | Alex Mercer    | `Core Engineering` (`OWNER`)                            |
| `maya.admin@devflow.demo`    | Maya Lin       | `Core Engineering` (`ADMIN`), `Growth Studio` (`OWNER`) |
| `liam.member@devflow.demo`   | Liam Patel     | `Core Engineering` (`MEMBER`)                           |
| `sophia.viewer@devflow.demo` | Sophia Alvarez | `Core Engineering` (`VIEWER`)                           |

> **Production Warning**: Do **not** run `prisma/seed.ts` or expose these demo accounts or development `JWT_SECRET` values in production deployments.

---

## Testing and CI

### Available Verification Commands

```powershell
# Run both API integration tests and Web component tests
npm test

# Run individual workspace suites
npm run test:api
npm run test:web

# Code quality & production builds
npm run format:check
npm run lint
npm run typecheck
npm run build
```

> **Note on API tests**: `apps/api/tests/setup.ts` uses `TEST_DATABASE_URL` when set (falling back to `DATABASE_URL`) and truncates test tables between cases. Ensure migrations are applied to your test database before running `npm run test:api` (for example in PowerShell: `$env:DATABASE_URL="postgresql://devflow:devflow@localhost:5432/devflow_test?schema=public"; npm run prisma:migrate:deploy`).

### GitHub Actions CI

The workflow in [.github/workflows/ci.yml](.github/workflows/ci.yml) triggers on pushes and pull requests to `main` and `master`:

1. Provisions a `postgres:16-alpine` service container with `pg_isready` health checks.
2. Installs dependencies reproducibly via `npm ci`.
3. Generates Prisma Client (`npm run prisma:generate`).
4. Runs `npm run lint`, `npm run format:check`, and `npm run typecheck`.
5. Deploys migrations (`npm run prisma:migrate:deploy`) to the CI test database and executes `npm test` (API Supertest suite + Web Vitest/RTL suite).
6. Builds both `@devflow/api` and `@devflow/web` (`npm run build`).

---

## API Documentation

> **Note**: Local URLs below require the DevFlow backend to be running locally on port `4000`.

- **Swagger UI**: `http://localhost:4000/api/v1/docs`
- **OpenAPI JSON**: `http://localhost:4000/api/v1/openapi.json`
- **Health Check**: `GET http://localhost:4000/api/v1/health`

### Endpoint Summary

| Group           | Method                   | Endpoint                                               | Access / Role                 | Purpose                                                                                                          |
| --------------- | ------------------------ | ------------------------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Auth**        | `POST`                   | `/api/v1/auth/register`                                | Public                        | Register user & set session cookie                                                                               |
| **Auth**        | `POST`                   | `/api/v1/auth/login`                                   | Public                        | Authenticate user & set session cookie                                                                           |
| **Auth**        | `POST`                   | `/api/v1/auth/logout`                                  | Public                        | Clear session cookie                                                                                             |
| **Auth**        | `GET`, `PATCH`           | `/api/v1/auth/me`                                      | Authenticated                 | Read or update current user profile                                                                              |
| **Workspaces**  | `GET`, `POST`            | `/api/v1/workspaces`                                   | Authenticated                 | List user workspaces or create workspace (`OWNER`)                                                               |
| **Workspaces**  | `GET`, `PATCH`, `DELETE` | `/api/v1/workspaces/:workspaceId`                      | Member / `ADMIN+` / `OWNER`   | Read, update, or delete workspace                                                                                |
| **Members**     | `GET`, `POST`            | `/api/v1/workspaces/:workspaceId/members`              | Member / `ADMIN+`             | List members & pending invites, or direct-add member                                                             |
| **Members**     | `PATCH`, `DELETE`        | `/api/v1/workspaces/:workspaceId/members/:memberId`    | `ADMIN+` / Self               | Update member role or remove/leave workspace                                                                     |
| **Invitations** | `POST`, `DELETE`         | `/api/v1/workspaces/:workspaceId/invitations`          | `ADMIN+`                      | Create or revoke (`/:invitationId`) workspace invite                                                             |
| **Invitations** | `GET`, `POST`            | `/api/v1/invitations/pending`, `/:token/accept`        | Authenticated                 | List pending invites or accept matching token                                                                    |
| **Projects**    | `GET`, `POST`            | `/api/v1/workspaces/:workspaceId/projects`             | Member / `MEMBER+`            | List/filter projects or create project                                                                           |
| **Projects**    | `GET`, `PATCH`, `DELETE` | `/api/v1/projects/:projectId`                          | Member / Lead+ / `ADMIN+`     | Read, update/archive, or delete project                                                                          |
| **Tasks**       | `GET`, `POST`            | `/api/v1/projects/:projectId/tasks`                    | Member / `MEMBER+`            | Filter/search/paginate tasks or create task                                                                      |
| **Tasks**       | `GET`, `PATCH`, `DELETE` | `/api/v1/tasks/:taskId`                                | Member / `MEMBER+` / Creator+ | Read, update/move Kanban status, or delete task                                                                  |
| **Analytics**   | `GET`                    | `/api/v1/workspaces/:workspaceId/analytics`            | Any Member                    | Live DB-computed workspace metrics & breakdowns                                                                  |
| **Activity**    | `GET`                    | `/api/v1/workspaces/:workspaceId/activity`             | Any Member                    | Filterable, paginated audit trail (`action`, `resourceType`, `actorId`, `search`, `from`, `to`, `page`, `limit`) |
| **Activity**    | `GET`                    | `/api/v1/workspaces/:workspaceId/activity/:activityId` | Any Member                    | Fetch single audit event scoped to workspace                                                                     |

#### Example Activity Audit Trail Request (PowerShell)

```powershell
# Authenticate and reuse session cookie across requests
$session = $null
Invoke-RestMethod -Uri "http://localhost:4000/api/v1/auth/login" `
  -Method Post -ContentType "application/json" `
  -Body '{"email":"alex.owner@devflow.demo","password":"DemoPass123!"}' `
  -SessionVariable session

# Query task status transitions in a workspace
Invoke-RestMethod -Uri "http://localhost:4000/api/v1/workspaces/<workspaceId>/activity?resourceType=TASK&action=TASK_STATUS_CHANGED&page=1&limit=20" `
  -Method Get -WebSession $session
```

---

## Troubleshooting

- **`Environment validation failed` on API startup**: Confirm `.env` exists at the repository root and `JWT_SECRET` is at least 32 characters long.
- **CORS or `403 Origin not permitted`**: Ensure `CORS_ORIGIN` matches the exact frontend origin (e.g. `http://localhost:3000`).
- **Database connection refused**: Confirm PostgreSQL is running on the host/port in `DATABASE_URL` and the target database exists.
- **Cookies not persisting locally**: Access both `http://localhost:3000` and `http://localhost:4000` via `localhost` consistently rather than mixing `127.0.0.1` and `localhost`.

---

## Roadmap and Known Limitations

- **Intra-column Kanban reordering**: Moving tasks across columns persists `status` and appends `position`; drag-reordering _within_ the same column does not yet persist custom index swaps.
- **Email delivery for invitations**: Workspace invitations create secure tokens in PostgreSQL and surface in the in-app banner; outbound SMTP email delivery (e.g. Resend or Postmark) is not configured.
- **Real-time multi-user sync**: Mutations refresh cleanly for the active user; WebSocket/SSE broadcasting for live multi-user Kanban updates is not implemented.
- **Task comments & audit exports**: Threaded task comments and CSV/JSON export of `ActivityLog` records are planned future enhancements.
