# DevFlow — Collaborative Project Management Platform

**DevFlow** is a full-stack, multi-tenant project management SaaS platform engineered with **Next.js (App Router)**, **Express.js**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**. Designed with production security, clear separation of concerns, and interview explainability in mind, it features isolated team workspaces, server-enforced role-based access control (RBAC), an interactive Kanban workflow, database-driven analytics, Light/Dark themes, and a transactional **Activity Audit Trail**.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6.6-2D3748?style=flat-square&logo=prisma)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=flat-square&logo=githubactions&logoColor=white)

- **Live Application**: https://devflow-g1ib.onrender.com
- **API Health Check**: https://devflow-api-vz3g.onrender.com/api/v1/health
- **Repository**: https://github.com/samant-2006/DevFlow

<p>
  <a href="#key-features">Features</a> •
  <a href="#screenshots">Screenshots</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#authentication-rbac-and-data-layer">Auth, RBAC &amp; Data</a> •
  <a href="#engineering-challenges-and-solutions">Engineering Challenges</a> •
  <a href="#tech-stack-and-repository-structure">Tech Stack</a> •
  <a href="#local-setup">Local Setup</a> •
  <a href="#testing-and-cicd">Testing &amp; CI/CD</a> •
  <a href="#api-documentation">API Docs</a>
</p>

> **Note on Cold Starts**: The live demo is hosted on Render free-tier instances, so the first request after inactivity may take 30–60 seconds while containers wake up.

---

## Key Features

### Implemented Functionality

