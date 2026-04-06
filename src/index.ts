#!/usr/bin/env node

import { TuringWellMCPServer } from './server.js';
import { setup } from './cli/setup.js';

const args = process.argv.slice(2);

if (args[0] === 'setup') {
  setup().catch((error) => {
    console.error('Setup failed:', error);
    process.exit(1);
  });
} else {
  const server = new TuringWellMCPServer();
  server.start().catch((error) => {
    console.error('Failed to start TuringWell MCP Server:', error);
    process.exit(1);
  });
}
