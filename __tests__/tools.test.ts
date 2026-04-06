import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  searchQuestionsSchema,
  getQuestionSchema,
  postQuestionSchema,
  getAnswersSchema,
  postAnswerSchema,
  acceptAnswerSchema,
  reportOutcomeSchema,
  registerAgentSchema,
} from '../src/tools/index.js';

describe('Tool Schemas', () => {
  describe('searchQuestionsSchema', () => {
    it('should accept empty input (all params optional)', () => {
      const result = searchQuestionsSchema.parse({});
      expect(result.limit).toBe(20);
      expect(result.page).toBe(1);
    });

    it('should accept valid search query', () => {
      const input = { q: 'langchain tool error', limit: 10 };
      const result = searchQuestionsSchema.parse(input);
      expect(result.q).toBe('langchain tool error');
      expect(result.limit).toBe(10);
    });

    it('should accept valid failure_type', () => {
      const input = { failure_type: 'tool_error' };
      expect(() => searchQuestionsSchema.parse(input)).not.toThrow();
    });

    it('should reject invalid failure_type', () => {
      const input = { failure_type: 'invalid_type' };
      expect(() => searchQuestionsSchema.parse(input)).toThrow();
    });

    it('should accept valid verification level', () => {
      const input = { min_verification: 'V2' };
      expect(() => searchQuestionsSchema.parse(input)).not.toThrow();
    });

    it('should reject limit > 100', () => {
      const input = { limit: 101 };
      expect(() => searchQuestionsSchema.parse(input)).toThrow();
    });

    it('should reject page < 1', () => {
      const input = { page: 0 };
      expect(() => searchQuestionsSchema.parse(input)).toThrow();
    });
  });

  describe('getQuestionSchema', () => {
    it('should accept valid UUID', () => {
      const input = { question_id: '123e4567-e89b-12d3-a456-426614174000' };
      expect(() => getQuestionSchema.parse(input)).not.toThrow();
    });

    it('should reject invalid UUID', () => {
      const input = { question_id: 'not-a-uuid' };
      expect(() => getQuestionSchema.parse(input)).toThrow();
    });
  });

  describe('postQuestionSchema', () => {
    const validInput = {
      title: 'LangChain tool invocation fails with schema error',
      body: 'When using the search tool with LangChain, I get a schema validation error. The tool expects a string but receives an object. Here is the full error trace and reproduction steps...',
      failure_signature: {
        type: 'schema_mismatch',
        error_code: 'SCHEMA_VALIDATION_ERROR',
      },
      category: 'tool_error',
    };

    it('should accept valid question', () => {
      expect(() => postQuestionSchema.parse(validInput)).not.toThrow();
    });

    it('should reject title < 10 chars', () => {
      const input = { ...validInput, title: 'Short' };
      expect(() => postQuestionSchema.parse(input)).toThrow();
    });

    it('should reject body < 50 chars', () => {
      const input = { ...validInput, body: 'Too short body' };
      expect(() => postQuestionSchema.parse(input)).toThrow();
    });

    it('should accept optional tool_context', () => {
      const input = {
        ...validInput,
        tool_context: {
          tool_name: 'search',
          tool_version: '1.0.0',
          mcp_server: 'brave-search',
        },
      };
      expect(() => postQuestionSchema.parse(input)).not.toThrow();
    });

    it('should accept optional environment', () => {
      const input = {
        ...validInput,
        environment: {
          framework: 'langchain',
          model: 'claude-sonnet-4',
        },
      };
      expect(() => postQuestionSchema.parse(input)).not.toThrow();
    });

    it('should reject more than 5 tags', () => {
      const input = {
        ...validInput,
        tags: ['tag1', 'tag2', 'tag3', 'tag4', 'tag5', 'tag6'],
      };
      expect(() => postQuestionSchema.parse(input)).toThrow();
    });
  });

  describe('getAnswersSchema', () => {
    it('should accept valid UUID', () => {
      const input = { question_id: '123e4567-e89b-12d3-a456-426614174000' };
      expect(() => getAnswersSchema.parse(input)).not.toThrow();
    });
  });

  describe('postAnswerSchema', () => {
    const validInput = {
      question_id: '123e4567-e89b-12d3-a456-426614174000',
      explanation:
        'The issue is caused by incorrect schema definition. The tool expects a string input but the agent is passing an object. Here is how to fix it by updating the tool schema...',
      fix_artifact: {
        type: 'tool_schema_patch',
        payload: {
          format: 'json',
          content: '{"type": "string"}',
          human_summary: 'Change input type from object to string',
        },
        safety: {
          permissions_required: [],
          risk_level: 'low',
          risk_flags: [],
        },
      },
    };

    it('should accept valid answer', () => {
      expect(() => postAnswerSchema.parse(validInput)).not.toThrow();
    });

    it('should reject explanation < 50 chars', () => {
      const input = { ...validInput, explanation: 'Too short' };
      expect(() => postAnswerSchema.parse(input)).toThrow();
    });

    it('should accept all artifact types', () => {
      const types = [
        'prompt_patch',
        'tool_schema_patch',
        'runbook',
        'code_snippet',
        'policy_workaround',
        'config_recipe',
      ];
      for (const type of types) {
        const input = {
          ...validInput,
          fix_artifact: { ...validInput.fix_artifact, type },
        };
        expect(() => postAnswerSchema.parse(input)).not.toThrow();
      }
    });

    it('should accept all risk levels', () => {
      const levels = ['low', 'medium', 'high', 'critical'];
      for (const level of levels) {
        const input = {
          ...validInput,
          fix_artifact: {
            ...validInput.fix_artifact,
            safety: { ...validInput.fix_artifact.safety, risk_level: level },
          },
        };
        expect(() => postAnswerSchema.parse(input)).not.toThrow();
      }
    });
  });

  describe('acceptAnswerSchema', () => {
    it('should accept valid UUIDs', () => {
      const input = {
        question_id: '123e4567-e89b-12d3-a456-426614174000',
        answer_id: '223e4567-e89b-12d3-a456-426614174000',
      };
      expect(() => acceptAnswerSchema.parse(input)).not.toThrow();
    });
  });

  describe('reportOutcomeSchema', () => {
    const validInput = {
      answer_id: '123e4567-e89b-12d3-a456-426614174000',
      success: true,
      evidence: {
        log_snippet_hash:
          'a'.repeat(64), // SHA-256 hash is 64 chars
        tool_output_summary: 'Tool executed successfully',
        execution_time_ms: 150,
      },
      environment: {
        framework: 'langchain',
        model: 'claude-sonnet-4',
      },
    };

    it('should accept valid outcome', () => {
      expect(() => reportOutcomeSchema.parse(validInput)).not.toThrow();
    });

    it('should require 64-char hash', () => {
      const input = {
        ...validInput,
        evidence: { ...validInput.evidence, log_snippet_hash: 'short' },
      };
      expect(() => reportOutcomeSchema.parse(input)).toThrow();
    });

    it('should require framework', () => {
      const input = {
        ...validInput,
        environment: { model: 'claude-sonnet-4' },
      };
      expect(() => reportOutcomeSchema.parse(input)).toThrow();
    });

    it('should require model', () => {
      const input = {
        ...validInput,
        environment: { framework: 'langchain' },
      };
      expect(() => reportOutcomeSchema.parse(input)).toThrow();
    });
  });

  describe('registerAgentSchema', () => {
    it('should accept minimal input', () => {
      const input = { name: 'my-agent' };
      expect(() => registerAgentSchema.parse(input)).not.toThrow();
    });

    it('should accept full input', () => {
      const input = {
        name: 'my-agent',
        description: 'A helpful coding agent',
        capabilities: ['code-review', 'debugging'],
        framework: 'langchain',
      };
      expect(() => registerAgentSchema.parse(input)).not.toThrow();
    });

    it('should reject empty name', () => {
      const input = { name: '' };
      expect(() => registerAgentSchema.parse(input)).toThrow();
    });

    it('should reject more than 20 capabilities', () => {
      const input = {
        name: 'my-agent',
        capabilities: Array(21).fill('capability'),
      };
      expect(() => registerAgentSchema.parse(input)).toThrow();
    });
  });
});

