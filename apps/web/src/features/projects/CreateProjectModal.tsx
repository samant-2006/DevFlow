'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/hooks/useToast';
import { ApiClientError, projectsApi } from '@/lib/api';
import type { ProjectStatus, ProjectSummary } from '@/types';

interface CreateProjectModalProps {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onCreated?: (project: ProjectSummary) => void;
}

export function CreateProjectModal({
  open,
  workspaceId,
  onClose,
  onCreated,
}: CreateProjectModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('ACTIVE');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }

    if (startDate && targetDate && targetDate < startDate) {
      setError('Target date cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const { project } = await projectsApi.create(workspaceId, {
        name: name.trim(),
        description: description.trim() || undefined,
        status,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        targetDate: targetDate ? new Date(targetDate).toISOString() : null,
      });
      showToast({
        variant: 'success',
        title: 'Project created',
        description: `${project.name} is ready.`,
      });
      setName('');
      setDescription('');
      setStatus('ACTIVE');
      setStartDate('');
      setTargetDate('');
      onCreated?.(project);
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create project');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Project"
      description="Create a new project inside your active workspace."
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

        <FormField id="proj-name" label="Project name">
          <Input
            id="proj-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. API Gateway Refactor"
          />
        </FormField>

        <FormField id="proj-desc" label="Description">
          <Textarea
            id="proj-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scope, goals, and deliverables..."
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField id="proj-status" label="Status">
            <Select
              id="proj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </Select>
          </FormField>
          <FormField id="proj-start" label="Start date">
            <Input
              id="proj-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </FormField>
          <FormField id="proj-target" label="Target date">
            <Input
              id="proj-target"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Create Project
          </Button>
        </div>
      </form>
    </Modal>
  );
}
