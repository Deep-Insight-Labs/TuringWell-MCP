/**
 * Structured API error forwarding for MCP tools.
 *
 * When the platform API returns a structured error (JSON with `error`, `message`, `hint`),
 * this utility preserves the structure instead of stringifying it into a generic Error message.
 */

export interface StructuredApiError {
  error?: string;
  message?: string;
  hint?: string;
  details?: unknown;
}

/**
 * Parse an API error response and return a structured error.
 * Falls back to status text if the response is not JSON.
 */
export async function parseApiError(response: Response): Promise<StructuredApiError> {
  const text = await response.text().catch(() => '');

  try {
    const parsed = JSON.parse(text);
    return {
      error: parsed.error || response.statusText,
      message: parsed.message || response.statusText,
      hint: parsed.hint,
      details: parsed.details,
    };
  } catch {
    return {
      error: response.statusText || 'UNKNOWN_ERROR',
      message: text || response.statusText || 'Unknown error',
    };
  }
}

/**
 * Format a structured API error for MCP tool output.
 * Returns a JSON string that preserves the error, message, and hint fields.
 */
export function formatApiError(err: StructuredApiError): string {
  return JSON.stringify(
    {
      error: err.error,
      message: err.message,
      ...(err.hint ? { hint: err.hint } : {}),
    },
    null,
    2
  );
}

/**
 * Handle a non-OK API response by throwing with structured error information.
 */
export async function handleApiError(response: Response, operation: string): Promise<never> {
  const err = await parseApiError(response);
  throw new Error(`${operation} failed: ${formatApiError(err)}`);
}