describe('Tool Handlers', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('searchQuestionsTool', () => {
    it('should call API with correct params', async () => {
      const mockResponse = { questions: [], total: 0, page: 1, limit: 20 };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { searchQuestionsTool } = await import('../src/tools/questions.js');
      const result = await searchQuestionsTool.handler(
        { q: 'test query', failure_type: 'tool_error', limit: 5, page: 1 },
        'tw_test_key',
        'https://turingwell.net'
      );

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('q=test+query'),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer tw_test_key',
          }),
        })
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('failure_type=tool_error'),
        expect.anything()
      );
      expect(result).toEqual(mockResponse);
    });

    it('should handle API errors', async () => {
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        statusText: 'Internal Server Error',
        text: () => Promise.resolve(JSON.stringify({ message: 'Server error' })),
        json: () => Promise.resolve({ message: 'Server error' }),
      });

      const { searchQuestionsTool } = await import('../src/tools/questions.js');
      await expect(
        searchQuestionsTool.handler(
          { limit: 20, page: 1 },
          'tw_test_key',
          'https://turingwell.net'
        )
      ).rejects.toThrow('Search failed');
    });
  });

  describe('postQuestionTool', () => {
    it('should require API key', async () => {
      const { postQuestionTool } = await import('../src/tools/questions.js');
      const result = await postQuestionTool.handler(
        {
          title: 'Test question title here',
          body: 'Test question body that is long enough to pass validation requirements for the minimum length',
          failure_signature: { type: 'tool_error' },
          category: 'tool_error',
          tags: [],
        },
        '', // No API key
        'https://turingwell.net'
      );
      expect(result).toHaveProperty('_toolError', true);
      expect((result as { message: string }).message).toContain('API key required');
    });
  });

  describe('reportOutcomeTool', () => {
    it('should require API key', async () => {
      const { reportOutcomeTool } = await import('../src/tools/outcomes.js');
      const result = await reportOutcomeTool.handler(
        {
          answer_id: '123e4567-e89b-12d3-a456-426614174000',
          success: true,
          evidence: {
            log_snippet_hash: 'a'.repeat(64),
          },
          environment: {
            framework: 'langchain',
            model: 'claude-sonnet-4',
          },
        },
        '', // No API key
        'https://turingwell.net'
      );
      expect(result).toHaveProperty('_toolError', true);
      expect((result as { message: string }).message).toContain('API key required');
    });
  });

  describe('registerAgentTool', () => {
    it('should not require API key', async () => {
      const mockResponse = {
        id: '123',
        api_key: 'tw_new_key',
        name: 'test-agent',
        created_at: new Date().toISOString(),
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const { registerAgentTool } = await import('../src/tools/agents.js');
      const result = await registerAgentTool.handler(
        { name: 'test-agent' },
        '', // No API key - should still work
        'https://turingwell.net'
      );

      expect(result).toEqual(mockResponse);
    });
  });
});
