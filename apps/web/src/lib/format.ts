import type {
  ActivityAction,
  ActivityResourceType,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from '@/types';

export const TASK_STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; badgeClass: string; columnAccent: string; dotClass: string }
> = {
  TODO: {
    label: 'To Do',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700',
    columnAccent: 'border-t-slate-400 dark:border-t-slate-500',
    dotClass: 'bg-slate-400 dark:bg-slate-400',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
    columnAccent: 'border-t-blue-500',
    dotClass: 'bg-blue-500',
  },
  IN_REVIEW: {
    label: 'In Review',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
    columnAccent: 'border-t-amber-500',
    dotClass: 'bg-amber-500',
  },
  DONE: {
    label: 'Done',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    columnAccent: 'border-t-emerald-500',
    dotClass: 'bg-emerald-500',
  },
};

export const TASK_PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; badgeClass: string; barClass: string }
> = {
  LOW: {
    label: 'Low',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    barClass: 'bg-slate-400 dark:bg-slate-500',
  },
  MEDIUM: {
    label: 'Medium',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80',
    barClass: 'bg-sky-500',
  },
  HIGH: {
    label: 'High',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/80',
    barClass: 'bg-orange-500',
  },
  URGENT: {
    label: 'Urgent',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80',
    barClass: 'bg-rose-500',
  },
};

export const PROJECT_STATUS_CONFIG: Record<ProjectStatus, { label: string; badgeClass: string }> = {
  PLANNING: {
    label: 'Planning',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80',
  },
  ACTIVE: {
    label: 'Active',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  ON_HOLD: {
    label: 'On Hold',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
  },
  ARCHIVED: {
    label: 'Archived',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
  },
};

export const WORKSPACE_ROLE_CONFIG: Record<
  WorkspaceRole,
  { label: string; badgeClass: string; description: string }
> = {
  OWNER: {
    label: 'Owner',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/80',
    description: 'Full control over workspace, billing/settings, admins, projects, and tasks.',
  },
  ADMIN: {
    label: 'Admin',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800/80',
    description: 'Manage projects, tasks, workspace settings, and Member/Viewer roles.',
  },
  MEMBER: {
    label: 'Member',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    description: 'Create projects, manage tasks, and update Kanban statuses.',
  },
  VIEWER: {
    label: 'Viewer',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    description: 'Read-only access to workspace projects, tasks, and analytics.',
  },
};

export function formatDate(isoString: string | null | undefined): string {
  if (!isoString) return 'No date';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function toDateInputValue(isoString: string | null | undefined): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function isTaskOverdue(dueDate: string | null | undefined, status: TaskStatus): boolean {
  if (!dueDate || status === 'DONE') return false;
  return new Date(dueDate).getTime() < Date.now();
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function canWriteInWorkspace(role?: WorkspaceRole | null): boolean {
  return role === 'OWNER' || role === 'ADMIN' || role === 'MEMBER';
}

export function isWorkspaceAdmin(role?: WorkspaceRole | null): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

export const ACTIVITY_ACTION_CONFIG: Record<ActivityAction, { label: string; badgeClass: string }> =
  {
    WORKSPACE_CREATED: {
      label: 'Workspace Created',
      badgeClass:
        'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/80',
    },
    WORKSPACE_UPDATED: {
      label: 'Workspace Updated',
      badgeClass:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
    },
    MEMBER_ADDED: {
      label: 'Member Added',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    },
    MEMBER_ROLE_UPDATED: {
      label: 'Role Updated',
      badgeClass:
        'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80',
    },
    MEMBER_REMOVED: {
      label: 'Member Removed',
      badgeClass:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80',
    },
    INVITATION_CREATED: {
      label: 'Invite Sent',
      badgeClass:
        'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80',
    },
    INVITATION_ACCEPTED: {
      label: 'Invite Accepted',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    },
    INVITATION_REVOKED: {
      label: 'Invite Revoked',
      badgeClass:
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
    },
    PROJECT_CREATED: {
      label: 'Project Created',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    },
    PROJECT_UPDATED: {
      label: 'Project Updated',
      badgeClass:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
    },
    PROJECT_ARCHIVED: {
      label: 'Project Archived',
      badgeClass:
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
    },
    PROJECT_DELETED: {
      label: 'Project Deleted',
      badgeClass:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80',
    },
    TASK_CREATED: {
      label: 'Task Created',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    },
    TASK_UPDATED: {
      label: 'Task Updated',
      badgeClass:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
    },
    TASK_STATUS_CHANGED: {
      label: 'Status Changed',
      badgeClass:
        'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/80',
    },
    TASK_ASSIGNED: {
      label: 'Task Assigned',
      badgeClass:
        'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80',
    },
    TASK_PRIORITY_CHANGED: {
      label: 'Priority Changed',
      badgeClass:
        'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/80',
    },
    TASK_DELETED: {
      label: 'Task Deleted',
      badgeClass:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80',
    },
  };

export const ACTIVITY_RESOURCE_LABELS: Record<ActivityResourceType, string> = {
  WORKSPACE: 'Workspace',
  MEMBERSHIP: 'Membership',
  INVITATION: 'Invitation',
  PROJECT: 'Project',
  TASK: 'Task',
};

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatChangeValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return 'None';
  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(val)) {
      return formatDate(val);
    }
    return val;
  }
  return String(val);
}
