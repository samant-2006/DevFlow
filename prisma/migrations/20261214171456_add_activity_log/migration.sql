-- CreateEnum
CREATE TYPE "ActivityAction" AS ENUM ('WORKSPACE_CREATED', 'WORKSPACE_UPDATED', 'MEMBER_ADDED', 'MEMBER_ROLE_UPDATED', 'MEMBER_REMOVED', 'INVITATION_CREATED', 'INVITATION_ACCEPTED', 'INVITATION_REVOKED', 'PROJECT_CREATED', 'PROJECT_UPDATED', 'PROJECT_ARCHIVED', 'PROJECT_DELETED', 'TASK_CREATED', 'TASK_UPDATED', 'TASK_STATUS_CHANGED', 'TASK_ASSIGNED', 'TASK_PRIORITY_CHANGED', 'TASK_DELETED');

-- CreateEnum
CREATE TYPE "ActivityResourceType" AS ENUM ('WORKSPACE', 'MEMBERSHIP', 'INVITATION', 'PROJECT', 'TASK');

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "action" "ActivityAction" NOT NULL,
    "resourceType" "ActivityResourceType" NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceName" TEXT,
    "summary" TEXT NOT NULL,
    "changes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_logs_workspaceId_createdAt_id_idx" ON "activity_logs"("workspaceId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "activity_logs_workspaceId_action_idx" ON "activity_logs"("workspaceId", "action");

-- CreateIndex
CREATE INDEX "activity_logs_workspaceId_resourceType_resourceId_idx" ON "activity_logs"("workspaceId", "resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "activity_logs_workspaceId_actorId_idx" ON "activity_logs"("workspaceId", "actorId");

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
