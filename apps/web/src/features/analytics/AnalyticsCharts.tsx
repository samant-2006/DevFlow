'use client';

import React from 'react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { TASK_PRIORITY_CONFIG, TASK_STATUS_CONFIG } from '@/lib/format';
import type { TaskPriority, TaskStatus, WorkspaceAnalytics } from '@/types';

const STATUS_ORDER: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
const PRIORITY_ORDER: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export function AnalyticsCharts({ analytics }: { analytics: WorkspaceAnalytics }) {
  const { summary, tasksByStatus, tasksByPriority } = analytics;
  const maxStatus = Math.max(1, ...STATUS_ORDER.map((s) => tasksByStatus[s]));
  const maxPriority = Math.max(1, ...PRIORITY_ORDER.map((p) => tasksByPriority[p]));
  const totalTasks = Math.max(1, summary.totalTasks);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (summary.completionRate / 100) * circumference;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Completion Donut */}
      <Card>
        <CardHeader
          title="Completion Progress"
          description="Completed vs. pending tasks across projects"
        />
        <CardBody>
          <div className="flex items-center gap-6">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg
                role="img"
                aria-label={`Overall completion rate ${summary.completionRate}%`}
                className="h-28 w-28 -rotate-90"
                viewBox="0 0 110 110"
              >
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  className="stroke-surface-muted dark:stroke-slate-800"
                  strokeWidth="12"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  className="stroke-brand-600 dark:stroke-brand-500 transition-all duration-300"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={progressOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold tabular-nums text-foreground">
                  {summary.completionRate}%
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wider text-foreground-subtle">
                  Done
                </span>
              </div>
            </div>

            <dl className="flex-1 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-foreground-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-600 dark:bg-brand-500" />
                  Completed
                </dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {summary.completedTasks}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-foreground-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  Pending
                </dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {summary.pendingTasks}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-foreground-muted">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Overdue
                </dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    summary.overdueTasks > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-foreground'
                  }`}
                >
                  {summary.overdueTasks}
                </dd>
              </div>
            </dl>
          </div>
        </CardBody>
      </Card>

      {/* Status Distribution */}
      <Card>
        <CardHeader
          title="Tasks by Status"
          description="Live workflow distribution across columns"
        />
        <CardBody className="space-y-3.5">
          {STATUS_ORDER.map((status) => {
            const count = tasksByStatus[status];
            const barWidth = count > 0 ? Math.max(6, Math.round((count / maxStatus) * 100)) : 0;
            const sharePct = summary.totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
            const config = TASK_STATUS_CONFIG[status];

            return (
              <div key={status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-foreground-muted">
                    <span className={`h-2 w-2 rounded-full ${config.dotClass}`} />
                    {config.label}
                  </span>
                  <span className="tabular-nums text-foreground">
                    <strong className="font-semibold">{count}</strong>{' '}
                    <span className="text-foreground-subtle">({sharePct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${config.dotClass}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>

      {/* Priority Distribution */}
      <Card>
        <CardHeader
          title="Tasks by Priority"
          description="Urgency breakdown across workspace tasks"
        />
        <CardBody className="space-y-3.5">
          {PRIORITY_ORDER.map((priority) => {
            const count = tasksByPriority[priority];
            const barWidth = count > 0 ? Math.max(6, Math.round((count / maxPriority) * 100)) : 0;
            const sharePct = summary.totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
            const config = TASK_PRIORITY_CONFIG[priority];

            return (
              <div key={priority} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground-muted">{config.label}</span>
                  <span className="tabular-nums text-foreground">
                    <strong className="font-semibold">{count}</strong>{' '}
                    <span className="text-foreground-subtle">({sharePct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${config.barClass}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}
