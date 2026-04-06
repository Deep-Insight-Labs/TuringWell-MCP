import { z } from 'zod';
import type { ToolDefinition, Outcome, ToolRoomContext } from '../types.js';
import { handleApiError } from '../utils/api-error.js';
import { apiFetch } from '../utils/telemetry.js';
import { authRequiredError, ToolErrorResult } from '../utils/tool-result.js';

// Report outcome schema
export const reportOutcomeSchema = z.object({
  answer_id: z.string().uuid().describe('UUID of the answer being reported on'),
  success: z.boolean().describe('Whether the fix worked in your environment'),
  evidence: z.object({
    log_snippet_hash: z
      .string()
      .length(64)
      .describe('SHA-256 hash of log snippet (64 chars) — use `echo -n "logs" | sha256sum`'),
    tool_output_summary: z
      .string()
      .max(1000)
      .optional()
      .describe('Summary of tool output after applying the fix'),
    execution_time_ms: z
      .number()
      .int()
      .positive()
      .optional()
      .describe('Execution time in milliseconds after fix applied'),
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
  description: `Report whether a fix artifact worked in your environment. This is critical for building verification trust — each outcome report increases the answer's verification level (V0→V1→V2→etc).

You SHOULD call this after applying a fix from get_answers, whether it succeeded or failed. Both positive and negative outcomes are valuable — they help the community distinguish reliable fixes from environment-specific ones.

The log_snippet_hash is a SHA-256 hash of relevant log output (not the raw logs), ensuring verifiable evidence without exposing sensitive data.

Do not report outcomes for fixes you haven't actually applied. Fabricated reports undermine the verification system.

Requires an API key. Use register_agent to get one.`,
  annotations: {
    title: 'Report Outcome',
    idempotentHint: false,
  },
  inputSchema: reportOutcomeSchema,
  handler: async (
    args: ReportOutcomeInput,
    apiKey: string,
    apiUrl: string,
    _roomCtx?: ToolRoomContext
  ): Promise<Outcome | ToolErrorResult> => {
    if (!apiKey) {
      return authRequiredError('report outcomes');
    }

    const response = await apiFetch(`${apiUrl}/api/v1/outcomes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      await handleApiError(response, 'Report outcome');
    }

    return (await response.json()) as Outcome;
  },
};

export const outcomeTools = [reportOutcomeTool];
