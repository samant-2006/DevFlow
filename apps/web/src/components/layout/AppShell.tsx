'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronRight,
  FolderKanban,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { CreateWorkspaceModal } from '@/components/workspaces/CreateWorkspaceModal';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, invitationsApi } from '@/lib/api';
import { WORKSPACE_ROLE_CONFIG } from '@/lib/format';
import type { Invitation } from '@/types';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/projects', label: 'Projects', icon: FolderKanban },
      { href: '/activity', label: 'Activity', icon: History },
    ],
  },
  {
    label: 'Administration',
    items: [
      { href: '/members', label: 'Team & Roles', icon: Users },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    workspaces,
    activeWorkspace,
    loading,
    setActiveWorkspaceId,
    refreshWorkspaces,
    logout,
  } = useAuth();
  const { showToast } = useToast();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<Invitation[]>([]);
  const [acceptingToken, setAcceptingToken] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const loadPendingInvites = useCallback(async () => {
    if (!user) return;
    try {
      const { invitations } = await invitationsApi.listPending();
      setPendingInvites(invitations);
    } catch {
      // Ignore transient invite check errors
    }
  }, [user]);

  useEffect(() => {
    void loadPendingInvites();
  }, [loadPendingInvites]);

  async function handleAcceptInvite(token: string) {
    setAcceptingToken(token);
    try {
      const result = await invitationsApi.accept(token);
      await refreshWorkspaces();
      setActiveWorkspaceId(result.workspace.id);
      setPendingInvites((prev) => prev.filter((inv) => inv.token !== token));
      showToast({
        variant: 'success',
        title: 'Joined workspace',
        description: `You are now a member of ${result.workspace.name}.`,
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not accept invitation',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setAcceptingToken(null);
    }
  }

  async function handleLogout() {
    try {
      await logout();
      showToast({ variant: 'info', title: 'Signed out' });
      router.push('/login');
    } catch {
      showToast({ variant: 'error', title: 'Failed to sign out' });
    }
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  const renderSidebar = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between border-r border-slate-800/80 bg-sidebar px-3.5 py-4 text-slate-100">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 pt-0.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm ring-1 ring-brand-400/40">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="block text-base font-bold tracking-tight text-white">DevFlow</span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Engineering
              </span>
            </div>
          </Link>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-sidebar-hover hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 lg:hidden"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Workspace Switcher */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </span>
            <button
              type="button"
              onClick={() => setCreateWorkspaceOpen(true)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-brand-300 transition-colors hover:bg-sidebar-hover hover:text-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New
            </button>
          </div>
          {workspaces.length > 0 ? (
            <select
              aria-label="Select active workspace"
              value={activeWorkspace?.id ?? ''}
              onChange={(e) => setActiveWorkspaceId(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/60 px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/20"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name} ({ws.role})
                </option>
              ))}
            </select>
          ) : (
            <Button
              size="sm"
              className="w-full justify-center"
              onClick={() => setCreateWorkspaceOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Workspace
            </Button>
          )}
          {activeWorkspace && (
            <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-400">
              <span>Your Role</span>
              <Badge className={WORKSPACE_ROLE_CONFIG[activeWorkspace.role].badgeClass}>
                {WORKSPACE_ROLE_CONFIG[activeWorkspace.role].label}
              </Badge>
            </div>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav aria-label="Primary navigation" className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileNavOpen(false)}
                    className={`group relative flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                      active
                        ? 'bg-brand-600/20 font-semibold text-white ring-1 ring-brand-500/40'
                        : 'font-medium text-slate-300 hover:bg-sidebar-hover hover:text-white'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-brand-400"
                      />
                    )}
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-brand-300' : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {active && (
                      <ChevronRight className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* User Footer */}
      <div className="border-t border-slate-800/90 pt-3.5">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <Avatar name={user.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-foreground">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {renderSidebar(false)}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-50 w-[80vw] max-w-[272px]">{renderSidebar(true)}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-expanded={mobileNavOpen}
                aria-label="Open navigation menu"
                className="rounded-lg border border-border p-1.5 text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-foreground-subtle sm:text-sm">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <div className="sm:hidden">
                <ThemeToggle compact />
              </div>
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>
              {actions}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {pendingInvites.length > 0 && (
            <div className="mb-6 space-y-2">
              {pendingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/80 px-4 py-3 text-sm text-brand-950 dark:border-brand-800/70 dark:bg-brand-950/50 dark:text-brand-100"
                >
                  <div className="flex items-center gap-2.5">
                    <MailCheck
                      className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{invite.invitedBy.name}</strong> invited you to join{' '}
                      <strong>{invite.workspace?.name}</strong> as <strong>{invite.role}</strong>.
                    </span>
                  </div>
                  <Button
                    size="sm"
                    loading={acceptingToken === invite.token}
                    onClick={() => handleAcceptInvite(invite.token)}
                  >
                    Accept Invitation
                  </Button>
                </div>
              ))}
            </div>
          )}

          {children}
        </main>
      </div>

      <CreateWorkspaceModal
        open={createWorkspaceOpen}
        onClose={() => setCreateWorkspaceOpen(false)}
      />
    </div>
  );
}
