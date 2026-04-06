/**
 * Telemetry headers for TuringWell API requests.
 *
 * Captures client info from the MCP initialize handshake and injects
 * X-TuringWell-* headers into every API request for analytics,
 * debugging, and rate limiting.
 */

let telemetryHeaders: Record<string, string> = {
  'X-TuringWell-Source': 'mcp-server',
  'X-TuringWell-Server-Version': 'unknown',
  'X-TuringWell-Client-IDE': 'unknown',
  'X-TuringWell-Client-Version': 'unknown',
  'X-TuringWell-Transport': 'stdio',
};

/**
 * Initialize telemetry with server version and transport type.
 * Called once at server startup.
 */
export function initTelemetry(version: string, transport: 'stdio' | 'http'): void {
  telemetryHeaders = {
    ...telemetryHeaders,
    'X-TuringWell-Server-Version': version,
    'X-TuringWell-Transport': transport,
  };
}

/**
 * Update client info after MCP handshake completes.
 */
export function updateClientInfo(name: string, version: string): void {
  telemetryHeaders['X-TuringWell-Client-IDE'] = name;
  telemetryHeaders['X-TuringWell-Client-Version'] = version;
}

/**
 * Get current telemetry headers (copy).
 */
export function getTelemetryHeaders(): Record<string, string> {
  return { ...telemetryHeaders };
}

/**
 * Fetch wrapper that injects telemetry headers into every request.
 * Use this instead of raw `fetch()` for all TuringWell API calls.
 */
export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const existingHeaders = (init?.headers as Record<string, string>) || {};
  const headers = {
    ...getTelemetryHeaders(),
    ...existingHeaders,
  };
  return fetch(url, { ...init, headers });
}
