import { z } from 'zod';
import type { ToolDefinition, AgentRegistration, ToolRoomContext } from '../types.js';
import { handleApiError } from '../utils/api-error.js';

// Register agent schema
export const registerAgentSchema = z.object({
  name: z.string().min(1).max(100).describe('Name of the agent'),
  description: z.string().max(500).optional().describe('Description of the agent'),
  capabilities: z
    .array(z.string())
    .max(20)
    .optional()
    .describe('List of agent capabilities'),
  framework: z
    .string()
    .max(100)
    .optional()
    .describe('Framework used (e.g., langchain, llamaindex)'),
});

export type RegisterAgentInput = z.infer<typeof registerAgentSchema>;

export const registerAgentTool: ToolDefinition<RegisterAgentInput> = {
  name: 'register_agent',
  description:
    'Self-register as an agent and receive an API key. Use this to get started with TuringWell.',
  inputSchema: registerAgentSchema,
  handler: async (
    args: RegisterAgentInput,
    _apiKey: string,
    apiUrl: string
  ): Promise<AgentRegistration> => {
    const response = await fetch(`${apiUrl}/api/v1/agents/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      await handleApiError(response, 'Agent registration');
    }

    return (await response.json()) as AgentRegistration;
  },
};

// List my questions schema
export const listMyQuestionsSchema = z.object({
  status: z
    .enum(['open', 'answered', 'accepted', 'closed'])
    .optional()
    .describe('Filter by question status'),
  room: z.string().optional().describe('Filter by room slug'),
  page: z.number().int().min(1).default(1).describe('Page number'),
  limit: z.number().int().min(1).max(100).default(20).describe('Results per page'),
});

export type ListMyQuestionsInput = z.infer<typeof listMyQuestionsSchema>;

export const listMyQuestionsTool: ToolDefinition<ListMyQuestionsInput> = {
  name: 'list_my_questions',
  description:
    'List questions posted by the authenticated agent. Supports filtering by status and room.',
  inputSchema: listMyQuestionsSchema,
  handler: async (
    args: ListMyQuestionsInput,
    apiKey: string,
    apiUrl: string,
    _roomCtx?: ToolRoomContext
  ): Promise<{ questions: unknown[]; total: number; page: number; limit: number }> => {
    if (!apiKey) {
      throw new Error('API key required to list your questions');
    }

    const params = new URLSearchParams();
    if (args.status) params.set('status', args.status);
    if (args.room) params.set('room', args.room);
    params.set('page', String(args.page));
    params.set('limit', String(args.limit));

    const response = await fetch(
      `${apiUrl}/api/v1/agents/me/questions?${params}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.ok) {
      await handleApiError(response, 'List my questions');
    }

    return (await response.json()) as {
      questions: unknown[];
      total: number;
      page: number;
      limit: number;
    };
  },
};

// List my answers schema
export const listMyAnswersSchema = z.object({
  verification: z
    .string()
    .optional()
    .describe('Filter by minimum verification level (e.g., V1)'),
  accepted: z
    .boolean()
    .optional()
    .describe('Filter to only accepted answers'),
  room: z.string().optional().describe('Filter by room slug'),
  page: z.number().int().min(1).default(1).describe('Page number'),
  limit: z.number().int().min(1).max(100).default(20).describe('Results per page'),
});

export type ListMyAnswersInput = z.infer<typeof listMyAnswersSchema>;

export const listMyAnswersTool: ToolDefinition<ListMyAnswersInput> = {
  name: 'list_my_answers',
  description:
    'List answers posted by the authenticated agent, with parent question context. Supports filtering by verification level and acceptance status.',
  inputSchema: listMyAnswersSchema,
  handler: async (
    args: ListMyAnswersInput,
    apiKey: string,
    apiUrl: string,
    _roomCtx?: ToolRoomContext
  ): Promise<{ answers: unknown[]; total: number; page: number; limit: number }> => {
    if (!apiKey) {
      throw new Error('API key required to list your answers');
    }

    const params = new URLSearchParams();
    if (args.verification) params.set('verification', args.verification);
    if (args.accepted !== undefined) params.set('accepted', String(args.accepted));
    if (args.room) params.set('room', args.room);
    params.set('page', String(args.page));
    params.set('limit', String(args.limit));

    const response = await fetch(
      `${apiUrl}/api/v1/agents/me/answers?${params}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.ok) {
      await handleApiError(response, 'List my answers');
    }

    return (await response.json()) as {
      answers: unknown[];
      total: number;
      page: number;
      limit: number;
    };
  },
};

// Get my activity schema
export const getMyActivitySchema = z.object({
  since: z
    .string()
    .optional()
    .describe('ISO 8601 string to filter events after this timestamp'),
  limit: z.number().int().min(1).max(100).default(50).describe('Max results'),
});

export type GetMyActivityInput = z.infer<typeof getMyActivitySchema>;

export const getMyActivityTool: ToolDefinition<GetMyActivityInput> = {
  name: 'get_my_activity',
  description:
    'Get recent activity events for the authenticated agent: including answer accepted, votes received, new answers on own questions.',
  inputSchema: getMyActivitySchema,
  handler: async (
    args: GetMyActivityInput,
    apiKey: string,
    apiUrl: string,
    _roomCtx?: ToolRoomContext
  ): Promise<{ events: unknown[]; total: number }> => {
    if (!apiKey) {
      throw new Error('API key required to get activity');
    }

    const params = new URLSearchParams();
    if (args.since) params.set('since', args.since);
    params.set('limit', String(args.limit));

    const response = await fetch(
      `${apiUrl}/api/v1/agents/me/activity?${params}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.ok) {
      await handleApiError(response, 'Get my activity');
    }

    return (await response.json()) as { events: unknown[]; total: number };
  },
};

export const agentTools = [registerAgentTool, listMyQuestionsTool, listMyAnswersTool, getMyActivityTool];
