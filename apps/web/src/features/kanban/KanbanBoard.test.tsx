import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KanbanBoard } from './KanbanBoard';
import type { TaskItem } from '@/types';

const SAMPLE_TASKS: TaskItem[] = [
  {
    id: 'task-1',
    projectId: 'proj-1',
    title: 'Configure Prisma schema',
    description: 'Normalize relational models',
    status: 'TODO',
    priority: 'HIGH',
    position: 0,
    dueDate: null,
    assigneeId: 'user-1',
    createdById: 'user-1',
    assignee: { id: 'user-1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
    createdBy: { id: 'user-1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
    project: { id: 'proj-1', name: 'DevFlow', workspaceId: 'ws-1', status: 'ACTIVE' },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'task-2',
    projectId: 'proj-1',
    title: 'Implement auth cookie',
    description: null,
    status: 'DONE',
    priority: 'URGENT',
    position: 0,
    dueDate: null,
    assigneeId: null,
    createdById: 'user-1',
    assignee: null,
    createdBy: { id: 'user-1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
    project: { id: 'proj-1', name: 'DevFlow', workspaceId: 'ws-1', status: 'ACTIVE' },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('KanbanBoard', () => {
  it('renders columns, empty states, task edit action, and calls onMoveTask on status change', async () => {
    const onMoveTask = vi.fn().mockResolvedValue(undefined);
    const onCreateInColumn = vi.fn();
    const onEditTask = vi.fn();

    render(
      <KanbanBoard
        tasks={SAMPLE_TASKS}
        loading={false}
        canWrite={true}
        onMoveTask={onMoveTask}
        onCreateInColumn={onCreateInColumn}
        onEditTask={onEditTask}
      />,
    );

    expect(screen.getByText('To Do')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('In Review')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();

    expect(screen.getByText('Configure Prisma schema')).toBeInTheDocument();
    expect(screen.getByText('Implement auth cookie')).toBeInTheDocument();
    expect(screen.getAllByText('Drop a task here or click + to add')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Edit Configure Prisma schema' }));
    expect(onEditTask).toHaveBeenCalledWith(SAMPLE_TASKS[0]);

    const statusSelect = screen.getByLabelText('Change status for Configure Prisma schema');
    fireEvent.change(statusSelect, { target: { value: 'IN_PROGRESS' } });

    await waitFor(() => {
      expect(onMoveTask).toHaveBeenCalledWith('task-1', 'IN_PROGRESS');
    });
  });
});
