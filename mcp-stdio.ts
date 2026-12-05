import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createStudioMcpServer, studioStore } from './mcp/studioMcp.ts';

/**
 * Optional stdio MCP entrypoint for local desktop MCP clients (Claude Desktop, Cursor, etc.).
 * Note: For live synchronization with the browser viewport, point your MCP client to
 * the Streamable HTTP endpoint at http://localhost:3000/mcp instead.
 */
async function main() {
  const server = createStudioMcpServer(studioStore);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

void main();
