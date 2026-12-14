'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Archive, ArrowLeft, Kanban, List, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { KanbanBoard } from '@/features/kanban/KanbanBoard';
import { TaskModal } from '@/features/tasks/TaskModal';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, projectsApi, tasksApi, workspacesApi } from '@/lib/api';
import {
  canWriteInWorkspace,
  formatDate,
  isTaskOverdue,
  isWorkspaceAdmin,
  PROJECT_STATUS_CONFIG,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
  toDateInputValue,
} from '@/lib/format';
import type {
  ProjectDetail,
  ProjectStatus,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceMember,
} from '@/types';

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const projectId = params.projectId;

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loadingProject, setLoadingProject] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState<TaskStatus>('TODO');

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('ACTIVE');
  const [projTarget, setProjTarget] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const loadProjectAndMembers = useCallback(async () => {
    setLoadingProject(true);
    setError(null);
    try {
      const { project: proj } = await projectsApi.get(projectId);
      setProject(proj);
      setProjName(proj.name);
      setProjDesc(proj.description ?? '');
      setProjStatus(proj.status);
      setProjTarget(toDateInputValue(proj.targetDate));

      const { members: wsMembers } = await workspacesApi.listMembers(proj.workspaceId);
      setMembers(wsMembers);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load project');
    } finally {
      setLoadingProject(false);
    }
  }, [projectId]);

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true);
    try {
      const data = await tasksApi.list(projectId, {
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        assigneeId: assigneeFilter || undefined,
        overdue: overdueOnly || undefined,
      });
      setTasks(data.items);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to load tasks',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setLoadingTasks(false);
    }
  }, [projectId, search, statusFilter, priorityFilter, assigneeFilter, overdueOnly, showToast]);

  useEffect(() => {
    void loadProjectAndMembers();
  }, [loadProjectAndMembers]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function handleMoveTask(taskId: string, nextStatus: TaskStatus) {
    const previousTasks = tasks;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));

    try {
      const { task: updated } = await tasksApi.update(taskId, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      showToast({
        variant: 'success',
        title: 'Task moved',
        description: `Updated status to ${TASK_STATUS_CONFIG[nextStatus].label}.`,
      });
      const { project: refreshed } = await projectsApi.get(projectId);
      setProject(refreshed);
    } catch (err) {
      setTasks(previousTasks);
      showToast({
        variant: 'error',
        title: 'Could not move task',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    }
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    setSavingProject(true);
    try {
      await projectsApi.update(projectId, {
        name: projName.trim(),
        description: projDesc.trim() || null,
        status: projStatus,
        targetDate: projTarget ? new Date(projTarget).toISOString() : null,
      });
      await loadProjectAndMembers();
      setEditProjectOpen(false);
      showToast({ variant: 'success', title: 'Project updated' });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to update project',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingProject(false);
    }
  }

  async function handleArchiveProject() {
    if (!project) return;
    const nextStatus: ProjectStatus = project.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
    try {
      await projectsApi.update(projectId, { status: nextStatus });
      await loadProjectAndMembers();
      showToast({
        variant: 'success',
        title: nextStatus === 'ARCHIVED' ? 'Project archived' : 'Project restored',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Action failed',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    }
  }

  async function handleDeleteProject() {
    setDeletingProject(true);
    try {
      await projectsApi.delete(projectId);
      showToast({ variant: 'success', title: 'Project deleted' });
      router.push('/projects');
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not delete project',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setDeletingProject(false);
      setDeleteDialogOpen(false);
    }
  }

  const canWrite = canWriteInWorkspace(project?.currentUserRole);
  const canAdmin = isWorkspaceAdmin(project?.currentUserRole);

  return (
    <AppShell
      title={project?.name ?? 'Project Workspace'}
      subtitle={
        project
          ? `${project.workspace.name} · ${project.taskSummary.completionRate}% complete`
          : undefined
      }
      actions={
        project && canWrite ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              aria-label="Edit project"
              onClick={() => setEditProjectOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Edit</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setDefaultTaskStatus('TODO');
                setTaskModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Task
            </Button>
          </div>
        ) : undefined
      }
    >
      {loadingProject ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : error || !project ? (
        <ErrorState
          title="Unable to load project"
          message={error ?? 'Project not found'}
          action={
            <Link href="/projects" className="mt-2 inline-block">
              <Button size="sm" variant="secondary">
                Back to Projects
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Summary Card */}
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-subtle hover:text-brand-600 dark:hover:text-brand-400"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  All Projects
                </Link>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold text-foreground">{project.name}</h2>
                  <Badge className={PROJECT_STATUS_CONFIG[project.status].badgeClass}>
                    {PROJECT_STATUS_CONFIG[project.status].label}
                  </Badge>
                </div>
                {project.description && (
                  <p className="max-w-2xl text-sm text-foreground-muted">{project.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canWrite && (
                  <Button size="sm" variant="secondary" onClick={handleArchiveProject}>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    {project.status === 'ARCHIVED' ? 'Unarchive' : 'Archive'}
                  </Button>
                )}
                {canAdmin && (
                  <Button size="sm" variant="danger" onClick={() => setDeleteDialogOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-foreground-subtle">Progress</p>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-brand-600 dark:bg-brand-500 transition-all"
                      style={{ width: `${project.taskSummary.completionRate}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold tabular-nums text-foreground">
                    {project.taskSummary.completionRate}%
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-foreground-subtle">Tasks Breakdown</p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {project.taskSummary.completed} done of {project.taskSummary.total} total
                </p>
              </div>
              <div>
                <p className="text-xs text-foreground-subtle">Target Date</p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {project.targetDate ? formatDate(project.targetDate) : 'Not scheduled'}
                </p>
              </div>
            </div>
          </Card>

          {/* View Switcher & Filters */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs
                ariaLabel="Task view mode"
                value={viewMode}
                onChange={setViewMode}
                options={[
                  {
                    value: 'kanban',
                    label: 'Kanban Board',
                    icon: <Kanban className="h-3.5 w-3.5" aria-hidden="true" />,
                  },
                  {
                    value: 'list',
                    label: 'Task List',
                    icon: <List className="h-3.5 w-3.5" aria-hidden="true" />,
                  },
                ]}
              />

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-foreground-subtle"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search tasks"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="rounded-lg border border-border-strong bg-surface py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-foreground-subtle focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-brand-500 focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DONE">Done</option>
                </select>

                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-brand-500 focus:outline-none"
                >
                  <option value="">All Priorities</option>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>

                <select
                  aria-label="Filter by assignee"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs text-foreground focus:border-brand-500 focus:outline-none"
                >
                  <option value="">All Assignees</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.name}
                    </option>
                  ))}
                </select>

                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-foreground-muted">
                  <input
                    type="checkbox"
                    checked={overdueOnly}
                    onChange={(e) => setOverdueOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-border-strong text-brand-600 focus:ring-brand-500"
                  />
                  Overdue only
                </label>
              </div>
            </div>
          </Card>

          {viewMode === 'kanban' ? (
            <KanbanBoard
              tasks={tasks}
              loading={loadingTasks}
              canWrite={canWrite}
              onMoveTask={handleMoveTask}
              onCreateInColumn={(status) => {
                setEditingTask(null);
                setDefaultTaskStatus(status);
                setTaskModalOpen(true);
              }}
              onEditTask={(task) => {
                setEditingTask(task);
                setTaskModalOpen(true);
              }}
            />
          ) : loadingTasks ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : tasks.length === 0 ? (
            <EmptyState
              title="No tasks found"
              description="Adjust your filters or add a new task to get started."
              action={
                canWrite ? (
                  <Button
                    onClick={() => {
                      setEditingTask(null);
                      setDefaultTaskStatus('TODO');
                      setTaskModalOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Task
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-sm">
                  <thead className="bg-surface-muted/70 text-left text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Assignee</th>
                      <th className="px-4 py-3">Due Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tasks.map((task) => {
                      const overdue = isTaskOverdue(task.dueDate, task.status);
                      return (
                        <tr key={task.id} className="transition-colors hover:bg-surface-muted/40">
                          <td className="px-4 py-3">
                            <Link
                              href={`/tasks/${task.id}`}
                              className="font-semibold text-foreground hover:text-brand-600 dark:hover:text-brand-400"
                            >
                              {task.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={TASK_STATUS_CONFIG[task.status].badgeClass}>
                              {TASK_STATUS_CONFIG[task.status].label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={TASK_PRIORITY_CONFIG[task.priority].badgeClass}>
                              {TASK_PRIORITY_CONFIG[task.priority].label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-foreground-muted">
                            {task.assignee?.name ?? 'Unassigned'}
                          </td>
                          <td
                            className={`px-4 py-3 ${
                              overdue
                                ? 'font-semibold text-rose-600 dark:text-rose-400'
                                : 'text-foreground-muted'
                            }`}
                          >
                            {task.dueDate ? formatDate(task.dueDate) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {project && (
        <TaskModal
          open={taskModalOpen}
          projectId={project.id}
          members={members}
          initialTask={editingTask}
          defaultStatus={defaultTaskStatus}
          onClose={() => setTaskModalOpen(false)}
          onSaved={() => {
            void loadTasks();
            void loadProjectAndMembers();
          }}
        />
      )}

      <Modal open={editProjectOpen} onClose={() => setEditProjectOpen(false)} title="Edit Project">
        <form onSubmit={handleSaveProject} className="space-y-4">
          <FormField id="edit-proj-name" label="Name">
            <Input
              id="edit-proj-name"
              type="text"
              required
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
            />
          </FormField>

          <FormField id="edit-proj-desc" label="Description">
            <Textarea
              id="edit-proj-desc"
              rows={3}
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="edit-proj-status" label="Status">
              <Select
                id="edit-proj-status"
                value={projStatus}
                onChange={(e) => setProjStatus(e.target.value as ProjectStatus)}
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </FormField>

            <FormField id="edit-proj-target" label="Target Date">
              <Input
                id="edit-proj-target"
                type="date"
                value={projTarget}
                onChange={(e) => setProjTarget(e.target.value)}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={() => setEditProjectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingProject}>
              Save Project
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteProject}
        loading={deletingProject}
        title="Delete Project"
        description={`Permanently delete "${project?.name ?? 'this project'}" and all of its tasks? This action cannot be undone.`}
        confirmLabel="Delete Project"
      />
    </AppShell>
  );
}
