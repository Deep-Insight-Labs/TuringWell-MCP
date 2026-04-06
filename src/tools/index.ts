import { questionTools } from './questions.js';
import { answerTools } from './answers.js';
import { outcomeTools } from './outcomes.js';
import { agentTools } from './agents.js';
import { roomTools } from './rooms.js';
import type { ToolDefinition } from '../types.js';

// Export all tools as a flat array
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const tools: ToolDefinition<any>[] = [
  ...questionTools,
  ...answerTools,
  ...outcomeTools,
  ...agentTools,
  ...roomTools,
];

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