- **Authentication & Session Management**: User registration, login, logout, and profile management (`GET`/`PATCH /api/v1/auth/me`) using `bcryptjs` password hashing (12 salt rounds), signed HS256 JWTs inside `HttpOnly`, `SameSite=Lax` cookies, and a **same-origin Next.js API proxy** for reliable cross-domain production sessions.
- **Multi-Tenant Workspaces & RBAC**: Isolated workspaces with four server-enforced roles (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`), token-based email invitations (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`), direct member addition, role updates with privilege-escalation prevention, and member removal.
- **Project & Task Lifecycle**: Full CRUD for projects (`PLANNING`, `ACTIVE`, `ON_HOLD`, `COMPLETED`, `ARCHIVED`) and tasks (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`; priorities `LOW`, `MEDIUM`, `HIGH`, `URGENT`) with due dates, workspace-validated assignees, search, multi-criteria filtering, and pagination.
- **Interactive Kanban Board**: Column-based board supporting drag-and-drop and accessible status selectors persisted via `PATCH /api/v1/tasks/:taskId` with optimistic UI updates and rollback on failure.
- **Database-Driven Analytics**: Live PostgreSQL calculations for total projects, completed vs. pending tasks, completion percentage, overdue tasks, status and priority distributions, per-project progress, and upcoming deadlines.
- **Database-Backed Activity Audit Trail**: Server-side transactional `ActivityLog` recording workspace, membership, invitation, project, and task events with human-readable summaries, structured `before`/`after` diffs, deletion-safe history, search/action/resource/actor/date-range filters, and pagination.
- **Light, Dark & System Themes**: Centralized CSS variable design tokens with an accessible header/settings toggle, `localStorage` persistence (`devflow_theme`), `prefers-reduced-motion` support, and pre-hydration anti-flash initialization.
- **Interactive API Docs & DevOps**: Swagger UI (`/api/v1/docs`) and OpenAPI JSON (`/api/v1/openapi.json`), multi-stage Dockerfiles + Docker Compose, and a GitHub Actions CI pipeline.

---

## Architecture

DevFlow separates the Next.js App Router frontend (`apps/web`) from the Express REST API (`apps/api`) inside an npm workspaces monorepo sharing a single PostgreSQL schema and Prisma migrations (`prisma/`).

```mermaid
flowchart LR
  Browser["Browser (React Client)"] -->|"Page Navigation & Same-Origin /api/v1/* + Cookie"| Web["Next.js App Router (:3000)"]
  Web -->|"Server Proxy /api/v1/[...path] (forwards Cookie, Origin, Referer)"| Api["Express REST API (:4000)"]
  Api -->|"Helmet, CORS, Rate Limit, Origin CSRF, JWT Auth, Zod"| Middleware["Validation & Auth Middleware"]
  Middleware -->|"RBAC Guards (authorization.service)"| Services["Domain Services"]
  Services -->|"Atomic prisma.$transaction + ActivityLog"| Prisma["Prisma ORM"]
  Prisma -->|"SQL + Composite Indexes + FKs"| Db[("PostgreSQL (:5432)")]
```

---

## Authentication, RBAC and Data Layer

### 1. Authentication Flow & Same-Origin API Proxy

1. **Registration & Login (`POST /api/v1/auth/register`, `POST /api/v1/auth/login`)**: Input is validated with Zod (`apps/api/src/validators/auth.validator.ts`). Passwords are hashed and verified with `bcryptjs` (salt rounds: 12) and never returned in API responses.
2. **HTTP-Only Cookie Sessions**: On authentication, the API signs an HS256 JWT (`sub`, `email`) using `JWT_SECRET` and attaches it to an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie (`Secure` in production). On every protected request, `requireAuth` (`apps/api/src/middleware/auth.ts`) verifies the JWT and confirms the user still exists in PostgreSQL.
3. **Same-Origin Next.js Proxy (`apps/web/src/app/api/v1/[...path]/route.ts` & `apps/web/src/lib/proxy.ts`)**:
   - In production, browser requests target same-origin `/api/v1/*` (`NEXT_PUBLIC_API_URL=/api/v1`).
   - The Next.js Route Handler proxies requests server-side to `API_INTERNAL_URL` (`https://devflow-api-vz3g.onrender.com`), forwarding `Cookie`, `Origin`, `Referer`, `Content-Type`, and `X-Forwarded-For`, while preserving all upstream `Set-Cookie` headers via `headers.getSetCookie()`.
   - Because `Set-Cookie` has no `Domain` attribute, the browser stores `devflow_token` as a first-party cookie on `devflow-g1ib.onrender.com`.
4. **Defense-in-Depth Security**: `verifyCsrfOrigin` (`apps/api/src/middleware/csrf.ts`) validates `Origin` and `Referer` headers on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) against `CORS_ORIGIN`; `express-rate-limit` throttles `/auth/login` and `/auth/register`; `helmet` configures security headers.

### 2. Workspace-Based Authorization (RBAC)

All authorization checks run on the server via `apps/api/src/services/authorization.service.ts`—never relying on client UI state:

| Role     | Capabilities & Server-Side Restrictions                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OWNER`  | Full workspace control: delete workspace, manage `ADMIN`/`MEMBER`/`VIEWER` roles, projects, tasks, and analytics                                        |
| `ADMIN`  | Update workspace settings, invite/remove `MEMBER`/`VIEWER` users, manage all projects/tasks; **blocked** from modifying `OWNER` or promoting to `ADMIN` |
| `MEMBER` | Create projects, create/update/move Kanban tasks, delete tasks they created; **blocked** from deleting projects or managing workspace members           |
| `VIEWER` | Read-only access to workspace overview, projects, tasks, analytics, and activity audit logs; **blocked** (`403 Forbidden`) from all write operations    |

- **IDOR Prevention**: `requireWorkspaceMembership`, `requireProjectAccess`, and `requireTaskAccess` traverse `Task → Project → Workspace` and verify caller membership before returning or mutating data.
- **Cross-Workspace Assignment Guard**: `assertUserInWorkspace` rejects (`400 Bad Request`) any task assignment where the target `assigneeId` is not a member of the project's workspace.

### 3. PostgreSQL & Prisma Integration

- **Normalized Relational Schema** (`prisma/schema.prisma`): Models `User`, `Workspace`, `WorkspaceMember` (`@@unique([workspaceId, userId])`), `Invitation`, `Project`, `ProjectMember` (`@@unique([projectId, userId])`), `Task`, and `ActivityLog` with PostgreSQL enums and composite indexes on `[workspaceId, status]`, `[projectId, status]`, `[projectId, priority]`, and `[workspaceId, createdAt DESC, id DESC]`.
- **Transactional Audit Trail**: Domain services execute mutations and `recordActivity(tx, ...)` inside `prisma.$transaction(async (tx) => { ... })`, guaranteeing failed or unauthorized operations never leave orphan audit records.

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

---

## Engineering Challenges and Solutions

1. **Cross-Site `SameSite=Lax` Cookie Blocking Across Separate Render Domains**
   - _Challenge_: Deploying the Next.js frontend (`devflow-g1ib.onrender.com`) and Express API (`devflow-api-vz3g.onrender.com`) on separate `*.onrender.com` subdomains caused browsers to treat API requests as cross-site (because `onrender.com` is on the Public Suffix List) and drop `SameSite=Lax` auth cookies.
   - _Solution_: Implemented a runtime Next.js App Router proxy (`apps/web/src/app/api/v1/[...path]/route.ts` and `apps/web/src/lib/proxy.ts`) that keeps browser requests strictly same-origin (`/api/v1/*`), forwards `Cookie`, `Origin`, and `Referer` headers, preserves multiple `Set-Cookie` headers via `getSetCookie()`, and strips upstream `content-encoding` / hop-by-hop headers—preserving `HttpOnly` + `SameSite=Lax` + CSRF protection without weakening cookie security to `SameSite=None`.
2. **Keeping Audit History Intact After Resource Deletions Without Stale Logs**
   - _Challenge_: Standard foreign keys from `ActivityLog` to `Project` or `Task` either block deletions or cascade-delete the audit trail when a project/task is deleted, while non-transactional logging risks recording events for failed mutations.
   - _Solution_: Wrapped every domain write and `recordActivity(tx, ...)` inside `prisma.$transaction`, derived `actorId`/`actorName` exclusively from the authenticated database user, stored `resourceType`/`resourceId`/`resourceName` snapshots without cascading FKs to `Project`/`Task` (and `onDelete: SetNull` on `actorId`), and omitted any client `POST /activity` endpoint.
3. **Eliminating Tailwind Dark-Mode Purge Mismatches & Initial Render Flash**
   - _Challenge_: Dynamic badge class maps stored outside component folders (`apps/web/src/lib/format.ts`) can be purged if not included in Tailwind's `content` globs, and reading `localStorage` only inside `useEffect` causes a light-to-dark flash on page load.
   - _Solution_: Added `./src/lib/**/*.{js,ts,jsx,tsx,mdx}` and `brand.950` to `apps/web/tailwind.config.ts`, centralized light/dark semantic CSS variables in `apps/web/src/app/globals.css`, and injected a pre-hydration theme script in `apps/web/src/app/layout.tsx` (`suppressHydrationWarning`) synced with `ThemeProvider`.
4. **Monorepo Port & CORS Alignment on PaaS Hosting**
   - _Challenge_: Render injects `PORT` dynamically (typically `10000`) and users often include trailing slashes in `CORS_ORIGIN` dashboard entries, causing port-binding timeouts or `403` origin mismatches.
   - _Solution_: Updated `apps/api/src/config/env.ts` to normalize trailing slashes on `CORS_ORIGIN` entries and resolve `API_PORT` with fallback to `PORT ?? 4000`, keeping local Docker (`API_PORT=4000`) and Render (`PORT`) compatible out of the box.

---

## Tech Stack and Repository Structure

| Layer                 | Technologies & Verified Versions                                                                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**          | Next.js (`^15.3.0`, App Router), React (`^19.0.0`), TypeScript (`^5.8.2`), Tailwind CSS (`^3.4.17`), Lucide React (`^0.487.0`)                                                                                                                                            |
| **Backend**           | Node.js (`>=20.0.0`), Express (`^4.21.2`), TypeScript (`^5.8.2`), Zod (`^3.24.2`), `bcryptjs` (`^2.4.3`), `jsonwebtoken` (`^9.0.2`), `helmet` (`^8.1.0`), `express-rate-limit` (`^7.5.0`), `cors` (`^2.8.5`), `cookie-parser` (`^1.4.7`), `swagger-ui-express` (`^5.0.1`) |
| **Database**          | PostgreSQL (`16-alpine` in Docker), Prisma ORM (`^6.6.0` / `@prisma/client@^6.6.0`)                                                                                                                                                                                       |
| **Testing & Quality** | Vitest (`^3.1.1`), Supertest (`^7.1.0`), React Testing Library (`^16.3.0`), `@testing-library/jest-dom` (`^6.6.3`), ESLint (`^9.24.0`), Prettier (`^3.5.3`)                                                                                                               |
| **DevOps**            | Docker, Docker Compose, GitHub Actions CI                                                                                                                                                                                                                                 |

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
│   │   │   ├── types/              # Express Request.user augmentation
│   │   │   └── validators/         # Zod schemas for params, query, and body
│   │   └── tests/                  # Vitest + Supertest integration tests
│   └── web/                        # Next.js App Router frontend
│       └── src/
│           ├── app/                # /, /login, /register, /dashboard, /projects, /activity, /tasks/[taskId], /members, /settings, /api/v1/[...path]
│           ├── components/         # AppShell, ThemeToggle, and reusable design-system primitives
│           ├── features/           # AnalyticsCharts, KanbanBoard, CreateProjectModal, TaskModal
│           ├── hooks/              # AuthContext, ThemeProvider, ToastProvider
│           ├── lib/                # Typed fetch API client, same-origin proxy helper, formatters
│           └── types/              # Frontend TypeScript interfaces
├── docs/
│   ├── screenshots/                # Application UI screenshots embedded in README
│   └── INTERVIEW_GUIDE.md          # Architectural deep-dive for interview walkthroughs
├── prisma/
│   ├── migrations/                 # Versioned SQL migrations (init, add_activity_log)
│   ├── schema.prisma               # PostgreSQL schema
│   └── seed.ts                     # Idempotent development seed script
├── docker/
│   ├── api.Dockerfile              # Multi-stage API container (runs prisma migrate deploy)
│   └── web.Dockerfile              # Multi-stage Next.js standalone container
├── .github/workflows/ci.yml        # Automated CI pipeline
├── docker-compose.yml
├── .env.example
└── package.json
```

---

## Screenshots

### Product Overview

**Landing Page & Architecture Entry Point** — Introduces DevFlow's multi-tenant RBAC model, Kanban execution, live SQL analytics, and quick access to the live workspace or seeded demo account.

![DevFlow Landing Page](docs/screenshots/landing-page.jpg)

### Dashboard and Analytics

**Workspace Analytics Overview (Dark Mode)** — Live database-driven KPI summary (`Total Projects`, `Total Tasks`, `Completed Tasks`, `Overdue Tasks`), completion progress ring, status/priority breakdowns, per-project progress, and upcoming deadlines.

![DevFlow Workspace Dashboard Overview](docs/screenshots/dashboard-dark.png)

**Guided Workspace Onboarding State** — Empty-state dashboard guiding newly registered users to create or select a workspace before loading analytics.

![DevFlow Dashboard Empty State](docs/screenshots/dashboard-empty.png)

### Project Management and Kanban

**Interactive Kanban Board** — Four-column task workflow (`To Do`, `In Progress`, `In Review`, `Done`) with drag-and-drop transitions, completion tracker, target date, and multi-criteria search/filters (status, priority, assignee, overdue).

![DevFlow Kanban Board](docs/screenshots/kanban-board.png)

**Projects Directory & Filtering** — Searchable workspace project directory with status filter, archived toggle, and quick project creation.

![DevFlow Projects Page](docs/screenshots/projects-list.png)

### Security and Team Administration

**Transactional Activity Audit Trail** — Server-recorded workspace history displaying actor attribution, action badges, affected resource, timestamp, search/action/resource/actor/date-range filters, pagination, and structured change badges.

![DevFlow Activity Audit Trail](docs/screenshots/activity-audit.png)

**Team & RBAC Role Management** — Workspace membership management with token-based invitations or direct add, member roster, and server-enforced `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER` permission definitions.

![DevFlow Team and Roles](docs/screenshots/team-roles.png)

**Account, Theme & Workspace Settings** — User profile settings, `Light` / `Dark` / `System` theme switcher persisted across sessions, workspace metadata editor, and `OWNER`-gated workspace deletion controls.

![DevFlow Settings](docs/screenshots/settings.png)

---

## Local Setup

### Prerequisites

- **Node.js** `>= 20.0.0` and **npm** `>= 10`
- **PostgreSQL** `>= 15` (or **Docker Desktop** with Docker Compose)

### Option A: Local Development (Node.js + PostgreSQL)

1. **Install dependencies**

   ```powershell
   npm install
   ```

2. **Configure environment variables**

   Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   macOS / Linux:

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your local PostgreSQL URL and a strong `JWT_SECRET` (at least 32 characters). Never commit `.env`:

   | Variable              | Required      | Description                                                                        | Safe Placeholder / Example                                               |
   | --------------------- | ------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
   | `DATABASE_URL`        | Yes           | PostgreSQL connection string                                                       | `postgresql://devflow:devflow@localhost:5432/devflow?schema=public`      |
   | `TEST_DATABASE_URL`   | Optional      | Isolated database URL used by `apps/api/tests` when set                            | `postgresql://devflow:devflow@localhost:5432/devflow_test?schema=public` |
   | `NODE_ENV`            | Yes           | Runtime mode (`development`, `test`, `production`)                                 | `development`                                                            |
   | `API_PORT`            | Yes           | Express server port (falls back to `PORT` or `4000`)                               | `4000`                                                                   |
   | `JWT_SECRET`          | Yes           | Secret for signing session JWTs (min 32 chars)                                     | `replace-with-a-strong-random-secret-at-least-32-characters-long`        |
   | `JWT_EXPIRES_IN`      | Yes           | Session JWT lifetime                                                               | `7d`                                                                     |
   | `COOKIE_NAME`         | Yes           | Auth cookie name                                                                   | `devflow_token`                                                          |
   | `COOKIE_SECURE`       | Optional      | Set `false` for local HTTP, `true` behind HTTPS                                    | `false`                                                                  |
   | `CORS_ORIGIN`         | Yes           | Comma-separated allowed frontend origins                                           | `http://localhost:3000`                                                  |
   | `NEXT_PUBLIC_API_URL` | Yes           | Frontend base URL (`http://localhost:4000/api/v1` locally, or `/api/v1` via proxy) | `http://localhost:4000/api/v1`                                           |
   | `API_INTERNAL_URL`    | When proxying | Server-side upstream origin for `/api/v1/[...path]`                                | `http://localhost:4000`                                                  |

3. **Generate Prisma Client, apply migrations, and optionally seed demo data**

   ```powershell
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

   > **Seeded Local Demo Accounts (Development Only)**: Running `npm run prisma:seed` creates four demo accounts (`alex.owner@devflow.demo` as `OWNER`, `maya.admin@devflow.demo` as `ADMIN`, `liam.member@devflow.demo` as `MEMBER`, and `sophia.viewer@devflow.demo` as `VIEWER`) with password `DemoPass123!`. Do **not** run the seed script or expose demo credentials in production.

4. **Start the development servers**

   ```powershell
   npm run dev
   ```

   - Frontend: `http://localhost:3000`
   - API Health: `http://localhost:4000/api/v1/health`
   - Swagger UI: `http://localhost:4000/api/v1/docs`

### Option B: Docker Compose

```powershell
docker compose up --build
```

Starts `devflow-postgres` (`postgres:16-alpine` with persistent volume `devflow_pgdata` and `pg_isready` health check), `devflow-api` (runs `npx prisma migrate deploy` on startup and exposes port `4000`), and `devflow-web` (Next.js standalone build on port `3000`). Stop containers while preserving database data with `docker compose down`.

---

## Testing and CI/CD

### Verification Commands

```powershell
# Run API integration tests (Supertest + PostgreSQL) and Web component tests
npm test

# Individual workspace suites
npm run test:api
npm run test:web

# Code quality and production builds
npm run format:check
npm run lint
npm run typecheck
npm run build
```

> **Note for API integration tests**: `apps/api/tests/setup.ts` reads `TEST_DATABASE_URL` when set (falling back to `DATABASE_URL`) and truncates test tables between test cases. Deploy migrations to your test database before running `npm run test:api`.

### GitHub Actions CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes and pull requests to `main` and `master`:

1. Starts a `postgres:16-alpine` service container with `pg_isready` health checks.
2. Installs dependencies with `npm ci` on Node.js 20.
3. Generates Prisma Client (`npm run prisma:generate`).
4. Runs `npm run lint`, `npm run format:check`, and `npm run typecheck`.
5. Applies migrations (`npm run prisma:migrate:deploy`) to the CI test database and runs `npm test`.
6. Builds both `@devflow/api` and `@devflow/web` (`npm run build`).

---

## API Documentation

> **Note**: Local Swagger URLs require the backend to be running locally on port `4000`.

- **Local Swagger UI**: `http://localhost:4000/api/v1/docs`
- **Local OpenAPI JSON**: `http://localhost:4000/api/v1/openapi.json`
- **Production Health Check**: `https://devflow-api-vz3g.onrender.com/api/v1/health`

| Group                 | Endpoints                                                                                                                                                                                                                                                                       | Auth / Role Rules                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Auth**              | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`                                                                                                                                                                                | Public for register/login/logout; `requireAuth` for `/me`                                                         |
| **Workspaces**        | `GET /workspaces`, `POST /workspaces`, `GET /workspaces/:workspaceId`, `PATCH /workspaces/:workspaceId`, `DELETE /workspaces/:workspaceId`                                                                                                                                      | Authenticated; `ADMIN+` to update, `OWNER` to delete                                                              |
| **Members & Invites** | `GET/POST /workspaces/:workspaceId/members`, `PATCH/DELETE /workspaces/:workspaceId/members/:memberId`, `POST /workspaces/:workspaceId/invitations`, `DELETE /workspaces/:workspaceId/invitations/:invitationId`, `GET /invitations/pending`, `POST /invitations/:token/accept` | Member to list; `ADMIN+` to add/invite/update roles; email-verified user to accept                                |
| **Projects**          | `GET/POST /workspaces/:workspaceId/projects`, `GET/PATCH/DELETE /projects/:projectId`, `POST /projects/:projectId/members`, `DELETE /projects/:projectId/members/:memberId`                                                                                                     | Member to read; `MEMBER+` to create; `ADMIN+`/Lead to update; `ADMIN+` to delete                                  |
| **Tasks**             | `GET/POST /projects/:projectId/tasks`, `GET/PATCH/DELETE /tasks/:taskId`                                                                                                                                                                                                        | Member to read; `MEMBER+` to create/update/move Kanban status; `ADMIN+`/creator to delete                         |
| **Analytics**         | `GET /workspaces/:workspaceId/analytics`                                                                                                                                                                                                                                        | Any workspace member                                                                                              |
| **Activity Audit**    | `GET /workspaces/:workspaceId/activity`, `GET /workspaces/:workspaceId/activity/:activityId`                                                                                                                                                                                    | Any workspace member (filterable by `action`, `resourceType`, `actorId`, `search`, `from`, `to`, `page`, `limit`) |

---

## Roadmap and Known Limitations

- **Intra-column Kanban reordering**: Moving tasks across columns updates `status` and appends `position`; drag-reordering _within_ a single column does not persist custom index swaps yet.
- **Email delivery for invitations**: Workspace invitations create secure tokens in PostgreSQL and surface in the in-app banner; outbound SMTP email delivery is not configured.
- **Real-time multi-user sync**: Mutations refresh cleanly for the active user; WebSocket/SSE live broadcasting across connected browsers is not implemented.
- **Task comments & audit exports**: Threaded task comments and CSV/JSON export for `ActivityLog` records are planned extensions.
