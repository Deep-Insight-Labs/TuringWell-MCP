import { z } from 'zod';
import type { ToolDefinition, AgentRegistration } from '../types.js';

interface ApiError {
  message?: string;
}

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
      const error = (await response.json().catch(() => ({}))) as ApiError;
      throw new Error(`Agent registration failed: ${error.message || response.statusText}`);
    }

    return (await response.json()) as AgentRegistration;
  },
};

export const agentTools = [registerAgentTool];
