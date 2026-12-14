'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Save, Trash2, User as UserIcon } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormControls';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, tasksApi, workspacesApi } from '@/lib/api';
import {
  canWriteInWorkspace,
  formatDate,
  isTaskOverdue,
  isWorkspaceAdmin,
  TASK_PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
  toDateInputValue,
} from '@/lib/format';
import type { TaskItem, TaskPriority, TaskStatus, WorkspaceMember } from '@/types';

export default function TaskDetailPage() {
  const params = useParams<{ taskId: string }>();
  const router = useRouter();
  const { user, activeWorkspace } = useAuth();
  const { showToast } = useToast();
  const taskId = params.taskId;

  const [task, setTask] = useState<TaskItem | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { task: fetched } = await tasksApi.get(taskId);
      setTask(fetched);
      setTitle(fetched.title);
      setDescription(fetched.description ?? '');
      setStatus(fetched.status);
      setPriority(fetched.priority);
      setAssigneeId(fetched.assigneeId ?? '');
      setDueDate(toDateInputValue(fetched.dueDate));

      const { members: wsMembers } = await workspacesApi.listMembers(fetched.project.workspaceId);
      setMembers(wsMembers);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load task');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void loadTask();
  }, [loadTask]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;

    setSaving(true);
    try {
      const { task: updated } = await tasksApi.update(task.id, {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate ? new Date(`${dueDate}T23:59:59.000Z`).toISOString() : null,
      });
      setTask(updated);
      showToast({ variant: 'success', title: 'Task saved' });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to save task',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    setDeleting(true);
    try {
      await tasksApi.delete(task.id);
      showToast({ variant: 'success', title: 'Task deleted' });
      router.push(`/projects/${task.projectId}`);
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not delete task',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  }

  const myMemberRecord = members.find((m) => m.userId === user?.id);
  const effectiveRole = myMemberRecord?.role ?? activeWorkspace?.role;
  const canWrite = canWriteInWorkspace(effectiveRole);
  const canDelete = isWorkspaceAdmin(effectiveRole) || (canWrite && task?.createdById === user?.id);

  return (
    <AppShell
      title={task ? task.title : 'Task Details'}
      subtitle={task ? `Project: ${task.project.name}` : undefined}
    >
      {loading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : error || !task ? (
        <ErrorState
          title="Unable to load task"
          message={error ?? 'Task not found'}
          action={
            <Link href="/projects" className="mt-2 inline-block">
              <Button size="sm" variant="secondary">
                Back to Projects
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <form onSubmit={handleSave}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
                <Link
                  href={`/projects/${task.projectId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-subtle hover:text-brand-600 dark:hover:text-brand-400"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to {task.project.name}
                </Link>
                <div className="flex items-center gap-2">
                  <Badge className={TASK_STATUS_CONFIG[task.status].badgeClass}>
                    {TASK_STATUS_CONFIG[task.status].label}
                  </Badge>
                  <Badge className={TASK_PRIORITY_CONFIG[task.priority].badgeClass}>
                    {TASK_PRIORITY_CONFIG[task.priority].label}
                  </Badge>
                </div>
              </div>

              <CardBody className="space-y-5">
                <FormField id="detail-title" label="Task Title">
                  <Input
                    id="detail-title"
                    type="text"
                    required
                    disabled={!canWrite}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="text-base font-medium"
                  />
                </FormField>

                <FormField id="detail-desc" label="Description">
                  <Textarea
                    id="detail-desc"
                    rows={6}
                    disabled={!canWrite}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Add implementation notes, links, or acceptance criteria..."
                  />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="detail-status" label="Status">
                    <Select
                      id="detail-status"
                      disabled={!canWrite}
                      value={status}
                      onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="DONE">Done</option>
                    </Select>
                  </FormField>

                  <FormField id="detail-priority" label="Priority">
                    <Select
                      id="detail-priority"
                      disabled={!canWrite}
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </Select>
                  </FormField>

                  <FormField id="detail-assignee" label="Assignee">
                    <Select
                      id="detail-assignee"
                      disabled={!canWrite}
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.user.name} ({m.role})
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField id="detail-due" label="Due Date">
                    <Input
                      id="detail-due"
                      type="date"
                      disabled={!canWrite}
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </FormField>
                </div>

                {canWrite && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                    {canDelete ? (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteDialogOpen(true)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete Task
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button type="submit" loading={saving}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      Save Changes
                    </Button>
                  </div>
                )}
              </CardBody>
            </form>
          </Card>

          <Card className="h-fit">
            <CardHeader title="Task Metadata" />
            <CardBody>
              <dl className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <UserIcon
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground-subtle"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-xs text-foreground-subtle">Created by</dt>
                    <dd className="font-medium text-foreground">{task.createdBy.name}</dd>
                    <dd className="truncate text-xs text-foreground-subtle">
                      {task.createdBy.email}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Calendar
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground-subtle"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="text-xs text-foreground-subtle">Due date</dt>
                    <dd
                      className={`font-medium ${
                        isTaskOverdue(task.dueDate, task.status)
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-foreground'
                      }`}
                    >
                      {task.dueDate ? formatDate(task.dueDate) : 'Not scheduled'}
                      {isTaskOverdue(task.dueDate, task.status) && ' (Overdue)'}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-foreground-subtle"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="text-xs text-foreground-subtle">Created at</dt>
                    <dd className="font-medium text-foreground">{formatDate(task.createdAt)}</dd>
                    <dt className="mt-2.5 text-xs text-foreground-subtle">Last updated</dt>
                    <dd className="font-medium text-foreground">{formatDate(task.updatedAt)}</dd>
                  </div>
                </div>
              </dl>
            </CardBody>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Task"
        description={`Permanently delete "${task?.title ?? 'this task'}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
      />
    </AppShell>
  );
}
