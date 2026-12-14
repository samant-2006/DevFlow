'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { CreateWorkspaceModal } from '@/components/workspaces/CreateWorkspaceModal';
import { AnalyticsCharts } from '@/features/analytics/AnalyticsCharts';
import { CreateProjectModal } from '@/features/projects/CreateProjectModal';
import { useAuth } from '@/hooks/useAuth';
import { analyticsApi, ApiClientError } from '@/lib/api';
import {
  canWriteInWorkspace,
  formatDate,
  PROJECT_STATUS_CONFIG,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
} from '@/lib/format';
import type { WorkspaceAnalytics } from '@/types';

export default function DashboardPage() {
  const { activeWorkspace } = useAuth();
  const [analytics, setAnalytics] = useState<WorkspaceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!activeWorkspace) {
      setAnalytics(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await analyticsApi.getWorkspaceAnalytics(activeWorkspace.id);
      setAnalytics(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const canWrite = canWriteInWorkspace(activeWorkspace?.role);

  return (
    <AppShell
      title={activeWorkspace ? `${activeWorkspace.name} Overview` : 'Dashboard'}
      subtitle={
        activeWorkspace?.description ??
        'Real-time project progress, task throughput, and deadline visibility.'
      }
      actions={
        activeWorkspace && canWrite ? (
          <Button size="sm" onClick={() => setCreateProjectOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Project
          </Button>
        ) : undefined
      }
    >
      {!activeWorkspace ? (
        <>
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" aria-hidden="true" />}
            title="No workspace selected"
            description="Create your first workspace to organize projects, invite teammates, and view live task analytics."
            action={
              <Button onClick={() => setCreateWorkspaceOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Workspace
              </Button>
            }
          />
          <CreateWorkspaceModal
            open={createWorkspaceOpen}
            onClose={() => setCreateWorkspaceOpen(false)}
          />
        </>
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load dashboard analytics"
          message={error}
          onRetry={loadAnalytics}
        />
      ) : analytics ? (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
                  Total Projects
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
                {analytics.summary.totalProjects}
              </p>
              <p className="mt-1 text-xs text-foreground-subtle">
                {analytics.summary.activeProjects} active · {analytics.summary.archivedProjects}{' '}
                archived
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
                  Total Tasks
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                  <ListTodo className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
                {analytics.summary.totalTasks}
              </p>
              <p className="mt-1 text-xs text-foreground-subtle">
                {analytics.summary.pendingTasks} pending across projects
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
                  Completed Tasks
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {analytics.summary.completedTasks}
              </p>
              <p className="mt-1 text-xs text-foreground-subtle">
                {analytics.summary.completionRate}% overall completion rate
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
                  Overdue Tasks
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-3 text-3xl font-bold tabular-nums ${
                  analytics.summary.overdueTasks > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-foreground'
                }`}
              >
                {analytics.summary.overdueTasks}
              </p>
              <p className="mt-1 text-xs text-foreground-subtle">Open tasks past due date</p>
            </Card>
          </div>

          {/* Live Charts */}
          <AnalyticsCharts analytics={analytics} />

          {/* Project Breakdown & Deadlines */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Project Progress"
                description="Task completion per project"
                action={
                  <Link
                    href="/projects"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                  >
                    View all
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <CardBody>
                {analytics.projectBreakdown.length === 0 ? (
                  <p className="text-sm text-foreground-subtle">
                    No projects in this workspace yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {analytics.projectBreakdown.map((proj) => (
                      <Link
                        key={proj.projectId}
                        href={`/projects/${proj.projectId}`}
                        className="block rounded-xl border border-border bg-surface-muted/40 p-3.5 transition-colors hover:border-brand-300 hover:bg-surface-muted dark:hover:border-brand-700"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-foreground">
                            {proj.name}
                          </span>
                          <Badge className={PROJECT_STATUS_CONFIG[proj.status].badgeClass}>
                            {PROJECT_STATUS_CONFIG[proj.status].label}
                          </Badge>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-xs text-foreground-subtle">
                          <span>
                            {proj.completedTasks} / {proj.totalTasks} tasks done
                            {proj.overdueTasks > 0 && (
                              <span className="ml-2 font-medium text-rose-600 dark:text-rose-400">
                                · {proj.overdueTasks} overdue
                              </span>
                            )}
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {proj.completionRate}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-brand-600 dark:bg-brand-500 transition-all"
                            style={{ width: `${proj.completionRate}%` }}
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Upcoming & Overdue Deadlines"
                description="Next open tasks sorted by due date"
                action={<Clock className="h-4 w-4 text-foreground-subtle" aria-hidden="true" />}
              />
              <CardBody>
                {analytics.upcomingDeadlines.length === 0 ? (
                  <p className="text-sm text-foreground-subtle">
                    No open tasks with due dates scheduled.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {analytics.upcomingDeadlines.map((item) => (
                      <Link
                        key={item.id}
                        href={`/tasks/${item.id}`}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 transition-colors hover:bg-surface-muted/40 rounded-lg px-2 -mx-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-foreground-subtle">
                            {item.projectName}
                            {item.assigneeName ? ` · ${item.assigneeName}` : ' · Unassigned'}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className={`text-xs font-semibold ${
                              item.isOverdue
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-foreground-muted'
                            }`}
                          >
                            {item.isOverdue ? 'Overdue · ' : ''}
                            {formatDate(item.dueDate)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge className={TASK_PRIORITY_CONFIG[item.priority].badgeClass}>
                              {TASK_PRIORITY_CONFIG[item.priority].label}
                            </Badge>
                            <Badge className={TASK_STATUS_CONFIG[item.status].badgeClass}>
                              {TASK_STATUS_CONFIG[item.status].label}
                            </Badge>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      ) : null}

      {activeWorkspace && (
        <CreateProjectModal
          open={createProjectOpen}
          workspaceId={activeWorkspace.id}
          onClose={() => setCreateProjectOpen(false)}
          onCreated={() => {
            void loadAnalytics();
          }}
        />
      )}
    </AppShell>
  );
}
