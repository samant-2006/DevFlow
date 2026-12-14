'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Kanban,
  Layers,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';

const FEATURES = [
  {
    icon: Users,
    title: 'Multi-Tenant Workspaces & RBAC',
    description:
      'Enforce OWNER, ADMIN, MEMBER, and VIEWER permissions server-side across workspaces, invitations, projects, and tasks.',
  },
  {
    icon: Kanban,
    title: 'Interactive Kanban Workflows',
    description:
      'Move tasks seamlessly across To Do, In Progress, In Review, and Done columns with instant PostgreSQL persistence.',
  },
  {
    icon: BarChart3,
    title: 'Live Database Analytics',
    description:
      'Track completion percentages, overdue tasks, priority distribution, and per-project progress directly from SQL records.',
  },
  {
    icon: ShieldCheck,
    title: 'Security-First Architecture',
    description:
      'HTTP-only JWT cookies, bcrypt password hashing, origin CSRF verification, Zod validation, and rate-limited auth endpoints.',
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-foreground">
      <header className="border-b border-border bg-surface/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight text-foreground">DevFlow</span>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeToggle compact />
            {!loading && user ? (
              <Link href="/dashboard">
                <Button size="sm">
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button size="sm" variant="ghost">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 dark:border-brand-800/80 dark:bg-brand-950/60 dark:text-brand-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Next.js · Express · PostgreSQL · Prisma
          </span>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Ship engineering projects with clarity and access control.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-foreground-muted sm:text-lg">
            DevFlow is a collaborative project management platform featuring isolated team
            workspaces, server-enforced RBAC, Kanban execution, and real-time analytics.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href={user ? '/dashboard' : '/register'}>
              <Button size="lg">
                {user ? 'Open Workspace' : 'Create Free Account'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="secondary">
                Sign In with Demo Account
              </Button>
            </Link>
          </div>
        </div>

        <section className="mt-16 grid gap-5 sm:grid-cols-2">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border border-border bg-surface p-6 shadow-card transition-colors hover:border-border-strong"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-foreground">{feature.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground-muted">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
