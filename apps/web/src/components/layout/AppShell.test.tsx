import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { invitationsApi } from '@/lib/api';

const mockReplace = vi.fn();
const mockPush = vi.fn();
const mockSetActiveWorkspaceId = vi.fn();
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
  workspaces: [
    {
      id: 'ws1',
      name: 'Core Engineering',
      slug: 'core-eng',
      description: 'Core workspace',
      ownerId: 'u1',
      role: 'OWNER',
      memberCount: 3,
      projectCount: 2,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'ws2',
      name: 'Platform Ops',
      slug: 'platform-ops',
      description: null,
      ownerId: 'u1',
      role: 'ADMIN',
      memberCount: 2,
      projectCount: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  activeWorkspace: null,
  loading: false,
};
mockAuthState.activeWorkspace = mockAuthState.workspaces[0];

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    ...mockAuthState,
    setActiveWorkspaceId: mockSetActiveWorkspaceId,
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
  };
});

describe('AppShell', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockSetActiveWorkspaceId.mockReset();
    mockAuthState.user = {
      id: 'u1',
      name: 'Alex Mercer',
      email: 'alex@devflow.demo',
      avatarUrl: null,
    };
    mockAuthState.loading = false;
    mockAuthState.activeWorkspace = mockAuthState.workspaces[0];
  });

  it('renders sidebar links, marks active page, and handles workspace selection and mobile menu', async () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AppShell title="Dashboard">
            <div>Protected Content</div>
          </AppShell>
        </ToastProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(invitationsApi.listPending).toHaveBeenCalled();
    });

    const dashboardLink = screen.getByRole('link', { name: 'Dashboard' });
    expect(dashboardLink).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Activity' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Team & Roles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Protected Content')).toBeInTheDocument();

    const wsSelect = screen.getByLabelText('Select active workspace');
    fireEvent.change(wsSelect, { target: { value: 'ws2' } });
    expect(mockSetActiveWorkspaceId).toHaveBeenCalledWith('ws2');

    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(menuButton);
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument();
  });

  it('redirects unauthenticated users without exposing protected content', () => {
    mockAuthState.user = null;
    mockAuthState.loading = false;

    render(
      <ThemeProvider>
        <ToastProvider>
          <AppShell title="Dashboard">
            <div>Secret Workspace Data</div>
          </AppShell>
        </ToastProvider>
      </ThemeProvider>,
    );

    expect(screen.queryByText('Secret Workspace Data')).not.toBeInTheDocument();
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });
});
