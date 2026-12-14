import { ProjectStatus, TaskPriority, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireWorkspaceMembership } from './authorization.service.js';

export async function getWorkspaceAnalytics(workspaceId: string, userId: string) {
  await requireWorkspaceMembership(workspaceId, userId);

  const now = new Date();

  const projects = await prisma.project.findMany({
    where: { workspaceId },
    select: {
      id: true,
      name: true,
      status: true,
      tasks: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          assignee: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const tasksByStatus: Record<TaskStatus, number> = {
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
  };

  const tasksByPriority: Record<TaskPriority, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    URGENT: 0,
  };

  let totalTasks = 0;
  let completedTasks = 0;
  let overdueTasks = 0;
  let activeProjects = 0;
  let archivedProjects = 0;

  const deadlineCandidates: Array<{
    id: string;
    title: string;
    projectId: string;
    projectName: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: Date;
    isOverdue: boolean;
    assigneeName: string | null;
  }> = [];

  const projectBreakdown = projects.map((project) => {
    if (project.status === ProjectStatus.ACTIVE) {
      activeProjects += 1;
    } else if (project.status === ProjectStatus.ARCHIVED) {
      archivedProjects += 1;
    }

    let projTotal = 0;
    let projCompleted = 0;
    let projOverdue = 0;

    for (const task of project.tasks) {
      projTotal += 1;
      totalTasks += 1;

      tasksByStatus[task.status] += 1;
      tasksByPriority[task.priority] += 1;

      const isDone = task.status === TaskStatus.DONE;
      if (isDone) {
        projCompleted += 1;
        completedTasks += 1;
      }

      const isOverdue = Boolean(!isDone && task.dueDate && task.dueDate < now);
      if (isOverdue) {
        projOverdue += 1;
        overdueTasks += 1;
      }

      if (!isDone && task.dueDate) {
        deadlineCandidates.push({
          id: task.id,
          title: task.title,
          projectId: project.id,
          projectName: project.name,
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate,
          isOverdue,
          assigneeName: task.assignee?.name ?? null,
        });
      }
    }

    const projPending = projTotal - projCompleted;
    const projCompletionRate = projTotal > 0 ? Math.round((projCompleted / projTotal) * 100) : 0;

    return {
      projectId: project.id,
      name: project.name,
      status: project.status,
      totalTasks: projTotal,
      completedTasks: projCompleted,
      pendingTasks: projPending,
      overdueTasks: projOverdue,
      completionRate: projCompletionRate,
    };
  });

  const pendingTasks = totalTasks - completedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  deadlineCandidates.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  return {
    summary: {
      totalProjects: projects.length,
      activeProjects,
      archivedProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      completionRate,
    },
    tasksByStatus,
    tasksByPriority,
    projectBreakdown,
    upcomingDeadlines: deadlineCandidates.slice(0, 6),
  };
}
