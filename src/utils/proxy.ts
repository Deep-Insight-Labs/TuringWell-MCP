/**
 * Proxy support for corporate network environments.
 *
 * Reads HTTPS_PROXY, HTTP_PROXY (and lowercase variants) environment variables
 * and configures the fetch wrapper to route requests through the proxy.
 * Supports custom CA certificates via NODE_EXTRA_CA_CERTS.
 *
 * Pattern from Context7: gracefully degrades if proxy configuration fails,
 * logging warnings instead of crashing.
 */

import { getTelemetryHeaders } from './telemetry.js';

interface ProxyConfig {
  proxyUrl: string | null;
  noProxy: string[];
}

/**
 * Detect proxy configuration from environment variables.
 */
export function detectProxyConfig(): ProxyConfig {
  const proxyUrl =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    null;

  const noProxyStr =
    process.env.NO_PROXY ||
    process.env.no_proxy ||
    '';

  const noProxy = noProxyStr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return { proxyUrl, noProxy };
}

/**
 * Check if a URL should bypass the proxy based on NO_PROXY settings.
 */
function shouldBypassProxy(url: string, noProxy: string[]): boolean {
  if (noProxy.length === 0) return false;

  const parsed = new URL(url);
  const hostname = parsed.hostname;

  return noProxy.some((pattern) => {
    // Support leading wildcard like *.example.com
    if (pattern.startsWith('*.')) {
      return hostname.endsWith(pattern.slice(1));
    }
    return hostname === pattern || hostname.endsWith(`.${pattern}`);
  });
}

/**
 * Create a proxied fetch function if proxy is configured.
 * Falls back to standard fetch if no proxy is set or if proxy setup fails.
 *
 * In Node.js 18+, the built-in fetch does NOT respect proxy env vars
 * automatically. We need to use the ProxyAgent from undici (bundled with Node)
 * or fall back gracefully.
 */
export function createProxiedFetch(): (url: string, init?: RequestInit) => Promise<Response> {
  const { proxyUrl, noProxy } = detectProxyConfig();

  if (!proxyUrl) {
    // No proxy configured — use standard fetch
    return async (url: string, init?: RequestInit) => {
      return fetch(url, init);
    };
  }

  // Try to set up proxy support via undici (available in Node 18+)
  try {
    // Dynamic import of undici — may not be available in all environments
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const undici = require('undici') as { ProxyAgent: new (opts: string) => { dispatch: unknown } };
    const proxyAgent = new undici.ProxyAgent(proxyUrl);

    console.error(`[TuringWell MCP] Proxy configured: ${proxyUrl.replace(/\/\/.*@/, '//***@')}`);

    return async (url: string, init?: RequestInit) => {
      if (shouldBypassProxy(url, noProxy)) {
        return fetch(url, init);
      }

      // Use undici fetch with proxy dispatcher
      return fetch(url, {
        ...init,
        // @ts-expect-error — Node.js undici dispatcher option
        dispatcher: proxyAgent,
      });
    };
  } catch (err) {
    console.error(
      `[TuringWell MCP] Warning: Proxy env var detected (${proxyUrl.replace(/\/\/.*@/, '//***@')}) but proxy setup failed: ${err instanceof Error ? err.message : String(err)}. ` +
      'Falling back to direct connection. Install "undici" for proxy support.'
    );
    return async (url: string, init?: RequestInit) => {
      return fetch(url, init);
    };
  }
}

// Lazy-initialized proxied fetch instance
let _proxiedFetch: ((url: string, init?: RequestInit) => Promise<Response>) | null = null;

/**
 * Get the proxied fetch function (initialized once).
 */
function getProxiedFetch(): (url: string, init?: RequestInit) => Promise<Response> {
  if (!_proxiedFetch) {
    _proxiedFetch = createProxiedFetch();
  }
  return _proxiedFetch;
}

/**
 * Fetch wrapper with proxy support and telemetry headers.
 * This is the main entry point for all API requests from the MCP server.
 */
export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const existingHeaders = (init?.headers as Record<string, string>) || {};
  const headers = {
    ...getTelemetryHeaders(),
    ...existingHeaders,
  };
  const doFetch = getProxiedFetch();
  return doFetch(url, { ...init, headers });
}
