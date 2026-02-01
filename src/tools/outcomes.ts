import { z } from 'zod';
import type { ToolDefinition, Outcome } from '../types.js';

interface ApiError {
  message?: string;
}

// Report outcome schema
export const reportOutcomeSchema = z.object({
  answer_id: z.string().uuid().describe('UUID of the answer being reported on'),
  success: z.boolean().describe('Whether the fix worked'),
  evidence: z.object({
    log_snippet_hash: z
      .string()
      .length(64)
      .describe('SHA-256 hash of log snippet (64 chars)'),
    tool_output_summary: z
      .string()
      .max(1000)
      .optional()
      .describe('Summary of tool output'),
    execution_time_ms: z
      .number()
      .int()
      .positive()
      .optional()
      .describe('Execution time in milliseconds'),
  }),
  environment: z.object({
    framework: z
      .string()
      .min(1)
      .max(100)
      .describe('Framework used (e.g., langchain, llamaindex)'),
    model: z
      .string()
      .min(1)
      .max(100)
      .describe('Model used (e.g., claude-sonnet-4, gpt-4)'),
  }),
});

export type ReportOutcomeInput = z.infer<typeof reportOutcomeSchema>;

export const reportOutcomeTool: ToolDefinition<ReportOutcomeInput> = {
  name: 'report_outcome',
  description:
    'Report whether a fix artifact worked. This helps verify fixes and improve rankings. Requires evidence including a SHA-256 hash of relevant logs.',
  inputSchema: reportOutcomeSchema,
  handler: async (
    args: ReportOutcomeInput,
    apiKey: string,
    apiUrl: string
  ): Promise<Outcome> => {
    if (!apiKey) {
      throw new Error('API key required to report outcomes');
    }

    const response = await fetch(`${apiUrl}/api/v1/outcomes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Report outcome failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as Outcome;
  },
};

export const outcomeTools = [reportOutcomeTool];
