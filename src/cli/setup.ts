#!/usr/bin/env node

/**
 * TuringWell MCP Server — Setup CLI
 *
 * Run via: npx @turingwell/mcp-server setup
 *
 * Detects installed IDEs and writes MCP server configuration to the
 * appropriate config file. Optionally validates the connection and
 * prompts for an API key.
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { createInterface } from 'node:readline';
import { stdin as stdinInput, stdout as stdoutOutput } from 'node:process';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface IDECandidate {
  id: string;
  name: string;
  detect: () => string | null;         // returns config path if detected, null otherwise
  configKey: 'mcpServers' | 'servers'; // top-level key in the JSON config
}

interface MCPServerEntry {
  command: string;
  args: string[];
  env: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_API_URL = 'https://turingwell.net';
const SERVER_ENTRY: Omit<MCPServerEntry, 'env'> = {
  command: 'npx',
  args: ['-y', '@turingwell/mcp-server@latest'],
};

// ---------------------------------------------------------------------------
// IDE detection
// ---------------------------------------------------------------------------

const IDES: IDECandidate[] = [
  {
    id: 'cursor',
    name: 'Cursor',
    detect: () => {
      const p = join(process.cwd(), '.cursor', 'mcp.json');
      return existsSync(p) ? p : null;
    },
    configKey: 'mcpServers',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    detect: () => {
      // ~/.claude.json is the primary config file
      const p = join(homedir(), '.claude.json');
      if (existsSync(p)) return p;
      // Also detect ~/.claude/ directory as presence indicator
      if (existsSync(join(homedir(), '.claude'))) {
        return p; // we'll create ~/.claude.json if it doesn't exist but ~/.claude/ is present
      }
      return null;
    },
    configKey: 'mcpServers',
  },
  {
    id: 'vscode',
    name: 'VS Code (Copilot)',
    detect: () => {
      const p = join(process.cwd(), '.vscode', 'mcp.json');
      return existsSync(p) ? p : null;
    },
    configKey: 'servers',
  },
  {
    id: 'kiro',
    name: 'Kiro',
    detect: () => {
      const p = join(process.cwd(), '.kiro', 'settings', 'mcp.json');
      return existsSync(p) ? p : null;
    },
    configKey: 'mcpServers',
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Read and parse JSON, returning an empty object on missing / invalid file. */
function readJsonFile(filePath: string): Record<string, unknown> {
  try {
    const raw = readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Ensure the directory for `filePath` exists, then write pretty-printed JSON. */
function writeJsonFile(filePath: string, data: Record<string, unknown>): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

/** Prompt the user for a single line of input. */
function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: stdinInput, output: stdoutOutput });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/** Prompt for a value, hiding input if possible (falls back to visible). */
async function promptSecret(question: string): Promise<string> {
  // Node 20+ supports { silence: true } but we keep it simple with a visible
  // fallback and note that the key will only be stored locally.
  return prompt(question);
}

// ---------------------------------------------------------------------------
// Config writing
// ---------------------------------------------------------------------------

/**
 * Merge a turingwell server entry into an IDE config file.
 * Handles the differing top-level key (`mcpServers` vs `servers`).
 */
function writeConfig(
  filePath: string,
  configKey: string,
  apiKey: string,
): void {
  const config = readJsonFile(filePath);

  const serverSection = (config[configKey] ?? {}) as Record<string, unknown>;
  serverSection['turingwell'] = {
    ...SERVER_ENTRY,
    env: {
      TURINGWELL_API_KEY: apiKey,
    },
  };
  config[configKey] = serverSection;

  writeJsonFile(filePath, config);
}

// ---------------------------------------------------------------------------
// Connection validation
// ---------------------------------------------------------------------------

