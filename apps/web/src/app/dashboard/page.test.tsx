import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from './page';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { analyticsApi, invitationsApi } from '@/lib/api';

const mockAuthState: {
  user: { id: string; name: string; email: string; avatarUrl: string | null } | null;
  workspaces: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    ownerId: string;
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
    memberCount: number;
    projectCount: number;
    createdAt: string;
    updatedAt: string;
  }>;
  activeWorkspace: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    ownerId: string;
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
    memberCount: number;
    projectCount: number;
    createdAt: string;
    updatedAt: string;
  } | null;
  loading: boolean;
} = {
  user: { id: 'u1', name: 'Alex Mercer', email: 'alex@devflow.demo', avatarUrl: null },
  workspaces: [],
  activeWorkspace: null,
  loading: false,
};

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    ...mockAuthState,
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
    analyticsApi: {
      getWorkspaceAnalytics: vi.fn(),
    },
  };
});

function renderDashboard() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <DashboardPage />
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.activeWorkspace = {
      id: 'ws1',
      name: 'Core Engineering',
      slug: 'core-eng',
      description: 'Core team',
      ownerId: 'u1',
      role: 'OWNER',
      memberCount: 4,
      projectCount: 2,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    mockAuthState.workspaces = [mockAuthState.activeWorkspace];
  });

  it('guides the user when no workspace is selected', async () => {
    mockAuthState.activeWorkspace = null;
    mockAuthState.workspaces = [];

    renderDashboard();

    await waitFor(() => {
      expect(invitationsApi.listPending).toHaveBeenCalled();
    });
    expect(screen.getByText('No workspace selected')).toBeInTheDocument();
  });

  it('renders error state when analytics request fails', async () => {
    vi.mocked(analyticsApi.getWorkspaceAnalytics).mockRejectedValueOnce(new Error('Network down'));

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('Unable to load dashboard analytics')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('renders live analytics KPIs, charts, and project breakdown from API data', async () => {
    vi.mocked(analyticsApi.getWorkspaceAnalytics).mockResolvedValueOnce({
      summary: {
        totalProjects: 3,
        activeProjects: 2,
        archivedProjects: 1,
        totalTasks: 10,
        completedTasks: 4,
        pendingTasks: 6,
        overdueTasks: 2,
        completionRate: 40,
      },
      tasksByStatus: { TODO: 2, IN_PROGRESS: 3, IN_REVIEW: 1, DONE: 4 },
      tasksByPriority: { LOW: 1, MEDIUM: 4, HIGH: 3, URGENT: 2 },
      projectBreakdown: [
        {
          projectId: 'p1',
          name: 'DevFlow Platform v2',
          status: 'ACTIVE',
          totalTasks: 10,
          completedTasks: 4,
          pendingTasks: 6,
          overdueTasks: 2,
          completionRate: 40,
        },
      ],
      upcomingDeadlines: [],
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('DevFlow Platform v2')).toBeInTheDocument();
    });

    expect(screen.getAllByText('40%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Total Projects')).toBeInTheDocument();
    expect(screen.getByText('Completion Progress')).toBeInTheDocument();
    expect(screen.getByText('Tasks by Status')).toBeInTheDocument();
    expect(screen.getByText('Tasks by Priority')).toBeInTheDocument();
  });
});
