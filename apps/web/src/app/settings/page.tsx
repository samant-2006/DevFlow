'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Palette, Save, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField, Input, Textarea } from '@/components/ui/FormControls';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, authApi, workspacesApi } from '@/lib/api';
import { isWorkspaceAdmin, WORKSPACE_ROLE_CONFIG } from '@/lib/format';

export default function SettingsPage() {
  const router = useRouter();
  const { user, activeWorkspace, refreshAuth, refreshWorkspaces } = useAuth();
  const { showToast } = useToast();

  const [profileName, setProfileName] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [wsName, setWsName] = useState('');
  const [wsDescription, setWsDescription] = useState('');
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
    }
  }, [user]);

  useEffect(() => {
    if (activeWorkspace) {
      setWsName(activeWorkspace.name);
      setWsDescription(activeWorkspace.description ?? '');
    }
  }, [activeWorkspace]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authApi.updateMe({ name: profileName.trim() });
      await refreshAuth();
      showToast({ variant: 'success', title: 'Profile updated' });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to update profile',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSavingWorkspace(true);
    try {
      await workspacesApi.update(activeWorkspace.id, {
        name: wsName.trim(),
        description: wsDescription.trim() || null,
      });
      await refreshWorkspaces();
      showToast({ variant: 'success', title: 'Workspace settings saved' });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Failed to update workspace',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingWorkspace(false);
    }
  }

  async function handleDeleteWorkspace() {
    if (!activeWorkspace) return;
    setDeletingWorkspace(true);
    try {
      await workspacesApi.delete(activeWorkspace.id);
      await refreshWorkspaces();
      showToast({ variant: 'success', title: 'Workspace deleted' });
      router.push('/dashboard');
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Could not delete workspace',
        description: err instanceof ApiClientError ? err.message : 'Unexpected error',
      });
    } finally {
      setDeletingWorkspace(false);
      setDeleteDialogOpen(false);
    }
  }

  const canAdminWorkspace = isWorkspaceAdmin(activeWorkspace?.role);
  const isOwner = activeWorkspace?.role === 'OWNER';

  return (
    <AppShell
      title="Settings"
      subtitle="Manage your user profile, appearance, and active workspace configuration."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column: Profile & Appearance */}
        <div className="space-y-6">
          <Card>
            <form onSubmit={handleSaveProfile}>
              <CardHeader
                title="User Profile"
                description="Update how your name appears across tasks and workspaces."
              />
              <CardBody className="space-y-4">
                <FormField id="profile-name" label="Full name">
                  <Input
                    id="profile-name"
                    type="text"
                    required
                    minLength={2}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                  />
                </FormField>

                <FormField id="profile-email" label="Email address">
                  <Input id="profile-email" type="email" disabled value={user?.email ?? ''} />
                </FormField>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => user && setProfileName(user.name)}
                    disabled={savingProfile}
                  >
                    Reset
                  </Button>
                  <Button type="submit" loading={savingProfile}>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Save Profile
                  </Button>
                </div>
              </CardBody>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Appearance"
              description="Choose light, dark, or follow your operating system preference."
              action={<Palette className="h-4 w-4 text-foreground-subtle" aria-hidden="true" />}
            />
            <CardBody>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Interface Theme</p>
                  <p className="text-xs text-foreground-subtle">
                    Saved automatically in your browser.
                  </p>
                </div>
                <ThemeToggle />
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right column: Workspace Settings */}
        {activeWorkspace && (
          <div className="space-y-6">
            <Card>
              <form onSubmit={handleSaveWorkspace}>
                <CardHeader
                  title="Workspace Settings"
                  description={`Slug: ${activeWorkspace.slug}`}
                  action={
                    <Badge className={WORKSPACE_ROLE_CONFIG[activeWorkspace.role].badgeClass}>
                      {WORKSPACE_ROLE_CONFIG[activeWorkspace.role].label}
                    </Badge>
                  }
                />
                <CardBody className="space-y-4">
                  <FormField id="settings-ws-name" label="Workspace name">
                    <Input
                      id="settings-ws-name"
                      type="text"
                      required
                      disabled={!canAdminWorkspace}
                      value={wsName}
                      onChange={(e) => setWsName(e.target.value)}
                    />
                  </FormField>

                  <FormField id="settings-ws-desc" label="Description">
                    <Textarea
                      id="settings-ws-desc"
                      rows={3}
                      disabled={!canAdminWorkspace}
                      value={wsDescription}
                      onChange={(e) => setWsDescription(e.target.value)}
                    />
                  </FormField>

                  {canAdminWorkspace ? (
                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={savingWorkspace}
                        onClick={() => {
                          setWsName(activeWorkspace.name);
                          setWsDescription(activeWorkspace.description ?? '');
                        }}
                      >
                        Reset
                      </Button>
                      <Button type="submit" loading={savingWorkspace}>
                        <Save className="h-4 w-4" aria-hidden="true" />
                        Save Workspace
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-foreground-subtle">
                      Only workspace Owners and Admins can modify workspace settings.
                    </p>
                  )}
                </CardBody>
              </form>
            </Card>

            {isOwner && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 dark:border-rose-900/70 dark:bg-rose-950/30">
                <h3 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Danger Zone
                </h3>
                <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                  Deleting this workspace permanently removes all projects, tasks, and memberships.
                </p>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="mt-4"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete Workspace
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteWorkspace}
        loading={deletingWorkspace}
        title="Delete Workspace"
        description={`Delete workspace "${activeWorkspace?.name ?? ''}" and all of its projects and tasks? This action cannot be undone.`}
        confirmLabel="Delete Workspace"
      />
    </AppShell>
  );
}
