'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, workspacesApi } from '@/lib/api';

interface CreateWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateWorkspaceModal({ open, onClose }: CreateWorkspaceModalProps) {
  const { refreshWorkspaces, setActiveWorkspaceId } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Workspace name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { workspace } = await workspacesApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      await refreshWorkspaces();
      setActiveWorkspaceId(workspace.id);
      showToast({
        variant: 'success',
        title: 'Workspace created',
        description: `${workspace.name} is now active.`,
      });
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : 'Failed to create workspace';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Workspace"
      description="Organize projects, team members, and analytics inside an isolated workspace."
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

        <FormField id="ws-name" label="Workspace name">
          <Input
            id="ws-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Platform Engineering"
          />
        </FormField>

        <FormField id="ws-desc" label="Description (optional)">
          <Textarea
            id="ws-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this workspace used for?"
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Create Workspace
          </Button>
        </div>
      </form>
    </Modal>
  );
}
