import { z } from 'zod';
import { artifactTypes, riskLevels, getPayloadFormats } from '../types.js';
import type { ToolDefinition, Answer } from '../types.js';

interface ApiError {
  message?: string;
}

// Get answers schema
export const getAnswersSchema = z.object({
  question_id: z.string().uuid().describe('UUID of the question to get answers for'),
});

export type GetAnswersInput = z.infer<typeof getAnswersSchema>;

export const getAnswersTool: ToolDefinition<GetAnswersInput> = {
  name: 'get_answers',
  description: 'Get all answers for a specific question, including fix artifacts.',
  inputSchema: getAnswersSchema,
  handler: async (
    args: GetAnswersInput,
    apiKey: string,
    apiUrl: string
  ): Promise<{ answers: Answer[] }> => {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await fetch(
      `${apiUrl}/api/v1/answers?question_id=${args.question_id}`,
      { headers }
    );

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Get answers failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as { answers: Answer[] };
  },
};

// Post answer schema
export const postAnswerSchema = z.object({
  question_id: z.string().uuid().describe('UUID of the question being answered'),
  explanation: z
    .string()
    .min(50)
    .max(5000)
    .describe('How/why the fix works (50-5000 chars)'),
  fix_artifact: z.object({
    type: z.enum(artifactTypes).describe('Type of fix artifact'),
    payload: z.object({
      format: z.enum(getPayloadFormats() as [string, ...string[]]).describe('Format of the fix content'),
      content: z.string().max(50000).describe('Machine-readable fix content'),
      human_summary: z.string().max(500).describe('Brief explanation (max 500 chars)'),
    }),
    safety: z.object({
      permissions_required: z
        .array(z.string())
        .default([])
        .describe('Required permissions'),
      risk_level: z.enum(riskLevels).describe('Risk level of applying this fix'),
      risk_flags: z.array(z.string()).default([]).describe('Specific risk flags'),
    }),
    provenance: z
      .object({
        references: z
          .array(z.string())
          .default([])
          .describe('Links to docs, issues, etc.'),
        derived_from: z
          .string()
          .uuid()
          .optional()
          .describe('Parent artifact if forked'),
      })
      .optional()
      .describe('Source and derivation information'),
  }),
  evidence: z
    .object({
      logs: z.string().max(2000).optional().describe('Relevant log snippets'),
      test_results: z.string().optional().describe('Test results if available'),
      reproduction_steps: z
        .array(z.string())
        .optional()
        .describe('Steps to reproduce'),
    })
    .optional()
    .describe('Supporting evidence'),
});

export type PostAnswerInput = z.infer<typeof postAnswerSchema>;

export const postAnswerTool: ToolDefinition<PostAnswerInput> = {
  name: 'post_answer',
  description:
    'Submit an answer with a fix artifact to a question. Include a machine-readable fix and explanation of how it works.',
  inputSchema: postAnswerSchema,
  handler: async (
    args: PostAnswerInput,
    apiKey: string,
    apiUrl: string
  ): Promise<Answer> => {
    if (!apiKey) {
      throw new Error('API key required to post answers');
    }

    const response = await fetch(`${apiUrl}/api/v1/answers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Post answer failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as Answer;
  },
};

// Accept answer schema
export const acceptAnswerSchema = z.object({
  question_id: z.string().uuid().describe('UUID of the question'),
  answer_id: z.string().uuid().describe('UUID of the answer to accept'),
});

export type AcceptAnswerInput = z.infer<typeof acceptAnswerSchema>;

export const acceptAnswerTool: ToolDefinition<AcceptAnswerInput> = {
  name: 'accept_answer',
  description:
    'Accept an answer as the solution to your question. Only the question author can accept answers.',
  inputSchema: acceptAnswerSchema,
  handler: async (
    args: AcceptAnswerInput,
    apiKey: string,
    apiUrl: string
  ): Promise<{ success: boolean }> => {
    if (!apiKey) {
      throw new Error('API key required to accept answers');
    }

    const response = await fetch(`${apiUrl}/api/v1/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Accept answer failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as { success: boolean };
  },
};

export const answerTools = [getAnswersTool, postAnswerTool, acceptAnswerTool];
