import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ActivityPage from './page';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { activityApi } from '@/lib/api';

const mockWorkspace = {
  id: 'ws1',
  name: 'Core Engineering',
  slug: 'core-eng',
  description: 'Core workspace',
  ownerId: 'u1',
  role: 'OWNER' as const,
  memberCount: 2,
  projectCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

vi.mock('next/navigation', () => ({
  usePathname: () => '/activity',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
    workspaces: [mockWorkspace],
    activeWorkspace: mockWorkspace,
    loading: false,
    setActiveWorkspaceId: vi.fn(),
    refreshWorkspaces: vi.fn().mockResolvedValue([]),
    refreshAuth: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...original,
    invitationsApi: {
      listPending: vi.fn().mockResolvedValue({ invitations: [] }),
      accept: vi.fn(),
    },
    workspacesApi: {
      listMembers: vi.fn().mockResolvedValue({
        members: [
          {
            id: 'm1',
            workspaceId: 'ws1',
            userId: 'u1',
            role: 'OWNER',
            joinedAt: '2026-12-01T00:00:00.000Z',
            user: { id: 'u1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
          },
        ],
        invitations: [],
      }),
    },
    activityApi: {
      list: vi.fn(),
      get: vi.fn(),
    },
  };
});

function renderActivity() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <ActivityPage />
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('ActivityPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders activity timeline items with before/after diffs and deleted resource fallback', async () => {
    vi.mocked(activityApi.list).mockResolvedValueOnce({
      items: [
        {
          id: 'act-1',
          workspaceId: 'ws1',
          actorId: 'u1',
          actorName: 'Alex Mercer',
          action: 'TASK_STATUS_CHANGED',
          resourceType: 'TASK',
          resourceId: 'task-1',
          resourceName: 'Audit API Routes',
          summary: 'Moved task "Audit API Routes" from TODO to DONE',
          changes: {
            before: { status: 'TODO' },
            after: { status: 'DONE' },
            context: { projectId: 'p1', projectName: 'Platform v2' },
          },
          createdAt: '2026-12-14T10:00:00.000Z',
          actor: { id: 'u1', name: 'Alex Mercer', avatarUrl: null },
        },
        {
          id: 'act-2',
          workspaceId: 'ws1',
          actorId: null,
          actorName: 'Former Teammate',
          action: 'PROJECT_DELETED',
          resourceType: 'PROJECT',
          resourceId: 'proj-old',
          resourceName: 'Legacy Service',
          summary: 'Deleted project "Legacy Service"',
          changes: { before: { name: 'Legacy Service', status: 'ARCHIVED' } },
          createdAt: '2026-12-13T10:00:00.000Z',
          actor: null,
        },
      ],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });

    renderActivity();

    await waitFor(() => {
      expect(
        screen.getByText('Moved task "Audit API Routes" from TODO to DONE'),
      ).toBeInTheDocument();
    });

    expect(screen.getByText('TODO')).toBeInTheDocument();
    expect(screen.getByText('DONE')).toBeInTheDocument();
    expect(screen.getByText('Legacy Service (deleted)')).toBeInTheDocument();
    expect(screen.getByText('Former Teammate')).toBeInTheDocument();
  });

  it('renders error state and supports action filtering', async () => {
    vi.mocked(activityApi.list)
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockResolvedValueOnce({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      });

    renderActivity();

    await waitFor(() => {
      expect(screen.getByText('Unable to load activity log')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Filter by action'), {
      target: { value: 'TASK_CREATED' },
    });

    await waitFor(() => {
      expect(activityApi.list).toHaveBeenLastCalledWith(
        'ws1',
        expect.objectContaining({ action: 'TASK_CREATED', page: 1 }),
      );
    });
  });
});
