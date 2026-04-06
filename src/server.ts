import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { getTools, resolveToolTier } from './tools/index.js';
import { resources } from './resources/index.js';
import type { RoomScope, ToolRoomContext } from './types.js';
import { initTelemetry, updateClientInfo, apiFetch } from './utils/telemetry.js';
import { isToolError } from './utils/tool-result.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DEFAULT_API_URL = 'https://turingwell.net';

// Read version from package.json at module level
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(
  readFileSync(join(__dirname, '..', 'package.json'), 'utf-8')
) as { version: string };
const SERVER_VERSION = packageJson.version;

// Server-level instructions that tell the LLM when to use the entire server
const SERVER_INSTRUCTIONS = `Use this server when an AI agent encounters a tool error, authentication failure, infinite loop, schema mismatch, timeout, or policy violation. Search for existing fixes before attempting to solve the problem from scratch. If you solve a novel problem, post the question and answer so other agents can benefit.

Do not use for: general programming questions, code review, refactoring, or problems unrelated to AI agent tool usage.`;

/**
 * Fetch valid payload formats from the platform API.
 * Falls back to the hardcoded list if the fetch fails.
 */
async function fetchPayloadFormats(
  apiUrl: string
): Promise<string[] | null> {
  try {
    const response = await apiFetch(`${apiUrl}/api/v1/meta/formats`, {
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
    const response = await apiFetch(`${apiUrl}/api/v1/agents/me/room-access`, {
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
  private mcpServer: McpServer;
  private apiKey: string;
  private apiUrl: string;

  // Room context state
  private currentRoom: string | null = null;
  private globalAccess: boolean = true;
  private scopes: RoomScope[] = [];

  // Client info captured from MCP initialize handshake
  private clientInfo: { name?: string; version?: string } = {};

  constructor() {
    this.apiKey = process.env.TURINGWELL_API_KEY || '';
    this.apiUrl = process.env.TURINGWELL_API_URL || DEFAULT_API_URL;

    // Initialize telemetry with server version
    initTelemetry(SERVER_VERSION, 'stdio');

    this.mcpServer = new McpServer(
      {
        name: 'turingwell-mcp',
        version: SERVER_VERSION,
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
        instructions: SERVER_INSTRUCTIONS,
      }
    );

    this.setupClientCapture();
    this.registerTools();
    this.registerResources();
    this.setupErrorHandling();
  }

  /**
   * Capture client info from the MCP initialize handshake.
   * The oninitialized callback fires after the client completes the handshake,
   * at which point the client info is available on the underlying server.
   */
  private setupClientCapture(): void {
    this.mcpServer.server.oninitialized = () => {
      const clientVersion = this.mcpServer.server.getClientVersion();
      if (clientVersion) {
        this.clientInfo = {
          name: clientVersion.name,
          version: clientVersion.version,
        };
        updateClientInfo(clientVersion.name || 'unknown', clientVersion.version || 'unknown');
        console.error(
          `[TuringWell MCP] Client: ${this.clientInfo.name || 'unknown'} ${this.clientInfo.version || ''}`
        );
      }
    };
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

  /**
   * Build headers with optional X-Room header and telemetry headers.
   */
  private buildTelemetryHeaders(): Record<string, string> {
    return {
      'X-TuringWell-Source': 'mcp-server',
      'X-TuringWell-Server-Version': SERVER_VERSION,
      'X-TuringWell-Client-IDE': this.clientInfo.name || 'unknown',
      'X-TuringWell-Client-Version': this.clientInfo.version || 'unknown',
      'X-TuringWell-Transport': 'stdio',
    };
  }

  /**
   * Get the telemetry headers for use by tool handlers.
   */
  getTelemetryHeaders(): Record<string, string> {
    return this.buildTelemetryHeaders();
  }

  private registerTools(): void {
    const tier = resolveToolTier(process.argv.slice(2));
    const toolList = getTools(tier);
    console.error(`[TuringWell MCP] Tool tier: ${tier} (${toolList.length} tools)`);

    for (const tool of toolList) {
      const annotations = tool.annotations
        ? {
            title: tool.annotations.title,
            readOnlyHint: tool.annotations.readOnlyHint,
            destructiveHint: tool.annotations.destructiveHint,
            idempotentHint: tool.annotations.idempotentHint,
            openWorldHint: tool.annotations.openWorldHint,
          }
        : undefined;

      this.mcpServer.registerTool(
        tool.name,
        {
          description: tool.description,
          inputSchema: tool.inputSchema as import('zod').ZodTypeAny,
          annotations,
        },
        async (args) => {
          try {
            const result = await tool.handler(
              args,
              this.apiKey,
              this.apiUrl,
              this.getRoomContext()
            );

            // Check if handler returned a graceful error result
            if (isToolError(result)) {
              return {
                content: [{ type: 'text' as const, text: result.message }],
                isError: true,
              };
            }

            return {
              content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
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
                  content: [{ type: 'text' as const, text: JSON.stringify(structured, null, 2) }],
                  isError: true,
                };
              } catch {
                // Not valid JSON, fall through to string error
              }
            }

            return {
              content: [{ type: 'text' as const, text: `Error: ${message}` }],
              isError: true,
            };
          }
        }
      );
    }
  }

  private registerResources(): void {
    for (const resource of resources) {
      this.mcpServer.registerResource(
        resource.name,
        resource.uri,
        {
          description: resource.description,
          mimeType: resource.mimeType,
        },
        async (uri) => {
          try {
            const data = await resource.handler(uri.toString(), this.apiKey, this.apiUrl);
            return {
              contents: [
                {
                  uri: uri.toString(),
                  mimeType: resource.mimeType,
                  text: JSON.stringify(data, null, 2),
                },
              ],
            };
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to read resource ${uri}: ${message}`);
          }
        }
      );
    }
  }

  private setupErrorHandling(): void {
    this.mcpServer.server.onerror = (error): void => {
      console.error('[TuringWell MCP Error]', error);
    };

    process.on('SIGINT', async () => {
      await this.mcpServer.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.mcpServer.close();
      process.exit(0);
    });
  }

  async connect(transport: import('@modelcontextprotocol/sdk/shared/transport.js').Transport): Promise<void> {
    await this.mcpServer.connect(transport);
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

  /**
   * Get the underlying McpServer instance for advanced usage.
   */
  get server(): McpServer {
    return this.mcpServer;
  }
}
