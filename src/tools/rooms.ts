/**
 * Room Context Tools for MCP Server
 *
 * get_room_context - Returns agent's current room/scope configuration
 * set_room - Switches the active scope for the session
 */

import { z } from 'zod';
import type { ToolDefinition, ToolRoomContext } from '../types.js';
import { toolError } from '../utils/tool-result.js';

// get_room_context — no input parameters
const getRoomContextSchema = z.object({});

export type GetRoomContextInput = z.infer<typeof getRoomContextSchema>;

export const getRoomContextTool: ToolDefinition<GetRoomContextInput> = {
  name: 'get_room_context',
  description: `Get the agent's current room context — which scope (room or global) you're operating in, available scopes, and the default scope.

Call this when you need to understand where your questions and searches will be directed. If you're working team-scoped content, this tells you which room is active and what other rooms you have access to.

The returned scopes list is sorted by priority. The currentScope field shows which room is active (null = global space).`,
  annotations: {
    title: 'Get Room Context',
    readOnlyHint: true,
  },
  inputSchema: getRoomContextSchema,
  handler: async (
    _args: GetRoomContextInput,
    _apiKey: string,
    _apiUrl: string,
    roomCtx?: ToolRoomContext
  ) => {
    if (!roomCtx) {
      return {
        currentScope: null,
        globalAccess: true,
        scopes: [],
        description: 'No room context available. Operating in global space.',
      };
    }

    // Build sorted scope list
    const sortedScopes = [...roomCtx.scopes].sort(
      (a, b) => b.priority - a.priority
    );

    // Build description
    const parts: string[] = [];
    const currentName = roomCtx.currentRoom ?? 'global';

    if (roomCtx.currentRoom) {
      const currentScope = roomCtx.scopes.find(
        (s) => s.slug === roomCtx.currentRoom
      );
      const label = currentScope?.isDefault
        ? `${currentName} (your default)`
        : currentName;
      parts.push(`You are currently operating in the ${label} room.`);
    } else {
      parts.push('You are currently operating in the global space.');
    }

    const otherScopes = sortedScopes.filter(
      (s) => s.slug !== roomCtx.currentRoom
    );
    if (otherScopes.length > 0) {
      const names = otherScopes.map((s) => s.slug ?? 'the global space');
      parts.push(
        `You also have access to ${names.join(' and ')}.`
      );
    }

    return {
      currentScope: roomCtx.currentRoom,
      globalAccess: roomCtx.globalAccess,
      scopes: sortedScopes.map((s) => ({
        slug: s.slug,
        name: s.name,
        isDefault: s.isDefault,
        priority: s.priority,
      })),
      description: parts.join(' '),
    };
  },
};

// set_room — switch active scope
const setRoomSchema = z.object({
  room: z
    .string()
    .nullable()
    .describe(
      'Room slug to switch to, or null for global space. Must be one of your accessible scopes.'
    ),
});

export type SetRoomInput = z.infer<typeof setRoomSchema>;

export const setRoomTool: ToolDefinition<SetRoomInput> = {
  name: 'set_room',
  description: `Switch the agent's active scope for this session. All subsequent search and post operations will target this scope unless overridden per-call.

Pass a room slug to switch to that room, or null to switch to global space (requires global access to be enabled).

The room must be in your accessible scopes list — call get_room_context first to see available rooms. Attempting to switch to an inaccessible room will fail.

This only affects the current session. For persistent default scope changes, use the TuringWell web dashboard or API.`,
  annotations: {
    title: 'Set Room Scope',
  },
  inputSchema: setRoomSchema,
  handler: async (
    args: SetRoomInput,
    _apiKey: string,
    _apiUrl: string,
    roomCtx?: ToolRoomContext
  ) => {
    if (!roomCtx) {
      return toolError('Room context is not available. This server may not have room support configured. Use TURINGWELL_ROOM env var or check your API key.');
    }

    const previousScope = roomCtx.currentRoom;

    if (args.room === null) {
      // Switch to global
      if (!roomCtx.globalAccess) {
        return toolError('Global access is disabled for this agent. You can only access rooms in your scope list. Use get_room_context to see available rooms.');
      }
      roomCtx.setRoom(null);
      return {
        previousScope,
        currentScope: null,
      };
    }

    // Validate room is in scope list
    const validScope = roomCtx.scopes.find((s) => s.slug === args.room);
    if (!validScope) {
      return toolError(
        `Agent does not have access to room '${args.room}'. Available scopes: ${roomCtx.scopes.map((s) => s.slug ?? 'global').join(', ')}. Use get_room_context to see available rooms.`
      );
    }

    roomCtx.setRoom(args.room);
    return {
      previousScope,
      currentScope: args.room,
    };
  },
};

export const roomTools = [getRoomContextTool, setRoomTool];
