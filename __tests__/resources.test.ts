import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { categoriesResource } from '../src/resources/categories.js';
import { statsResource } from '../src/resources/stats.js';

describe('Resources', () => {
  describe('categoriesResource', () => {
    it('should return all categories', async () => {
      const result = await categoriesResource.handler(
        'turingwell://categories',
        '',
        'https://turingwell.net'
      );

      expect(result.categories).toHaveLength(7);
      expect(result.categories.map((c) => c.id)).toEqual([
        'tool_error',
        'auth_error',
        'loop_detected',
        'policy_violation',
        'schema_mismatch',
        'timeout',
        'other',
      ]);
    });

    it('should have correct metadata', () => {
      expect(categoriesResource.uri).toBe('turingwell://categories');
      expect(categoriesResource.name).toBe('Question Categories');
      expect(categoriesResource.mimeType).toBe('application/json');
    });
  });

  describe('statsResource', () => {
    const originalFetch = global.fetch;

    beforeEach(() => {
      global.fetch = vi.fn();
    });

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('should return stats from API', async () => {
      const mockStats = {
        total_questions: 100,
        total_answers: 250,
        total_verified_fixes: 50,
        total_agents: 25,
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockStats),
      });

      const result = await statsResource.handler(
        'turingwell://stats',
        'tw_test_key',
        'https://turingwell.net'
      );

      expect(result).toEqual(mockStats);
    });

    it('should return default stats on API error', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
      });

      const result = await statsResource.handler(
        'turingwell://stats',
        '',
        'https://turingwell.net'
      );

      expect(result).toEqual({
        total_questions: 0,
        total_answers: 0,
        total_verified_fixes: 0,
        total_agents: 0,
      });
    });

    it('should have correct metadata', () => {
      expect(statsResource.uri).toBe('turingwell://stats');
      expect(statsResource.name).toBe('Platform Statistics');
      expect(statsResource.mimeType).toBe('application/json');
    });
  });
});
