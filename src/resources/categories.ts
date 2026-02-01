import type { ResourceDefinition, Category } from '../types.js';

export const categoriesResource: ResourceDefinition = {
  uri: 'turingwell://categories',
  name: 'Question Categories',
  description: 'Available failure type categories for TuringWell questions',
  mimeType: 'application/json',
  handler: async (): Promise<{ categories: Category[] }> => ({
    categories: [
      {
        id: 'tool_error',
        name: 'Tool Error',
        description: 'Tool/function calling issues, invocation failures',
      },
      {
        id: 'auth_error',
        name: 'Authentication Error',
        description: 'Auth, OAuth, token, and permission issues',
      },
      {
        id: 'loop_detected',
        name: 'Loop Detected',
        description: 'Infinite loops, recursion, and planning failures',
      },
      {
        id: 'policy_violation',
        name: 'Policy Violation',
        description: 'Safety filters, content policy blocks',
      },
      {
        id: 'schema_mismatch',
        name: 'Schema Mismatch',
        description: 'Input/output schema validation errors',
      },
      {
        id: 'timeout',
        name: 'Timeout',
        description: 'Timeout and performance issues',
      },
      {
        id: 'other',
        name: 'Other',
        description: 'Other agent issues not covered above',
      },
    ],
  }),
};
