'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MailPlus, Shield, Trash2, UserCheck, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input, Select } from '@/components/ui/FormControls';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, workspacesApi } from '@/lib/api';
import { formatDate, isWorkspaceAdmin, WORKSPACE_ROLE_CONFIG } from '@/lib/format';
import type { Invitation, WorkspaceMember, WorkspaceRole } from '@/types';

const ROLE_ORDER: WorkspaceRole[] = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'];

export default function MembersPage() {
  const { user, activeWorkspace } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, 'OWNER'>>('MEMBER');
  const [inviteMode, setInviteMode] = useState<'invite' | 'direct'>('invite');
  const [submitting, setSubmitting] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);
  const [removingMember, setRemovingMember] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!activeWorkspace) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await workspacesApi.listMembers(activeWorkspace.id);
      setMembers(data.members);
      setInvitations(data.invitations);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  async function handleAddOrInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;

    setSubmitting(true);
    try {
      if (inviteMode === 'direct') {
        await workspacesApi.addMember(activeWorkspace.id, {
          email: inviteEmail.trim(),
          role: inviteRole,
        });
        showToast({ variant: 'success', title: 'Member added to workspace' });
      } else {
        await workspacesApi.createInvitation(activeWorkspace.id, {
          email: inviteEmail.trim(),
          role: inviteRole,
        });
        showToast({
          variant: 'success',
          title: 'Invitation sent',
          description: `Pending invitation created for ${inviteEmail.trim()}.`,
        });
      }
      setInviteEmail('');
      await loadMembers();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Action failed',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(memberId: string, role: Exclude<WorkspaceRole, 'OWNER'>) {
    if (!activeWorkspace) return;
    try {
      await workspacesApi.updateMemberRole(activeWorkspace.id, memberId, role);
      showToast({ variant: 'success', title: 'Role updated' });
      await loadMembers();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not update role',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    }
  }

  async function handleConfirmRemoveMember() {
    if (!activeWorkspace || !memberToRemove) return;
    setRemovingMember(true);
    try {
      await workspacesApi.removeMember(activeWorkspace.id, memberToRemove.id);
      showToast({ variant: 'success', title: 'Member removed' });
      await loadMembers();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not remove member',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setRemovingMember(false);
      setMemberToRemove(null);
    }
  }

  async function handleRevokeInvitation(invitationId: string) {
    if (!activeWorkspace) return;
    try {
      await workspacesApi.revokeInvitation(activeWorkspace.id, invitationId);
      showToast({ variant: 'info', title: 'Invitation revoked' });
      await loadMembers();
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to revoke invitation',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    }
  }

  const canManage = isWorkspaceAdmin(activeWorkspace?.role);

  return (
    <AppShell
      title="Team & Roles"
      subtitle={
        activeWorkspace
          ? `Manage workspace membership and RBAC roles for ${activeWorkspace.name}`
          : 'Select a workspace to manage team members'
      }
    >
      {!activeWorkspace ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No workspace selected"
          description="Select or create a workspace from the sidebar first."
        />
      ) : (
        <div className="space-y-6">
          {canManage && (
            <Card>
              <form onSubmit={handleAddOrInvite}>
                <CardHeader
                  title="Add or Invite Teammate"
                  description="Send an invitation token or add an existing DevFlow user directly."
                  action={
                    <Tabs
                      ariaLabel="Membership method"
                      value={inviteMode}
                      onChange={setInviteMode}
                      options={[
                        { value: 'invite', label: 'Send Invitation' },
                        { value: 'direct', label: 'Direct Add' },
                      ]}
                    />
                  }
                />
                <CardBody>
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <Input
                        type="email"
                        aria-label="Teammate email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="teammate@company.com"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Select
                        aria-label="Member role"
                        value={inviteRole}
                        onChange={(e) =>
                          setInviteRole(e.target.value as Exclude<WorkspaceRole, 'OWNER'>)
                        }
                      >
                        {activeWorkspace.role === 'OWNER' && <option value="ADMIN">Admin</option>}
                        <option value="MEMBER">Member</option>
                        <option value="VIEWER">Viewer</option>
                      </Select>
                    </div>
                    <Button type="submit" loading={submitting} className="sm:col-span-3">
                      {inviteMode === 'invite' ? (
                        <>
                          <MailPlus className="h-4 w-4" aria-hidden="true" />
                          Send Invite
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-4 w-4" aria-hidden="true" />
                          Add Member
                        </>
                      )}
                    </Button>
                  </div>
                </CardBody>
              </form>
            </Card>
          )}

          {loading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : error ? (
            <ErrorState title="Unable to load members" message={error} onRetry={loadMembers} />
          ) : (
            <>
              <Card className="overflow-hidden">
                <CardHeader title={`Workspace Members (${members.length})`} />
                <div className="divide-y divide-border">
                  {members.map((member) => {
                    const isSelf = member.userId === user?.id;
                    const isOwner = member.role === 'OWNER';
                    const canEditRole =
                      canManage &&
                      !isOwner &&
                      (activeWorkspace.role === 'OWNER' || member.role !== 'ADMIN');

                    return (
                      <div
                        key={member.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-muted/30"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={member.user.name} size="lg" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {member.user.name}
                              {isSelf && (
                                <span className="ml-2 text-xs font-normal text-foreground-subtle">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-foreground-subtle">
                              {member.user.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {canEditRole ? (
                            <select
                              aria-label={`Role for ${member.user.name}`}
                              value={member.role}
                              onChange={(e) =>
                                void handleRoleChange(
                                  member.id,
                                  e.target.value as Exclude<WorkspaceRole, 'OWNER'>,
                                )
                              }
                              className="rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground focus:border-brand-500 focus:outline-none"
                            >
                              {activeWorkspace.role === 'OWNER' && (
                                <option value="ADMIN">Admin</option>
                              )}
                              <option value="MEMBER">Member</option>
                              <option value="VIEWER">Viewer</option>
                            </select>
                          ) : (
                            <Badge className={WORKSPACE_ROLE_CONFIG[member.role].badgeClass}>
                              {WORKSPACE_ROLE_CONFIG[member.role].label}
                            </Badge>
                          )}

                          {!isOwner && (canEditRole || isSelf) && (
                            <button
                              type="button"
                              onClick={() => setMemberToRemove(member)}
                              title={isSelf ? 'Leave workspace' : `Remove ${member.user.name}`}
                              aria-label={isSelf ? 'Leave workspace' : `Remove ${member.user.name}`}
                              className="rounded-lg p-1.5 text-foreground-subtle transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {canManage && invitations.length > 0 && (
                <Card className="overflow-hidden">
                  <CardHeader title={`Pending Invitations (${invitations.length})`} />
                  <div className="divide-y divide-border">
                    {invitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm"
                      >
                        <div>
                          <p className="font-medium text-foreground">{inv.email}</p>
                          <p className="text-xs text-foreground-subtle">
                            Role: {inv.role} · Expires {formatDate(inv.expiresAt)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleRevokeInvitation(inv.id)}
                        >
                          Revoke
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Role Permission Reference */}
              <Card>
                <CardHeader
                  title="Role Permissions Reference"
                  description="All permissions are enforced server-side on every API request."
                  action={<Shield className="h-4 w-4 text-foreground-subtle" aria-hidden="true" />}
                />
                <CardBody>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {ROLE_ORDER.map((role) => (
                      <div
                        key={role}
                        className="rounded-lg border border-border bg-surface-muted/40 p-3.5"
                      >
                        <Badge className={WORKSPACE_ROLE_CONFIG[role].badgeClass}>
                          {WORKSPACE_ROLE_CONFIG[role].label}
                        </Badge>
                        <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
                          {WORKSPACE_ROLE_CONFIG[role].description}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleConfirmRemoveMember}
        loading={removingMember}
        title={memberToRemove?.userId === user?.id ? 'Leave Workspace' : 'Remove Member'}
        description={
          memberToRemove
            ? `Remove ${memberToRemove.user.name} from ${activeWorkspace?.name ?? 'this workspace'}?`
            : ''
        }
        confirmLabel={memberToRemove?.userId === user?.id ? 'Leave' : 'Remove'}
      />
    </AppShell>
  );
}
