# DevFlow — Collaborative Project Management Platform

DevFlow is a full-stack, multi-tenant project management SaaS platform built with **Next.js (TypeScript + Tailwind CSS)**, **Express.js (REST API)**, **PostgreSQL**, and **Prisma ORM**. It provides secure HTTP-only cookie authentication, workspace-scoped role-based access control (RBAC), interactive Kanban task execution, and real-time database-driven analytics.

---

## Key Features

- **Authentication & Session Security**: Registration, login, logout, and current-user profile management using `bcryptjs` password hashing (cost 12), signed JWTs stored in `HttpOnly` `SameSite=Lax` cookies, rate-limited auth endpoints, Helmet headers, and `Origin`/`Referer` CSRF verification.
- **Multi-Tenant Team Workspaces & RBAC**: Isolated workspaces with `OWNER`, `ADMIN`, `MEMBER`, and `VIEWER` roles, token-based team invitations (`PENDING` / `ACCEPTED` / `REVOKED` / `EXPIRED`), direct member addition, and strict server-side authorization preventing IDOR and privilege escalation.
- **Project Management**: Create, search, filter, update, archive, and delete projects with start/target dates, creator attribution, and live task completion summaries.
- **Task Management & Kanban Board**: Full CRUD tasks (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`; priorities `LOW`, `MEDIUM`, `HIGH`, `URGENT`), assignee validation restricting assignments to workspace members, server-side filtering/pagination, drag-and-drop Kanban board with optimistic updates and rollback, and accessible status controls.
- **Database-Driven Analytics**: Real-time calculation of total projects, completed vs. pending tasks, completion percentage, overdue tasks, status/priority distributions, and per-project progress from PostgreSQL records.
- **Database-Backed Activity Audit Trail**: Transactional server-side audit logging (`ActivityLog`) with structured before/after diffs, workspace isolation, search/date/actor/action filters, pagination, and Light/Dark UI support.
- **API Documentation**: Interactive OpenAPI 3.0 Swagger UI exposed at `/api/v1/docs`.

---

## Architecture & Tech Stack

| Layer        | Technology                                                         |
| ------------ | ------------------------------------------------------------------ |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS        |
| **Backend**  | Node.js 20, Express 4, TypeScript, Zod, Helmet, Express Rate Limit |
| **Database** | PostgreSQL, Prisma ORM 6                                           |
| **Testing**  | Vitest, Supertest, React Testing Library                           |
| **Tooling**  | npm Workspaces, ESLint 9, Prettier 3                               |
| **DevOps**   | Docker, Docker Compose, GitHub Actions CI                          |

### System Architecture Diagram

```mermaid
flowchart LR
  Browser["Browser (Next.js App Router)"] -->|"HTTPS / Fetch + HttpOnly Cookie"| Web["Next.js Web App (:3000)"]
  Browser -->|"REST JSON /api/v1 + Cookie"| Api["Express REST API (:4000)"]
  Api -->|"Zod Validation + RBAC Middleware"| Services["Domain Services"]
  Services -->|"Prisma Client"| Db[("PostgreSQL (:5432)")]
```

### Repository Structure

```text
devflow/
├── apps/
│   ├── api/                    # Express REST API (/api/v1)
│   │   ├── src/
│   │   │   ├── config/         # Zod-validated environment configuration
│   │   │   ├── controllers/    # HTTP request/response handlers
│   │   │   ├── lib/            # Prisma client, JWT, bcrypt, errors, OpenAPI spec
│   │   │   ├── middleware/     # Auth, CSRF origin check, rate limit, Zod validate, errors
│   │   │   ├── routes/         # Versioned /api/v1 route definitions
│   │   │   ├── services/       # Business logic, RBAC, and analytics calculations
│   │   │   ├── types/          # Express Request user augmentation
│   │   │   └── validators/     # Zod schemas for body, params, and query
│   │   └── tests/              # Vitest + Supertest integration tests
│   └── web/                    # Next.js 15 frontend
│       └── src/
│           ├── app/            # Landing, Login, Register, Dashboard, Projects, Tasks, Members, Settings
│           ├── components/     # Reusable UI primitives and AppShell layout
│           ├── features/       # Analytics charts, Kanban board, Project & Task modals
│           ├── hooks/          # AuthContext & ToastContext
│           ├── lib/            # Typed API client & formatting helpers
│           └── types/          # Frontend domain TypeScript interfaces
├── docs/
│   └── INTERVIEW_GUIDE.md      # Architectural deep-dive & interview preparation
├── prisma/
│   ├── migrations/             # Versioned SQL migrations
│   ├── schema.prisma           # PostgreSQL relational schema
│   └── seed.ts                 # Idempotent demo seed script
├── docker/
│   ├── api.Dockerfile
│   └── web.Dockerfile
├── .github/workflows/ci.yml    # Automated lint, typecheck, test, and build CI
├── docker-compose.yml
├── .env.example
└── package.json
```

---

## Database Schema (ERD)

```mermaid
erDiagram
  User ||--o{ Workspace : owns
  User ||--o{ WorkspaceMember : joins
  User ||--o{ Invitation : sends
  User ||--o{ Project : creates
  User ||--o{ ProjectMember : participates
  User ||--o{ Task : assigned
  User ||--o{ Task : creates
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
    string summary
    json changes
    datetime createdAt
  }
```

---

## REST API Reference (`/api/v1`)

Interactive Swagger UI is available at `http://localhost:4000/api/v1/docs` (and OpenAPI JSON at `/api/v1/openapi.json`).

### Authentication

| Method  | Endpoint                | Auth     | Description                              |
| ------- | ----------------------- | -------- | ---------------------------------------- |
| `POST`  | `/api/v1/auth/register` | Public   | Register account & set HTTP-only cookie  |
| `POST`  | `/api/v1/auth/login`    | Public   | Authenticate user & set HTTP-only cookie |
| `POST`  | `/api/v1/auth/logout`   | Public   | Clear session cookie                     |
| `GET`   | `/api/v1/auth/me`       | Required | Return current authenticated user        |
| `PATCH` | `/api/v1/auth/me`       | Required | Update current user profile              |

### Workspaces & Invitations

| Method   | Endpoint                                                    | Required Role            | Description                                        |
| -------- | ----------------------------------------------------------- | ------------------------ | -------------------------------------------------- |
| `GET`    | `/api/v1/workspaces`                                        | Authenticated            | List workspaces the user belongs to                |
| `POST`   | `/api/v1/workspaces`                                        | Authenticated            | Create workspace (creator becomes `OWNER`)         |
| `GET`    | `/api/v1/workspaces/:workspaceId`                           | Any Member               | Get workspace details                              |
| `PATCH`  | `/api/v1/workspaces/:workspaceId`                           | `OWNER`, `ADMIN`         | Update workspace name/description                  |
| `DELETE` | `/api/v1/workspaces/:workspaceId`                           | `OWNER`                  | Delete workspace                                   |
| `GET`    | `/api/v1/workspaces/:workspaceId/members`                   | Any Member               | List members (and pending invites for admins)      |
| `POST`   | `/api/v1/workspaces/:workspaceId/members`                   | `OWNER`, `ADMIN`         | Add existing user directly to workspace            |
| `PATCH`  | `/api/v1/workspaces/:workspaceId/members/:memberId`         | `OWNER`, `ADMIN`         | Update member role (prevents privilege escalation) |
| `DELETE` | `/api/v1/workspaces/:workspaceId/members/:memberId`         | `OWNER`, `ADMIN` or Self | Remove member or leave workspace                   |
| `POST`   | `/api/v1/workspaces/:workspaceId/invitations`               | `OWNER`, `ADMIN`         | Create token-based email invitation                |
| `DELETE` | `/api/v1/workspaces/:workspaceId/invitations/:invitationId` | `OWNER`, `ADMIN`         | Revoke pending invitation                          |
| `GET`    | `/api/v1/invitations/pending`                               | Authenticated            | List pending invitations matching user email       |
| `POST`   | `/api/v1/invitations/:token/accept`                         | Authenticated            | Accept invitation matching user email              |

### Projects, Tasks & Analytics

| Method   | Endpoint                                               | Required Role                  | Description                                              |
| -------- | ------------------------------------------------------ | ------------------------------ | -------------------------------------------------------- |
| `GET`    | `/api/v1/workspaces/:workspaceId/projects`             | Any Member                     | List/filter workspace projects with completion summaries |
| `POST`   | `/api/v1/workspaces/:workspaceId/projects`             | `OWNER`, `ADMIN`, `MEMBER`     | Create project                                           |
| `GET`    | `/api/v1/projects/:projectId`                          | Any Member                     | Get project details & status counts                      |
| `PATCH`  | `/api/v1/projects/:projectId`                          | `OWNER`, `ADMIN`, Project Lead | Update or archive project                                |
| `DELETE` | `/api/v1/projects/:projectId`                          | `OWNER`, `ADMIN`               | Delete project                                           |
| `GET`    | `/api/v1/projects/:projectId/tasks`                    | Any Member                     | Filter/search/paginate project tasks                     |
| `POST`   | `/api/v1/projects/:projectId/tasks`                    | `OWNER`, `ADMIN`, `MEMBER`     | Create task (validates assignee belongs to workspace)    |
| `GET`    | `/api/v1/tasks/:taskId`                                | Any Member                     | Get full task details                                    |
| `PATCH`  | `/api/v1/tasks/:taskId`                                | `OWNER`, `ADMIN`, `MEMBER`     | Update task fields or Kanban column status               |
| `DELETE` | `/api/v1/tasks/:taskId`                                | `OWNER`, `ADMIN`, Task Creator | Delete task                                              |
| `GET`    | `/api/v1/workspaces/:workspaceId/analytics`            | Any Member                     | Live DB-computed workspace analytics                     |
| `GET`    | `/api/v1/workspaces/:workspaceId/activity`             | Any Member                     | Paginated, filterable workspace activity audit trail     |
| `GET`    | `/api/v1/workspaces/:workspaceId/activity/:activityId` | Any Member                     | Single audit event details (scoped to workspace)         |

#### Example Activity Audit Trail Requests

```bash
# List recent task status changes in a workspace (page 1, 20 items)
curl -b cookies.txt \
  "http://localhost:4000/api/v1/workspaces/<workspaceId>/activity?resourceType=TASK&action=TASK_STATUS_CHANGED&page=1&limit=20"

# Filter activity by date range and actor
curl -b cookies.txt \
  "http://localhost:4000/api/v1/workspaces/<workspaceId>/activity?actorId=<userId>&from=2026-12-01&to=2026-12-31"
```

| `GET` | `/api/v1/workspaces/:workspaceId/analytics` | Any Member | Live DB-computed workspace analytics |

---

## Prerequisites & Local Setup

- **Node.js** `>= 20.0.0` and **npm** `>= 10`
- **PostgreSQL** `>= 15` (or **Docker Desktop** with Docker Compose)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and a strong `JWT_SECRET` (at least 32 characters):

```bash
cp .env.example .env
```

| Variable              | Description                                   | Default / Example                                                        |
| --------------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`        | PostgreSQL connection URL                     | `postgresql://devflow:devflow@localhost:5432/devflow?schema=public`      |
| `TEST_DATABASE_URL`   | Optional isolated test DB URL                 | `postgresql://devflow:devflow@localhost:5432/devflow_test?schema=public` |
| `NODE_ENV`            | Runtime mode                                  | `development`                                                            |
| `API_PORT`            | Express API listening port                    | `4000`                                                                   |
| `JWT_SECRET`          | Secret for signing session JWTs (>= 32 chars) | `replace-with-strong-secret`                                             |
| `JWT_EXPIRES_IN`      | JWT expiration duration                       | `7d`                                                                     |
| `COOKIE_NAME`         | Auth cookie name                              | `devflow_token`                                                          |
| `CORS_ORIGIN`         | Allowed frontend origin(s), comma-separated   | `http://localhost:3000`                                                  |
| `NEXT_PUBLIC_API_URL` | Backend `/api/v1` URL for frontend            | `http://localhost:4000/api/v1`                                           |

### 3. Database Migration & Seed

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

#### Seeded Demo Accounts (Password: `DemoPass123!`)

- `alex.owner@devflow.demo` — `OWNER` of **Core Engineering**
- `maya.admin@devflow.demo` — `ADMIN` of **Core Engineering**, `OWNER` of **Growth Studio**
- `liam.member@devflow.demo` — `MEMBER` of **Core Engineering**
- `sophia.viewer@devflow.demo` — `VIEWER` of **Core Engineering**

### 4. Start Local Development

Run both Next.js (`http://localhost:3000`) and Express (`http://localhost:4000`) concurrently:

```bash
npm run dev
```

---

## Running Tests, Linting & Builds

```bash
# Run API integration tests (Supertest + real PostgreSQL) and Web tests
npm test

# Individual workspace test suites
npm run test:api
npm run test:web

# Lint, format check, typecheck, and production build
npm run lint
npm run format:check
npm run typecheck
npm run build
```

> **Note for API tests**: `apps/api/tests/setup.ts` uses `TEST_DATABASE_URL` if defined (falling back to `DATABASE_URL`). Make sure migrations are deployed to your test database (`DATABASE_URL=<test-db-url> npm run prisma:migrate:deploy`) before running `npm run test:api`.

---

## Docker Compose

Start PostgreSQL, Express API (with automatic `prisma migrate deploy`), and Next.js frontend together:

```bash
docker compose up --build
```

- Web UI: `http://localhost:3000`
- Express API: `http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api/v1/docs`

Stop containers while preserving PostgreSQL volume `devflow_pgdata`:

```bash
docker compose down
```

---

## GitHub Actions CI

The workflow at `.github/workflows/ci.yml` runs on every push and pull request to `main`/`master`:

1. Spins up a `postgres:16-alpine` service container with health checks.
2. Installs dependencies reproducibly via `npm ci`.
3. Generates Prisma Client, runs ESLint, Prettier check, and TypeScript typechecking across both workspaces.
4. Deploys Prisma migrations to the CI Postgres database and executes Vitest + Supertest integration tests and React component tests.
5. Builds both `@devflow/api` and `@devflow/web`.

---

## Troubleshooting

- **`Environment validation failed` on API startup**: Verify `.env` exists at the repository root and `JWT_SECRET` is at least 32 characters long.
- **CORS or `403 Origin not permitted` error**: Ensure `CORS_ORIGIN` in `.env` matches the exact origin of the Next.js frontend (e.g. `http://localhost:3000`).
- **Database connection refused**: Confirm PostgreSQL is running on the host/port configured in `DATABASE_URL` and the target database exists.
- **Cookies not persisting locally**: Access both the frontend (`http://localhost:3000`) and backend (`http://localhost:4000`) on `localhost` consistently rather than mixing `127.0.0.1` and `localhost` across origins.

---

## Screenshots

> Portfolio screenshots can be captured from the running local app (`http://localhost:3000`) for:
>
> - Dashboard Analytics Overview (`/dashboard`)
> - Kanban Board & Task Filters (`/projects/[projectId]`)
> - Team & RBAC Management (`/members`)

---

## Known Limitations & Future Improvements

- **Drag-and-drop intra-column reordering**: Moving tasks across columns persists `status` and appends `position`; drag-reordering _within_ the same column can be extended to persist explicit index swaps.
- **Email delivery**: Workspace invitations generate secure tokens stored in PostgreSQL and surface directly inside the app's pending-invitations banner; integrating an SMTP provider (e.g., Resend/Postmark) would deliver invitation links via email.
- **Real-time updates**: Adding WebSockets / Server-Sent Events would push live Kanban moves to concurrent teammates without manual refresh.
- **Task comments & export**: Adding task comment threads and CSV/JSON export for `ActivityLog` records are natural next extensions.
