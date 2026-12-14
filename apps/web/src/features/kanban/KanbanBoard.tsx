'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Calendar, GripVertical, Pencil, Plus } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate, isTaskOverdue, TASK_PRIORITY_CONFIG, TASK_STATUS_CONFIG } from '@/lib/format';
import type { TaskItem, TaskStatus } from '@/types';

const COLUMNS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

interface KanbanBoardProps {
  tasks: TaskItem[];
  loading: boolean;
  canWrite: boolean;
  onMoveTask: (taskId: string, nextStatus: TaskStatus) => Promise<void>;
  onCreateInColumn: (status: TaskStatus) => void;
  onEditTask: (task: TaskItem) => void;
}

export function KanbanBoard({
  tasks,
  loading,
  canWrite,
  onMoveTask,
  onCreateInColumn,
  onEditTask,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => (
          <div
            key={col}
            className="space-y-3 rounded-xl border border-border bg-surface-muted/70 p-3"
          >
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ))}
      </div>
    );
  }

  async function handleStatusChange(taskId: string, nextStatus: TaskStatus) {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing || existing.status === nextStatus) return;

    setMovingTaskId(taskId);
    try {
      await onMoveTask(taskId, nextStatus);
    } finally {
      setMovingTaskId(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((columnStatus) => {
        const config = TASK_STATUS_CONFIG[columnStatus];
        const columnTasks = tasks.filter((t) => t.status === columnStatus);
        const isDropTarget = dragOverColumn === columnStatus;

        return (
          <section
            key={columnStatus}
            aria-label={`${config.label} column`}
            onDragOver={(e) => {
              if (!canWrite) return;
              e.preventDefault();
              setDragOverColumn(columnStatus);
            }}
            onDragLeave={() => {
              if (dragOverColumn === columnStatus) {
                setDragOverColumn(null);
              }
            }}
            onDrop={(e) => {
              if (!canWrite) return;
              e.preventDefault();
              setDragOverColumn(null);
              const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
              setDraggedTaskId(null);
              if (taskId) {
                void handleStatusChange(taskId, columnStatus);
              }
            }}
            className={`flex min-h-[160px] flex-col rounded-xl border border-t-4 p-3 transition-colors xl:min-h-[380px] ${
              config.columnAccent
            } ${
              isDropTarget
                ? 'border-brand-400 bg-brand-50/70 dark:border-brand-500 dark:bg-brand-950/30'
                : 'border-border bg-surface-muted/60 dark:bg-slate-900/50'
            }`}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${config.dotClass}`} />
                <h3 className="text-sm font-semibold text-foreground">{config.label}</h3>
                <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground-muted">
                  {columnTasks.length}
                </span>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => onCreateInColumn(columnStatus)}
                  title={`Add task to ${config.label}`}
                  aria-label={`Add task to ${config.label}`}
                  className="rounded-lg p-1 text-foreground-subtle transition-colors hover:bg-surface hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-brand-400"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex-1 space-y-2.5">
              {columnTasks.length === 0 ? (
                <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface/60 p-4 text-center text-xs text-foreground-subtle">
                  {canWrite ? 'Drop a task here or click + to add' : 'No tasks in this stage'}
                </div>
              ) : (
                columnTasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  const priorityConfig = TASK_PRIORITY_CONFIG[task.priority];
                  const isMoving = movingTaskId === task.id;

                  return (
                    <article
                      key={task.id}
                      draggable={canWrite && !isMoving}
                      onDragStart={(e) => {
                        setDraggedTaskId(task.id);
                        e.dataTransfer.setData('text/plain', task.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverColumn(null);
                      }}
                      className={`group rounded-xl border border-border bg-surface p-3.5 shadow-card transition-all hover:border-brand-400 hover:shadow-card-hover ${
                        draggedTaskId === task.id ? 'opacity-50 ring-2 ring-brand-500/40' : ''
                      } ${isMoving ? 'animate-pulse' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {canWrite && (
                            <GripVertical
                              className="h-4 w-4 shrink-0 cursor-grab text-foreground-subtle/60 group-hover:text-foreground-subtle"
                              aria-hidden="true"
                            />
                          )}
                          <Badge className={priorityConfig.badgeClass}>
                            {priorityConfig.label}
                          </Badge>
                        </div>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`Edit ${task.title}`}
                            title={`Edit ${task.title}`}
                            className="rounded-md p-1 text-foreground-subtle transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <Link
                        href={`/tasks/${task.id}`}
                        className="mt-2 block text-sm font-semibold text-foreground transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-brand-400"
                      >
                        {task.title}
                      </Link>

                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-foreground-muted">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                        {task.dueDate ? (
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              overdue
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-foreground-subtle'
                            }`}
                          >
                            <Calendar className="h-3 w-3" aria-hidden="true" />
                            {overdue ? 'Overdue · ' : ''}
                            {formatDate(task.dueDate)}
                          </span>
                        ) : (
                          <span className="text-foreground-subtle">No due date</span>
                        )}

                        {task.assignee ? (
                          <Avatar name={task.assignee.name} size="xs" />
                        ) : (
                          <span className="text-[11px] text-foreground-subtle">Unassigned</span>
                        )}
                      </div>

                      {canWrite && (
                        <div className="mt-2.5">
                          <select
                            aria-label={`Change status for ${task.title}`}
                            value={task.status}
                            disabled={isMoving}
                            onChange={(e) =>
                              void handleStatusChange(task.id, e.target.value as TaskStatus)
                            }
                            className="w-full rounded-lg border border-border bg-surface-muted px-2 py-1.5 text-xs font-medium text-foreground focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                          >
                            {COLUMNS.map((s) => (
                              <option key={s} value={s}>
                                Move to: {TASK_STATUS_CONFIG[s].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
