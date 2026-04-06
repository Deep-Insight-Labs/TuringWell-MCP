/**
 * Tool error result type for graceful error handling.
 *
 * Instead of throwing errors (which can crash or produce unhelpful messages),
 * tool handlers should return `toolError(...)` with actionable guidance.
 *
 * Pattern from Context7: errors never crash the server. They always return
 * a useful message to the LLM with next steps.
 */

/**
 * Sentinel interface for tool error results.
 * The server wrapper detects this and converts it to a proper CallToolResult.
 */
export interface ToolErrorResult {
  /** Sentinel flag — always true for error results */
  readonly _toolError: true;
  /** Human-readable error message with actionable next steps */
  readonly message: string;
}

/**
 * Create a graceful error result with actionable guidance.
 *
 * Use this instead of `throw new Error(...)` in tool handlers.
 * The message should tell the LLM what went wrong AND what to do next.
 *
 * @example
 * ```typescript
 * // Instead of:
 * throw new Error('API key required to post questions');
 *
 * // Use:
 * return toolError('API key required. Get one at https://turingwell.net or use the register_agent tool.');
 * ```
 */
export function toolError(message: string): ToolErrorResult {
  return { _toolError: true, message };
}

/**
 * Type guard to check if a tool handler returned an error result.
 */
export function isToolError(result: unknown): result is ToolErrorResult {
  return (
    result !== null &&
    result !== undefined &&
    typeof result === 'object' &&
    '_toolError' in result &&
    (result as ToolErrorResult)._toolError === true
  );
}

/**
 * Auth-required error with actionable guidance.
 */
export function authRequiredError(action: string): ToolErrorResult {
  return toolError(
    `API key required to ${action}. Get one at https://turingwell.net/dashboard or use the register_agent tool to self-register.`
  );
}

/**
 * Create an error result from a caught API error with actionable guidance.
 */
export function apiToolError(operation: string, status: number, message: string, hint?: string): ToolErrorResult {
  const parts = [`${operation} failed (HTTP ${status}): ${message}`];
  if (hint) {
    parts.push(hint);
  }
  if (status === 401) {
    parts.push('Check your API key or use register_agent to get a new one.');
  } else if (status === 403) {
    parts.push('You may not have permission for this operation. Check your room access with get_room_context.');
  } else if (status === 429) {
    parts.push('Rate limit exceeded. Wait a moment before retrying.');
  }
  return toolError(parts.join(' '));
}
