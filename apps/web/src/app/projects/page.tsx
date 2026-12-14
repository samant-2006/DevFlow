'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, FolderKanban, Plus, Search, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input, Select } from '@/components/ui/FormControls';
import { Skeleton } from '@/components/ui/Skeleton';
import { CreateProjectModal } from '@/features/projects/CreateProjectModal';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, projectsApi } from '@/lib/api';
import { canWriteInWorkspace, formatDate, PROJECT_STATUS_CONFIG } from '@/lib/format';
import type { ProjectStatus, ProjectSummary } from '@/types';

export default function ProjectsPage() {
  const { activeWorkspace } = useAuth();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | ''>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!activeWorkspace) {
      setProjects([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await projectsApi.list(activeWorkspace.id, {
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        includeArchived,
      });
      setProjects(data.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, search, statusFilter, includeArchived]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const canWrite = canWriteInWorkspace(activeWorkspace?.role);

  return (
    <AppShell
      title="Projects"
      subtitle={
        activeWorkspace
          ? `Manage initiatives and deliverables in ${activeWorkspace.name}`
          : 'Select or create a workspace to view projects'
      }
      actions={
        activeWorkspace && canWrite ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Project
          </Button>
        ) : undefined
      }
    >
      {!activeWorkspace ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" aria-hidden="true" />}
          title="No workspace selected"
          description="Create or select a workspace from the sidebar first."
        />
      ) : (
        <div className="space-y-6">
          {/* Search & Filters */}
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-foreground-subtle"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search projects"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects by name or description..."
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Select
                  aria-label="Filter projects by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | '')}
                  className="w-auto min-w-[160px]"
                >
                  <option value="">All active statuses</option>
                  <option value="PLANNING">Planning</option>
                  <option value="ACTIVE">Active</option>
                  <option value="ON_HOLD">On Hold</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground-muted">
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(e) => setIncludeArchived(e.target.checked)}
                    className="h-4 w-4 rounded border-border-strong text-brand-600 focus:ring-brand-500"
                  />
                  Include archived
                </label>
              </div>
            </div>
          </Card>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-48 rounded-xl" />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Error loading projects" message={error} onRetry={loadProjects} />
          ) : projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-6 w-6" aria-hidden="true" />}
              title="No matching projects"
              description={
                search || statusFilter
                  ? 'Try adjusting your search or status filter.'
                  : 'Create your first project to start tracking tasks on a Kanban board.'
              }
              action={
                canWrite ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create Project
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-card transition-all hover:border-brand-400 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-foreground transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400">
                        {project.name}
                      </h2>
                      <Badge className={PROJECT_STATUS_CONFIG[project.status].badgeClass}>
                        {PROJECT_STATUS_CONFIG[project.status].label}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-foreground-muted">
                      {project.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-border pt-4">
                    <div>
                      <div className="flex items-center justify-between text-xs text-foreground-subtle">
                        <span>
                          {project.taskSummary.completed} / {project.taskSummary.total} tasks
                        </span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {project.taskSummary.completionRate}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-brand-600 dark:bg-brand-500 transition-all"
                          style={{ width: `${project.taskSummary.completionRate}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-foreground-subtle">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {project.targetDate ? formatDate(project.targetDate) : 'No target'}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {activeWorkspace && (
        <CreateProjectModal
          open={createOpen}
          workspaceId={activeWorkspace.id}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            void loadProjects();
          }}
        />
      )}
    </AppShell>
  );
}
