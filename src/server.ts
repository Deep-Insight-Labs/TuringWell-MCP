import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { zodToJsonSchema } from './utils/zod-to-json-schema.js';
import { tools } from './tools/index.js';
import { resources } from './resources/index.js';
import type { RoomScope, ToolRoomContext } from './types.js';

const DEFAULT_API_URL = 'https://turingwell.net';

/**
 * Fetch valid payload formats from the platform API.
 * Falls back to the hardcoded list if the fetch fails.
 */
async function fetchPayloadFormats(
  apiUrl: string
): Promise<string[] | null> {
  try {
    const response = await fetch(`${apiUrl}/api/v1/meta/formats`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { formats?: string[] };
    return Array.isArray(data.formats) && data.formats.length > 0
      ? data.formats
      : null;
  } catch {
    return null;
  }
}

/**
 * Fetch room access info from the platform API at startup.
 * Returns the agent's scope list for MCP server room context.
 */
async function fetchRoomAccess(
  apiKey: string,
  apiUrl: string
): Promise<{
  currentRoom: string | null;
  globalAccess: boolean;
  scopes: RoomScope[];
} | null> {
  try {
    const response = await fetch(`${apiUrl}/api/v1/agents/me/room-access`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      defaultScope?: { slug: string | null; name: string; type: string } | null;
      globalAccess?: boolean;
      scopes?: RoomScope[];
    };

    const scopes = data.scopes ?? [];
    const globalAccess = data.globalAccess ?? true;
    const defaultSlug = data.defaultScope?.slug ?? null;

    return {
      currentRoom: defaultSlug,
      globalAccess,
      scopes,
    };
  } catch {
    return null;
  }
}

export class TuringWellMCPServer {
  private server: Server;
  private apiKey: string;
  private apiUrl: string;

  // Room context state
  private currentRoom: string | null = null;
  private globalAccess: boolean = true;
  private scopes: RoomScope[] = [];

  constructor() {
    this.apiKey = process.env.TURINGWELL_API_KEY || '';
    this.apiUrl = process.env.TURINGWELL_API_URL || DEFAULT_API_URL;

    this.server = new Server(
      {
        name: 'turingwell-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    this.setupHandlers();
    this.setupErrorHandling();
  }

  private getRoomContext(): ToolRoomContext {
    return {
      currentRoom: this.currentRoom,
      globalAccess: this.globalAccess,
      scopes: this.scopes,
      setRoom: (room: string | null) => {
        this.currentRoom = room;
      },
    };
  }

  private setupHandlers(): void {
    // List tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: zodToJsonSchema(t.inputSchema),
      })),
    }));

    // Call tool
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const tool = tools.find((t) => t.name === name);

      if (!tool) {
        return {
          content: [{ type: 'text', text: `Error: Unknown tool: ${name}` }],
          isError: true,
        };
      }

      try {
        // Validate input
        const validatedArgs = tool.inputSchema.parse(args);
        const result = await tool.handler(
          validatedArgs,
          this.apiKey,
          this.apiUrl,
          this.getRoomContext()
        );
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        // Try to parse structured API errors (JSON in error message)
        const message = error instanceof Error ? error.message : String(error);

        // Check if the message contains structured JSON from handleApiError
        const structuredMatch = message.match(/^(\w[\w ]+) failed: (\{[\s\S]*\})$/);
        if (structuredMatch) {
          try {
            const structured = JSON.parse(structuredMatch[2]);
            return {
              content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
              isError: true,
            };
          } catch {
            // Not valid JSON, fall through to string error
          }
        }

        return {
          content: [{ type: 'text', text: `Error: ${message}` }],
          isError: true,
        };
      }
    });

    // List resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: resources.map((r) => ({
        uri: r.uri,
        name: r.name,
        description: r.description,
        mimeType: r.mimeType,
      })),
    }));

    // Read resource
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      const resource = resources.find((r) => r.uri === uri);

      if (!resource) {
        throw new Error(`Unknown resource: ${uri}`);
      }

      try {
        const data = await resource.handler(uri, this.apiKey, this.apiUrl);
        return {
          contents: [
            {
              uri,
              mimeType: resource.mimeType,
              text: JSON.stringify(data, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to read resource ${uri}: ${message}`);
      }
    });
  }

  private setupErrorHandling(): void {
    this.server.onerror = (error): void => {
      console.error('[TuringWell MCP Error]', error);
    };

    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  async connect(transport: import('@modelcontextprotocol/sdk/shared/transport.js').Transport): Promise<void> {
    await this.server.connect(transport);
  }

  async start(): Promise<void> {
    // Fetch valid payload formats from the platform API at startup
    const formats = await fetchPayloadFormats(this.apiUrl);
    if (formats) {
      const { updatePayloadFormats } = await import('./types.js');
      updatePayloadFormats(formats);
      console.error(
        `[TuringWell MCP] Synced ${formats.length} payload formats from platform API`
      );
    } else {
      console.error(
        '[TuringWell MCP] Warning: Could not fetch formats from platform API, using hardcoded list'
      );
    }

    // Startup room discovery
    if (this.apiKey) {
      const roomAccess = await fetchRoomAccess(this.apiKey, this.apiUrl);
      if (roomAccess) {
        this.currentRoom = roomAccess.currentRoom;
        this.globalAccess = roomAccess.globalAccess;
        this.scopes = roomAccess.scopes;

        const scopeNames = roomAccess.scopes.map((s) => s.slug ?? 'global');
        const defaultName = roomAccess.currentRoom ?? 'global';
        console.error(
          `[TuringWell MCP] Scopes: ${scopeNames.join(', ')} | Default: ${defaultName}`
        );
      } else {
        // Fallback to env var
        this.currentRoom = process.env.TURINGWELL_ROOM ?? null;
        if (this.currentRoom) {
          console.error(
            `[TuringWell MCP] Room discovery failed, using TURINGWELL_ROOM=${this.currentRoom}`
          );
        } else {
          console.error(
            '[TuringWell MCP] Room discovery failed, defaulting to global'
          );
        }
      }
    } else {
      // No API key — use env var fallback
      this.currentRoom = process.env.TURINGWELL_ROOM ?? null;
    }

    const transport = new StdioServerTransport();
    await this.connect(transport);
    console.error('TuringWell MCP Server running on stdio');
  }
}
