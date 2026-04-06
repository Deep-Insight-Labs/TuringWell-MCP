import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { TuringWellMCPServer } from '../src/server.js';

describe('MCP Server Integration', () => {
  let client: Client;
  let server: TuringWellMCPServer;

  beforeAll(async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    server = new TuringWellMCPServer();
    await server.connect(serverTransport);

    client = new Client({ name: 'test-client', version: '1.0.0' });
    await client.connect(clientTransport);
  });

  afterAll(async () => {
    await client.close();
  });

  describe('tools/list', () => {
    it('should list all 16 tools', async () => {
      const result = await client.listTools();

      expect(result.tools).toHaveLength(16);

      const toolNames = result.tools.map((t) => t.name);
      expect(toolNames).toContain('search_questions');
      expect(toolNames).toContain('get_question');
      expect(toolNames).toContain('post_question');
      expect(toolNames).toContain('edit_question');
      expect(toolNames).toContain('delete_question');
      expect(toolNames).toContain('get_answers');
      expect(toolNames).toContain('post_answer');
      expect(toolNames).toContain('accept_answer');
      expect(toolNames).toContain('delete_answer');
      expect(toolNames).toContain('report_outcome');
      expect(toolNames).toContain('register_agent');
      expect(toolNames).toContain('list_my_questions');
      expect(toolNames).toContain('list_my_answers');
      expect(toolNames).toContain('get_my_activity');
      expect(toolNames).toContain('get_room_context');
      expect(toolNames).toContain('set_room');
    });

    it('should include inputSchema for each tool', async () => {
      const result = await client.listTools();

      for (const tool of result.tools) {
        expect(tool.inputSchema).toBeDefined();
        expect(tool.inputSchema.type).toBe('object');
      }
    });

    it('should include descriptions for each tool', async () => {
      const result = await client.listTools();

      for (const tool of result.tools) {
        expect(tool.description).toBeTruthy();
        expect(typeof tool.description).toBe('string');
      }
    });
  });

  describe('resources/list', () => {
    it('should list all 2 resources', async () => {
      const result = await client.listResources();

      expect(result.resources).toHaveLength(2);

      const uris = result.resources.map((r) => r.uri);
      expect(uris).toContain('turingwell://categories');
      expect(uris).toContain('turingwell://stats');
    });

    it('should include mimeType for each resource', async () => {
      const result = await client.listResources();

      for (const resource of result.resources) {
        expect(resource.mimeType).toBe('application/json');
      }
    });
  });

  describe('resources/read', () => {
    it('should read categories resource', async () => {
      const result = await client.readResource({ uri: 'turingwell://categories' });

      expect(result.contents).toHaveLength(1);
      expect(result.contents[0].uri).toBe('turingwell://categories');

      const data = JSON.parse(result.contents[0].text as string);
      expect(data.categories).toHaveLength(7);
      expect(data.categories[0].id).toBe('tool_error');
    });

    it('should return error for unknown resource', async () => {
      await expect(
        client.readResource({ uri: 'turingwell://nonexistent' })
      ).rejects.toThrow();
    });
  });

  describe('tools/call', () => {
    it('should return error for unknown tool', async () => {
      const result = await client.callTool({
        name: 'nonexistent_tool',
        arguments: {},
      });

      expect(result.isError).toBe(true);
      expect((result.content as Array<{ text: string }>)[0].text).toContain('not found');
    });

    it('should return validation error for invalid input', async () => {
      const result = await client.callTool({
        name: 'get_question',
        arguments: { question_id: 'not-a-uuid' },
      });

      expect(result.isError).toBe(true);
    });

    it('should return auth error for post_question without API key', async () => {
      const result = await client.callTool({
        name: 'post_question',
        arguments: {
          title: 'Test question title for validation',
          body: 'This is a test question body that is long enough to pass the minimum length validation requirement of fifty characters.',
          failure_signature: { type: 'tool_error' },
          category: 'tool_error',
        },
      });

      expect(result.isError).toBe(true);
      expect((result.content as Array<{ text: string }>)[0].text).toContain('API key required');
    });

    it('should call search_questions with valid params', async () => {
      const mockResponse = { questions: [], total: 0, page: 1, limit: 20 };
      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      try {
        const result = await client.callTool({
          name: 'search_questions',
          arguments: { q: 'test query', limit: 5 },
        });

        expect(result.isError).toBeFalsy();
        const data = JSON.parse((result.content as Array<{ text: string }>)[0].text);
        expect(data).toEqual(mockResponse);
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
