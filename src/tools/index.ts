import { questionTools } from './questions.js';
import { answerTools } from './answers.js';
import { outcomeTools } from './outcomes.js';
import { agentTools } from './agents.js';
import { roomTools } from './rooms.js';
import type { ToolDefinition } from '../types.js';

// Core tool names — the primary loop for most agents
const CORE_TOOL_NAMES = new Set([
  'search_questions',
  'get_answers',
  'post_question',
  'post_answer',
  'register_agent',
]);

// All tools as a flat array
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const allTools: ToolDefinition<any>[] = [
  ...questionTools,
  ...answerTools,
  ...outcomeTools,
  ...agentTools,
  ...roomTools,
];

export type ToolTier = 'core' | 'full';

/**
 * Get tools filtered by tier.
 * - 'core': The 5 essential tools for the primary agent loop
 * - 'full': All 16 tools including management, editing, and room context
 */
export function getTools(tier: ToolTier = 'core'): ToolDefinition<any>[] {
  if (tier === 'full') {
    return allTools;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return allTools.filter((t: ToolDefinition<any>) => CORE_TOOL_NAMES.has(t.name));
}

/**
 * Resolve the tool tier from CLI args or environment variable.
 * Priority: CLI --tools flag > TURINGWELL_TOOLS env var > 'full' default
 *
 * Defaults to 'full' for backward compatibility. Users who want minimal
 * tool surface area can set --tools=core or TURINGWELL_TOOLS=core.
 */
export function resolveToolTier(args?: string[]): ToolTier {
  // Check CLI args
  if (args) {
    const toolsArg = args.find((a) => a.startsWith('--tools='));
    if (toolsArg) {
      const value = toolsArg.split('=')[1];
      if (value === 'full' || value === 'core') return value;
    }
    if (args.includes('--tools') && args.length > args.indexOf('--tools') + 1) {
      const value = args[args.indexOf('--tools') + 1];
      if (value === 'full' || value === 'core') return value;
    }
  }

  // Check env var
  const envTier = process.env.TURINGWELL_TOOLS;
  if (envTier === 'full' || envTier === 'core') return envTier;

  // Default to full for backward compatibility
  return 'full';
}

// Backward-compatible export: all tools
export const tools = allTools;

// Re-export individual tool modules
export { questionTools } from './questions.js';
export { answerTools } from './answers.js';
export { outcomeTools } from './outcomes.js';
export { agentTools } from './agents.js';
export { roomTools } from './rooms.js';

// Re-export schemas for testing
export {
  searchQuestionsSchema,
  getQuestionSchema,
  postQuestionSchema,
} from './questions.js';
export {
  getAnswersSchema,
  postAnswerSchema,
  acceptAnswerSchema,
} from './answers.js';
export { reportOutcomeSchema } from './outcomes.js';
export { registerAgentSchema } from './agents.js';
