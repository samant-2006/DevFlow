'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input, Select } from '@/components/ui/FormControls';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { activityApi, ApiClientError, workspacesApi } from '@/lib/api';
import {
  ACTIVITY_ACTION_CONFIG,
  ACTIVITY_RESOURCE_LABELS,
  formatChangeValue,
  formatDateTime,
} from '@/lib/format';
import type {
  ActivityAction,
  ActivityChanges,
  ActivityLogItem,
  ActivityResourceType,
  PaginationMeta,
  WorkspaceMember,
} from '@/types';

const ACTION_OPTIONS = Object.keys(ACTIVITY_ACTION_CONFIG) as ActivityAction[];
const RESOURCE_OPTIONS = Object.keys(ACTIVITY_RESOURCE_LABELS) as ActivityResourceType[];

function extractDiffRows(changes: ActivityChanges | null) {
  if (!changes) return [];
  const before = changes.before ?? {};
  const after = changes.after ?? {};
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));

  return keys.map((key) => ({
    field: key,
    hasBefore: key in before,
    hasAfter: key in after,
    beforeVal: formatChangeValue(before[key]),
    afterVal: formatChangeValue(after[key]),
  }));
}

function getResourceHref(item: ActivityLogItem): string | null {
  if (item.action === 'PROJECT_DELETED' || item.action === 'TASK_DELETED') {
    return null;
  }
  if (item.resourceType === 'PROJECT') {
    return `/projects/${item.resourceId}`;
  }
  if (item.resourceType === 'TASK') {
    return `/tasks/${item.resourceId}`;
  }
  if (item.resourceType === 'MEMBERSHIP') {
    return '/members';
  }
  if (item.resourceType === 'WORKSPACE') {
    return '/settings';
  }
  return null;
}

