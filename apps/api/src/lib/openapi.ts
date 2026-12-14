export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'DevFlow REST API',
    version: '1.0.0',
    description:
      'Collaborative project management SaaS API with HTTP-only cookie authentication, workspace RBAC, Kanban task persistence, and real-time PostgreSQL analytics.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'devflow_token',
      },
    },
  },
  security: [{ cookieAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: 'API & database health check',
        security: [],
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register a new user account',
        security: [],
        responses: { '201': { description: 'Account created and session cookie set' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate and set HTTP-only session cookie',
        security: [],
        responses: { '200': { description: 'Authenticated user' } },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Clear session cookie',
        security: [],
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get authenticated user profile',
        responses: { '200': { description: 'User profile' } },
      },
      patch: {
        summary: 'Update authenticated user profile',
        responses: { '200': { description: 'Updated profile' } },
      },
    },
    '/workspaces': {
      get: {
        summary: 'List workspaces for current user',
        responses: { '200': { description: 'Workspace list' } },
      },
      post: {
        summary: 'Create a workspace',
        responses: { '201': { description: 'Workspace created' } },
      },
    },
    '/workspaces/{workspaceId}': {
      get: {
        summary: 'Get workspace details',
        responses: { '200': { description: 'Workspace details' } },
      },
      patch: {
        summary: 'Update workspace settings (OWNER/ADMIN)',
        responses: { '200': { description: 'Updated' } },
      },
      delete: {
        summary: 'Delete workspace (OWNER)',
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/workspaces/{workspaceId}/members': {
      get: {
        summary: 'List workspace members & pending invitations',
        responses: { '200': { description: 'Members list' } },
      },
      post: {
        summary: 'Add existing user to workspace (OWNER/ADMIN)',
        responses: { '201': { description: 'Member added' } },
      },
    },
    '/workspaces/{workspaceId}/invitations': {
      post: {
        summary: 'Invite user by email (OWNER/ADMIN)',
        responses: { '201': { description: 'Invitation created' } },
      },
    },
    '/invitations/pending': {
      get: {
        summary: 'List pending invitations for current user',
        responses: { '200': { description: 'Invitations list' } },
      },
    },
    '/invitations/{token}/accept': {
      post: {
        summary: 'Accept workspace invitation by token',
        responses: { '200': { description: 'Joined workspace' } },
      },
    },
    '/workspaces/{workspaceId}/projects': {
      get: {
        summary: 'List workspace projects',
        responses: { '200': { description: 'Projects list' } },
      },
      post: {
        summary: 'Create a project (OWNER/ADMIN/MEMBER)',
        responses: { '201': { description: 'Project created' } },
      },
    },
    '/projects/{projectId}': {
      get: {
        summary: 'Get project details and task summary',
        responses: { '200': { description: 'Project details' } },
      },
      patch: {
        summary: 'Update or archive project',
        responses: { '200': { description: 'Updated project' } },
      },
      delete: {
        summary: 'Delete project (OWNER/ADMIN)',
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/projects/{projectId}/tasks': {
      get: {
        summary: 'Filter, search, and paginate project tasks',
        responses: { '200': { description: 'Tasks list' } },
      },
      post: {
        summary: 'Create task (OWNER/ADMIN/MEMBER)',
        responses: { '201': { description: 'Task created' } },
      },
    },
    '/tasks/{taskId}': {
      get: { summary: 'Get task details', responses: { '200': { description: 'Task details' } } },
      patch: {
        summary: 'Update task fields, assignee, or Kanban status',
        responses: { '200': { description: 'Updated task' } },
      },
      delete: { summary: 'Delete task', responses: { '200': { description: 'Deleted' } } },
    },
    '/workspaces/{workspaceId}/analytics': {
      get: {
        summary: 'Get live database-calculated workspace analytics',
        responses: { '200': { description: 'Analytics metrics' } },
      },
    },
    '/workspaces/{workspaceId}/activity': {
      get: {
        summary: 'List paginated, filterable workspace activity audit trail',
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'action', in: 'query', schema: { type: 'string' } },
          { name: 'resourceType', in: 'query', schema: { type: 'string' } },
          { name: 'actorId', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: { '200': { description: 'Paginated activity audit events' } },
      },
    },
    '/workspaces/{workspaceId}/activity/{activityId}': {
      get: {
        summary: 'Get a single workspace activity audit event',
        parameters: [
          { name: 'workspaceId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'activityId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Activity event details' },
          '404': { description: 'Activity event not found in workspace' },
        },
      },
    },
  },
};
