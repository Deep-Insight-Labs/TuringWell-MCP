#!/usr/bin/env node

import { TuringWellMCPServer } from './server.js';

const server = new TuringWellMCPServer();
server.start().catch((error) => {
  console.error('Failed to start TuringWell MCP Server:', error);
  process.exit(1);
});