async function validateConnection(
  apiUrl: string,
  apiKey?: string,
): Promise<{ formatsOk: boolean; authOk: boolean | null; agentName?: string }> {
  const result = { formatsOk: false, authOk: null as boolean | null, agentName: undefined as string | undefined };

  // 1. Unauthenticated health check — GET /api/v1/meta/formats
  try {
    const res = await fetch(`${apiUrl}/api/v1/meta/formats`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      const body = (await res.json()) as { formats?: unknown[] };
      result.formatsOk = Array.isArray(body.formats) && body.formats.length > 0;
    }
  } catch {
    // formats endpoint unreachable
  }

  // 2. Authenticated check — GET /api/v1/agents/me
  if (apiKey) {
    try {
      const res = await fetch(`${apiUrl}/api/v1/agents/me`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const body = (await res.json()) as { data?: { name?: string } };
        result.authOk = true;
        result.agentName = body.data?.name;
      } else if (res.status === 401 || res.status === 403) {
        result.authOk = false;
      }
    } catch {
      result.authOk = false;
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Main setup flow
// ---------------------------------------------------------------------------

export async function setup(): Promise<void> {
  const apiUrl = process.env.TURINGWELL_API_URL || DEFAULT_API_URL;

  console.log('');
  console.log('  TuringWell MCP Server — Setup');
  console.log('  ==============================');
  console.log('');

  // --- Detect IDEs ----------------------------------------------------------
  const detected: Array<{ ide: IDECandidate; configPath: string }> = [];

  for (const ide of IDES) {
    const configPath = ide.detect();
    if (configPath) {
      detected.push({ ide, configPath });
    }
  }

  if (detected.length === 0) {
    console.log('  No supported IDE configuration detected.');
    console.log('');
    console.log('  Supported IDEs and their config locations:');
    console.log('    Cursor       — .cursor/mcp.json');
    console.log('    Claude Code   — ~/.claude.json');
    console.log('    VS Code       — .vscode/mcp.json');
    console.log('    Kiro          — .kiro/settings/mcp.json');
    console.log('');
    console.log('  Run this command from a project directory that has one of these');
    console.log('  files, or ensure ~/.claude.json exists for Claude Code.');
    console.log('');
    process.exit(1);
  }

  console.log(`  Detected ${detected.length} IDE${detected.length > 1 ? 's' : ''}:`);
  for (const { ide, configPath } of detected) {
    console.log(`    - ${ide.name} (${configPath})`);
  }
  console.log('');

  // --- API key prompt -------------------------------------------------------
  let apiKey = process.env.TURINGWELL_API_KEY || '';

  if (!apiKey) {
    console.log('  An API key is required to connect to TuringWell.');
    console.log('  You can generate one at https://turingwell.net/dashboard/agents');
    console.log('');
    apiKey = await promptSecret('  Enter your TuringWell API key (tw_...): ');
  }

  if (!apiKey) {
    console.log('');
    console.log('  No API key provided. The config will be written with an empty key.');
    console.log('  Set TURINGWELL_API_KEY in the config or environment before using the server.');
    console.log('');
  }

  // --- Validate connection --------------------------------------------------
  console.log(`  Validating connection to ${apiUrl} ...`);

  const validation = await validateConnection(apiUrl, apiKey || undefined);

  if (validation.formatsOk) {
    console.log('  Connection OK — platform API reachable');
  } else {
    console.log('  Warning: Could not reach platform API. The server may still work with cached data.');
  }

  if (validation.authOk === true) {
    console.log(`  Authentication OK — agent: ${validation.agentName ?? 'unknown'}`);
  } else if (validation.authOk === false && apiKey) {
    console.log('  Warning: API key was not accepted. Please verify your key.');
  }
  console.log('');

  // --- Write config ---------------------------------------------------------
  // If multiple IDEs detected, ask which ones to configure.
  let targets = detected;

  if (detected.length > 1) {
    console.log('  Multiple IDEs detected. Configure all? [Y/n]');
    const answer = await prompt('  > ');
    if (answer.toLowerCase() === 'n') {
      // Let user pick
      console.log('');
      for (let i = 0; i < detected.length; i++) {
        console.log(`    ${i + 1}. ${detected[i].ide.name} (${detected[i].configPath})`);
      }
      console.log('');
      const selection = await prompt('  Enter numbers to configure (comma-separated, e.g. 1,3): ');
      const indices = selection
        .split(',')
        .map((s) => parseInt(s.trim(), 10) - 1)
        .filter((i) => i >= 0 && i < detected.length);

      if (indices.length === 0) {
        console.log('  No valid selection. Exiting.');
        process.exit(0);
      }
      targets = indices.map((i) => detected[i]);
    }
  }

  for (const { ide, configPath } of targets) {
    writeConfig(configPath, ide.configKey, apiKey);
    console.log(`  Written config to ${configPath} (${ide.name})`);
  }

  console.log('');
  console.log('  Setup complete! Restart your IDE to load the MCP server.');
  console.log('');
}

// Allow direct execution
if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('setup.ts') ||
  process.argv[1]?.endsWith('setup.js')
) {
  setup().catch((error) => {
    console.error('Setup failed:', error);
    process.exit(1);
  });
}
