import type {
  ActivityAction,
  ActivityLogItem,
  ActivityResourceType,
  Invitation,
  PaginationMeta,
  ProjectDetail,
  ProjectStatus,
  ProjectSummary,
  TaskItem,
  TaskPriority,
  TaskStatus,
  User,
  WorkspaceAnalytics,
  WorkspaceDetail,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceSummary,
} from '@/types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? 'http://localhost:4000/api/v1';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const err = payload?.error;
    throw new ApiClientError(
      response.status,
      err?.message ?? `Request failed with status ${response.status}`,
      err?.code ?? 'API_ERROR',
      err?.details,
    );
  }

  return (payload?.data ?? payload) as T;
}

export const authApi = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    request<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),

  me: () => request<{ user: User }>('/auth/me'),

  updateMe: (body: { name?: string; avatarUrl?: string | null }) =>
    request<{ user: User }>('/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
};

export const workspacesApi = {
  list: () => request<{ workspaces: WorkspaceSummary[] }>('/workspaces'),

  create: (body: { name: string; description?: string }) =>
    request<{ workspace: WorkspaceSummary }>('/workspaces', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  get: (workspaceId: string) =>
    request<{ workspace: WorkspaceDetail }>(`/workspaces/${workspaceId}`),

  update: (workspaceId: string, body: { name?: string; description?: string | null }) =>
    request<{ workspace: WorkspaceDetail }>(`/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delete: (workspaceId: string) =>
    request<{ message: string }>(`/workspaces/${workspaceId}`, { method: 'DELETE' }),

  listMembers: (workspaceId: string) =>
    request<{ members: WorkspaceMember[]; invitations: Invitation[] }>(
      `/workspaces/${workspaceId}/members`,
    ),

  addMember: (
    workspaceId: string,
    body: { email: string; role: Exclude<WorkspaceRole, 'OWNER'> },
  ) =>
    request<{ member: WorkspaceMember }>(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  createInvitation: (
    workspaceId: string,
    body: { email: string; role: Exclude<WorkspaceRole, 'OWNER'> },
  ) =>
    request<{ invitation: Invitation }>(`/workspaces/${workspaceId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  revokeInvitation: (workspaceId: string, invitationId: string) =>
    request<{ message: string }>(`/workspaces/${workspaceId}/invitations/${invitationId}`, {
      method: 'DELETE',
    }),

  updateMemberRole: (
    workspaceId: string,
    memberId: string,
    role: Exclude<WorkspaceRole, 'OWNER'>,
  ) =>
    request<{ member: WorkspaceMember }>(`/workspaces/${workspaceId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  removeMember: (workspaceId: string, memberId: string) =>
    request<{ message: string }>(`/workspaces/${workspaceId}/members/${memberId}`, {
      method: 'DELETE',
    }),
};

export const invitationsApi = {
  listPending: () => request<{ invitations: Invitation[] }>('/invitations/pending'),
  accept: (token: string) =>
    request<{ workspace: { id: string; name: string; slug: string } }>(
      `/invitations/${token}/accept`,
      { method: 'POST' },
    ),
};

export const projectsApi = {
  list: (
    workspaceId: string,
    params?: { status?: ProjectStatus; search?: string; includeArchived?: boolean; page?: number },
  ) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.search) sp.set('search', params.search);
    if (params?.includeArchived) sp.set('includeArchived', 'true');
    if (params?.page) sp.set('page', String(params.page));
    const qs = sp.toString();
    return request<{ items: ProjectSummary[]; pagination: PaginationMeta }>(
      `/workspaces/${workspaceId}/projects${qs ? `?${qs}` : ''}`,
    );
  },

  create: (
    workspaceId: string,
    body: {
      name: string;
      description?: string;
      status?: ProjectStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
  ) =>
    request<{ project: ProjectSummary }>(`/workspaces/${workspaceId}/projects`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  get: (projectId: string) => request<{ project: ProjectDetail }>(`/projects/${projectId}`),

  update: (
    projectId: string,
    body: {
      name?: string;
      description?: string | null;
      status?: ProjectStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
  ) =>
    request<{ project: ProjectSummary }>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delete: (projectId: string) =>
    request<{ message: string }>(`/projects/${projectId}`, { method: 'DELETE' }),
};

export const tasksApi = {
  list: (
    projectId: string,
    params?: {
      status?: TaskStatus;
      priority?: TaskPriority;
      assigneeId?: string;
      search?: string;
      overdue?: boolean;
      limit?: number;
    },
  ) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.priority) sp.set('priority', params.priority);
    if (params?.assigneeId) sp.set('assigneeId', params.assigneeId);
    if (params?.search) sp.set('search', params.search);
    if (params?.overdue) sp.set('overdue', 'true');
    sp.set('limit', String(params?.limit ?? 100));
    return request<{ items: TaskItem[]; pagination: PaginationMeta }>(
      `/projects/${projectId}/tasks?${sp.toString()}`,
    );
  },

  create: (
    projectId: string,
    body: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      dueDate?: string | null;
      assigneeId?: string | null;
    },
  ) =>
    request<{ task: TaskItem }>(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  get: (taskId: string) => request<{ task: TaskItem }>(`/tasks/${taskId}`),

  update: (
    taskId: string,
    body: {
      title?: string;
      description?: string | null;
      status?: TaskStatus;
      priority?: TaskPriority;
      dueDate?: string | null;
      assigneeId?: string | null;
      position?: number;
    },
  ) =>
    request<{ task: TaskItem }>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delete: (taskId: string) =>
    request<{ message: string }>(`/tasks/${taskId}`, { method: 'DELETE' }),
};

export const analyticsApi = {
  getWorkspaceAnalytics: (workspaceId: string) =>
    request<WorkspaceAnalytics>(`/workspaces/${workspaceId}/analytics`),
};

export const activityApi = {
  list: (
    workspaceId: string,
    params?: {
      action?: ActivityAction;
      resourceType?: ActivityResourceType;
      actorId?: string;
      search?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
  ) => {
    const sp = new URLSearchParams();
    if (params?.action) sp.set('action', params.action);
    if (params?.resourceType) sp.set('resourceType', params.resourceType);
    if (params?.actorId) sp.set('actorId', params.actorId);
    if (params?.search) sp.set('search', params.search);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    if (params?.page) sp.set('page', String(params.page));
    sp.set('limit', String(params?.limit ?? 20));
    return request<{ items: ActivityLogItem[]; pagination: PaginationMeta }>(
      `/workspaces/${workspaceId}/activity?${sp.toString()}`,
    );
  },

  get: (workspaceId: string, activityId: string) =>
    request<{ event: ActivityLogItem }>(`/workspaces/${workspaceId}/activity/${activityId}`),
};
