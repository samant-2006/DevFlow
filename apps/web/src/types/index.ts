export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type ProjectRole = 'LEAD' | 'CONTRIBUTOR' | 'VIEWER';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  role: WorkspaceRole;
  memberCount: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  currentUserRole: WorkspaceRole;
  owner: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>;
  _count: {
    members: number;
    projects: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  user: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>;
}

export interface Invitation {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceRole;
  token: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
  workspace?: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
  };
  invitedBy: Pick<User, 'id' | 'name' | 'email'>;
}

export interface ProjectSummary {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  targetDate: string | null;
  createdById: string;
  createdBy: Pick<User, 'id' | 'name' | 'email'>;
  memberCount: number;
  taskSummary: {
    total: number;
    completed: number;
    completionRate: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  targetDate: string | null;
  createdById: string;
  currentUserRole: WorkspaceRole;
  workspace: {
    id: string;
    name: string;
    slug: string;
  };
  members: Array<{
    id: string;
    projectId: string;
    userId: string;
    role: ProjectRole;
    user: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>;
  }>;
  taskSummary: {
    total: number;
    completed: number;
    completionRate: number;
    byStatus: Record<TaskStatus, number>;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  assigneeId: string | null;
  createdById: string;
  assignee: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'> | null;
  createdBy: Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>;
  project: {
    id: string;
    name: string;
    workspaceId: string;
    status: ProjectStatus;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceAnalytics {
  summary: {
    totalProjects: number;
    activeProjects: number;
    archivedProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    completionRate: number;
  };
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  projectBreakdown: Array<{
    projectId: string;
    name: string;
    status: ProjectStatus;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    completionRate: number;
  }>;
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    projectId: string;
    projectName: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string;
    isOverdue: boolean;
    assigneeName: string | null;
  }>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ActivityAction =
  | 'WORKSPACE_CREATED'
  | 'WORKSPACE_UPDATED'
  | 'MEMBER_ADDED'
  | 'MEMBER_ROLE_UPDATED'
  | 'MEMBER_REMOVED'
  | 'INVITATION_CREATED'
  | 'INVITATION_ACCEPTED'
  | 'INVITATION_REVOKED'
  | 'PROJECT_CREATED'
  | 'PROJECT_UPDATED'
  | 'PROJECT_ARCHIVED'
  | 'PROJECT_DELETED'
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_ASSIGNED'
  | 'TASK_PRIORITY_CHANGED'
  | 'TASK_DELETED';

export type ActivityResourceType = 'WORKSPACE' | 'MEMBERSHIP' | 'INVITATION' | 'PROJECT' | 'TASK';

export interface ActivityChanges {
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  context?: Record<string, unknown>;
}

export interface ActivityLogItem {
  id: string;
  workspaceId: string;
  actorId: string | null;
  actorName: string;
  action: ActivityAction;
  resourceType: ActivityResourceType;
  resourceId: string;
  resourceName: string | null;
  summary: string;
  changes: ActivityChanges | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    avatarUrl: string | null;
  } | null;
}
