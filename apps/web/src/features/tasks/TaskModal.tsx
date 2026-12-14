'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, tasksApi } from '@/lib/api';
import { toDateInputValue } from '@/lib/format';
import type { TaskItem, TaskPriority, TaskStatus, WorkspaceMember } from '@/types';

interface TaskModalProps {
  open: boolean;
  projectId: string;
  members: WorkspaceMember[];
  initialTask?: TaskItem | null;
  defaultStatus?: TaskStatus;
  onClose: () => void;
  onSaved: (task: TaskItem) => void;
}

export function TaskModal({
  open,
  projectId,
  members,
  initialTask,
  defaultStatus = 'TODO',
  onClose,
  onSaved,
}: TaskModalProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      setTitle(initialTask.title);
      setDescription(initialTask.description ?? '');
      setStatus(initialTask.status);
      setPriority(initialTask.priority);
      setDueDate(toDateInputValue(initialTask.dueDate));
      setAssigneeId(initialTask.assigneeId ?? '');
    } else {
      setTitle('');
      setDescription('');
      setStatus(defaultStatus);
      setPriority('MEDIUM');
      setDueDate('');
      setAssigneeId('');
    }
    setError(null);
  }, [open, initialTask, defaultStatus]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        dueDate: dueDate ? new Date(`${dueDate}T23:59:59.000Z`).toISOString() : null,
        assigneeId: assigneeId || null,
      };

      const { task } = initialTask
        ? await tasksApi.update(initialTask.id, {
            ...payload,
            description: description.trim() ? description.trim() : null,
          })
        : await tasksApi.create(projectId, payload);

      showToast({
        variant: 'success',
        title: initialTask ? 'Task updated' : 'Task created',
        description: task.title,
      });
      onSaved(task);
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save task');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTask ? 'Edit Task' : 'Create Task'}
      description={
        initialTask
          ? 'Update task details, priority, due date, or assignee.'
          : 'Add a new task to this project.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <FormField id="task-title" label="Title">
          <Input
            id="task-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Implement rate limiter on /auth/login"
          />
        </FormField>

        <FormField id="task-desc" label="Description">
          <Textarea
            id="task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance criteria, technical notes, or links..."
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="task-status" label="Status">
            <Select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </Select>
          </FormField>

          <FormField id="task-priority" label="Priority">
            <Select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="task-assignee" label="Assignee">
            <Select
              id="task-assignee"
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

          <FormField id="task-due" label="Due date">
            <Input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {initialTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
