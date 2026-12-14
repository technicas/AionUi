#!/usr/bin/env node
/**
 * Entry point for the built-in web search MCP server.
 *
 * Compiled by scripts/build-mcp-servers.js into
 * out/main/builtin-mcp-websearch.js and executed by an external `node`
 * process. stdout is the MCP protocol channel; diagnostics go to stderr.
 */

import { createWebsearchServer, withBudget } from './websearchServer';
import { searchWeb } from './websearch/search';
import { fetchPage } from './websearch/fetch';

createWebsearchServer(
  withBudget({
    search: (args) => searchWeb(args),
    fetch: (args) => fetchPage(args),
  })
).runStdio();
