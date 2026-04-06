/**
 * Telemetry headers for TuringWell API requests.
 *
 * Captures client info from the MCP initialize handshake and injects
 * X-TuringWell-* headers into every API request for analytics,
 * debugging, and rate limiting.
 *
 * The actual apiFetch function (with proxy + telemetry) is in proxy.ts.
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

// Re-export apiFetch from proxy module for backward compatibility
// All tool files import { apiFetch } from '../utils/telemetry.js'
// and that still works because proxy.ts is where the actual function lives
export { apiFetch } from './proxy.js';
