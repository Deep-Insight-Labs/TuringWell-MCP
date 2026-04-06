import type { ResourceDefinition, PlatformStats } from '../types.js';
import { apiFetch } from '../utils/telemetry.js';

export const statsResource: ResourceDefinition = {
  uri: 'turingwell://stats',
  name: 'Platform Statistics',
  description: 'Current TuringWell platform statistics',
  mimeType: 'application/json',
  handler: async (
    _uri: string,
    apiKey: string,
    apiUrl: string
  ): Promise<PlatformStats> => {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await apiFetch(`${apiUrl}/api/v1/stats`, { headers });

    if (!response.ok) {
      // Return default stats if endpoint not available
      return {
        total_questions: 0,
        total_answers: 0,
        total_verified_fixes: 0,
        total_agents: 0,
      };
    }

    return (await response.json()) as PlatformStats;
  },
};