export default function ActivityPage() {
  const { activeWorkspace } = useAuth();

  const [events, setEvents] = useState<ActivityLogItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<ActivityAction | ''>('');
  const [resourceFilter, setResourceFilter] = useState<ActivityResourceType | ''>('');
  const [actorFilter, setActorFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const loadMembers = useCallback(async () => {
    if (!activeWorkspace) {
      setMembers([]);
      return;
    }
    try {
      const data = await workspacesApi.listMembers(activeWorkspace.id);
      setMembers(data.members);
    } catch {
      // Non-blocking: actor filter remains optional
    }
  }, [activeWorkspace]);

  const loadActivity = useCallback(async () => {
    if (!activeWorkspace) {
      setEvents([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await activityApi.list(activeWorkspace.id, {
        search: search.trim() || undefined,
        action: actionFilter || undefined,
        resourceType: resourceFilter || undefined,
        actorId: actorFilter || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        page,
        limit: 20,
      });
      setEvents(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load activity audit log');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, search, actionFilter, resourceFilter, actorFilter, fromDate, toDate, page]);

  useEffect(() => {
    setPage(1);
  }, [activeWorkspace?.id, search, actionFilter, resourceFilter, actorFilter, fromDate, toDate]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const hasActiveFilters = Boolean(
    search || actionFilter || resourceFilter || actorFilter || fromDate || toDate,
  );

  function resetFilters() {
    setSearch('');
    setActionFilter('');
    setResourceFilter('');
    setActorFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  return (
    <AppShell
      title="Activity Audit Trail"
      subtitle={
        activeWorkspace
          ? `Server-recorded history of projects, tasks, and membership changes in ${activeWorkspace.name}`
          : 'Select a workspace to inspect audit history'
      }
    >
      {!activeWorkspace ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden="true" />}
          title="No workspace selected"
          description="Create or select a workspace from the sidebar to inspect its activity audit trail."
        />
      ) : (
        <div className="space-y-6">
          {/* Filter Controls */}
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-foreground-subtle"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search activity"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search summary, resource, or actor..."
                  className="pl-9"
                />
              </div>

              <Select
                aria-label="Filter by action"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as ActivityAction | '')}
              >
                <option value="">All Actions</option>
                {ACTION_OPTIONS.map((action) => (
                  <option key={action} value={action}>
                    {ACTIVITY_ACTION_CONFIG[action].label}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by resource type"
                value={resourceFilter}
                onChange={(e) => setResourceFilter(e.target.value as ActivityResourceType | '')}
              >
                <option value="">All Resources</option>
                {RESOURCE_OPTIONS.map((resource) => (
                  <option key={resource} value={resource}>
                    {ACTIVITY_RESOURCE_LABELS[resource]}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by actor"
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
              >
                <option value="">All Actors</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name}
                  </option>
                ))}
              </Select>

              <div className="flex items-center gap-2">
                {hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={resetFilters}
                    className="w-full"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                ) : (
                  <div className="flex w-full items-center justify-end text-xs font-medium text-foreground-subtle">
                    {pagination.total} event{pagination.total === 1 ? '' : 's'}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs">
              <span className="font-medium text-foreground-subtle">Date range:</span>
              <div className="flex items-center gap-2">
                <label htmlFor="activity-from" className="text-foreground-subtle">
                  From
                </label>
                <input
                  id="activity-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs text-foreground focus:border-brand-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="activity-to" className="text-foreground-subtle">
                  To
                </label>
                <input
                  id="activity-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs text-foreground focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>
          </Card>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : error ? (
            <ErrorState
              title="Unable to load activity log"
              message={error}
              onRetry={loadActivity}
            />
          ) : events.length === 0 ? (
            <EmptyState
              icon={<History className="h-6 w-6" aria-hidden="true" />}
              title="No activity events found"
              description={
                hasActiveFilters
                  ? 'Try broadening your filters or resetting the date range.'
                  : 'Actions such as creating projects, moving Kanban tasks, and managing members will appear here.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <Card className="overflow-hidden">
                <ol aria-label="Workspace activity timeline" className="divide-y divide-border">
                  {events.map((item) => {
                    const actionConfig = ACTIVITY_ACTION_CONFIG[item.action];
                    const diffRows = extractDiffRows(item.changes);
                    const href = getResourceHref(item);
                    const projectContext = item.changes?.context?.projectName;

                    return (
                      <li
                        key={item.id}
                        className="px-5 py-4 transition-colors hover:bg-surface-muted/30"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 items-start gap-3">
                            <Avatar name={item.actor?.name ?? item.actorName} size="md" />
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">
                                  {item.actor?.name ?? item.actorName}
                                </span>
                                <Badge className={actionConfig.badgeClass}>
                                  {actionConfig.label}
                                </Badge>
                                <Badge>{ACTIVITY_RESOURCE_LABELS[item.resourceType]}</Badge>
                                {typeof projectContext === 'string' && (
                                  <span className="text-xs text-foreground-subtle">
                                    in {projectContext}
                                  </span>
                                )}
                              </div>

                              <p className="text-sm text-foreground-muted">{item.summary}</p>

                              <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-subtle">
                                <span>Resource:</span>
                                {href ? (
                                  <Link
                                    href={href}
                                    className="font-medium text-brand-600 hover:underline dark:text-brand-400"
                                  >
                                    {item.resourceName ?? item.resourceId}
                                  </Link>
                                ) : (
                                  <span className="font-medium text-foreground-muted">
                                    {item.resourceName ?? item.resourceId}
                                    {(item.action === 'PROJECT_DELETED' ||
                                      item.action === 'TASK_DELETED') &&
                                      ' (deleted)'}
                                  </span>
                                )}
                              </div>

                              {diffRows.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2 pt-1">
                                  {diffRows.map((row) => (
                                    <div
                                      key={row.field}
                                      className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface-muted/60 px-2.5 py-1 text-xs"
                                    >
                                      <span className="font-semibold text-foreground-muted">
                                        {row.field}:
                                      </span>
                                      {row.hasBefore && row.hasAfter ? (
                                        <>
                                          <span className="line-through text-rose-600 dark:text-rose-400">
                                            {row.beforeVal}
                                          </span>
                                          <ArrowRight
                                            className="h-3 w-3 text-foreground-subtle"
                                            aria-hidden="true"
                                          />
                                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                            {row.afterVal}
                                          </span>
                                        </>
                                      ) : row.hasAfter ? (
                                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                          {row.afterVal}
                                        </span>
                                      ) : (
                                        <span className="text-rose-600 dark:text-rose-400">
                                          {row.beforeVal}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <time
                            dateTime={item.createdAt}
                            className="inline-flex shrink-0 items-center gap-1.5 text-xs text-foreground-subtle"
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatDateTime(item.createdAt)}
                          </time>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Card>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-foreground-subtle">
                  Showing page <strong className="text-foreground">{pagination.page}</strong> of{' '}
                  <strong className="text-foreground">{pagination.totalPages}</strong> (
                  {pagination.total} total events)
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
