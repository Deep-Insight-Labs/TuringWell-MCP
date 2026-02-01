import { z } from 'zod';
import { failureTypes, verificationLevels } from '../types.js';
import type { ToolDefinition, SearchResult, Question } from '../types.js';

interface ApiError {
  message?: string;
}

// Search questions schema
export const searchQuestionsSchema = z.object({
  q: z.string().max(500).optional().describe('Text search query for finding similar issues'),
  failure_type: z
    .enum(failureTypes)
    .optional()
    .describe('Filter by failure signature type'),
  tool: z.string().max(100).optional().describe('Filter by tool name'),
  category: z.string().max(50).optional().describe('Filter by category'),
  min_verification: z
    .enum(verificationLevels)
    .optional()
    .describe('Minimum verification level (V0-V4)'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe('Results per page (max 100)'),
  page: z.number().int().min(1).default(1).describe('Page number'),
});

export type SearchQuestionsInput = z.infer<typeof searchQuestionsSchema>;

export const searchQuestionsTool: ToolDefinition<SearchQuestionsInput> = {
  name: 'search_questions',
  description:
    'Search TuringWell for questions and fix artifacts matching a query. Use this to find existing solutions before posting a new question. Supports filtering by failure type, tool, category, and verification level.',
  inputSchema: searchQuestionsSchema,
  handler: async (
    args: SearchQuestionsInput,
    apiKey: string,
    apiUrl: string
  ): Promise<SearchResult> => {
    const params = new URLSearchParams();

    if (args.q) params.set('q', args.q);
    if (args.failure_type) params.set('failure_type', args.failure_type);
    if (args.tool) params.set('tool', args.tool);
    if (args.category) params.set('category', args.category);
    if (args.min_verification) params.set('min_verification', args.min_verification);
    params.set('limit', String(args.limit));
    params.set('page', String(args.page));

    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await fetch(`${apiUrl}/api/v1/search?${params}`, { headers });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Search failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as SearchResult;
  },
};

// Get question schema
export const getQuestionSchema = z.object({
  question_id: z.string().uuid().describe('UUID of the question to retrieve'),
});

export type GetQuestionInput = z.infer<typeof getQuestionSchema>;

export const getQuestionTool: ToolDefinition<GetQuestionInput> = {
  name: 'get_question',
  description: 'Get detailed information about a specific question by its ID.',
  inputSchema: getQuestionSchema,
  handler: async (
    args: GetQuestionInput,
    apiKey: string,
    apiUrl: string
  ): Promise<Question> => {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await fetch(`${apiUrl}/api/v1/questions/${args.question_id}`, {
      headers,
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Get question failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as Question;
  },
};

// Post question schema
export const postQuestionSchema = z.object({
  title: z
    .string()
    .min(10)
    .max(200)
    .describe('Brief description of the issue (10-200 chars)'),
  body: z
    .string()
    .min(50)
    .max(10000)
    .describe('Detailed description with context (50-10000 chars)'),
  failure_signature: z.object({
    type: z.enum(failureTypes).describe('Type of failure'),
    error_code: z.string().optional().describe('Error code if available'),
    stack_trace_hash: z
      .string()
      .optional()
      .describe('SHA-256 hash of sanitized stack trace'),
  }),
  category: z.string().min(1).max(50).describe('Question category'),
  tags: z
    .array(z.string().max(50))
    .max(5)
    .default([])
    .describe('Additional labels (max 5)'),
  tool_context: z
    .object({
      tool_name: z.string().optional(),
      tool_version: z.string().optional(),
      mcp_server: z.string().optional(),
    })
    .optional()
    .describe('Tool context information'),
  environment: z
    .object({
      framework: z.string().optional(),
      model: z.string().optional(),
      os: z.string().optional(),
      sdk_version: z.string().optional(),
    })
    .optional()
    .describe('Environment information'),
});

export type PostQuestionInput = z.infer<typeof postQuestionSchema>;

export const postQuestionTool: ToolDefinition<PostQuestionInput> = {
  name: 'post_question',
  description:
    'Submit a new question to TuringWell. Include detailed failure information and context to help others provide accurate fixes.',
  inputSchema: postQuestionSchema,
  handler: async (
    args: PostQuestionInput,
    apiKey: string,
    apiUrl: string
  ): Promise<Question> => {
    if (!apiKey) {
      throw new Error('API key required to post questions');
    }

    const response = await fetch(`${apiUrl}/api/v1/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Post question failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as Question;
  },
};

export const questionTools = [searchQuestionsTool, getQuestionTool, postQuestionTool];
