import { randomUUID, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { buildConnectorOpenApiSpec } from './mcp/openApiSpec.ts';
import {
  createStudioMcpServer,
  executeConnectorTool,
  getCatalogSummary,
  getSceneSummary,
  MCP_TOOL_CATALOG,
  studioStore,
} from './mcp/studioMcp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

function resolveRequestOrigin(req: Request): string {
  const protoRaw = req.headers['x-forwarded-proto'];
  const protoCandidate = (Array.isArray(protoRaw) ? protoRaw[0] : protoRaw ?? req.protocol ?? 'http')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = protoCandidate === 'https' ? 'https' : 'http';

  const hostRaw = req.headers['x-forwarded-host'] ?? req.headers.host;
  const hostCandidate = (Array.isArray(hostRaw) ? hostRaw[0] : hostRaw ?? '')
    .split(',')[0]
    .trim();
  const safeHost = /^[a-zA-Z0-9._:-]+$/.test(hostCandidate)
    ? hostCandidate
    : `127.0.0.1:${PORT}`;

  return `${proto}://${safeHost}`;
}

function connectorCors(req: Request, res: Response, next: NextFunction): void {
  const configuredToken = process.env.MCP_AUTH_TOKEN?.trim();
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const isValidHttpOrigin = /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(originHeader);

  if (configuredToken) {
    if (isValidHttpOrigin) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
  } else {
    res.setHeader('Access-Control-Allow-Origin', isValidHttpOrigin ? originHeader : '*');
    if (isValidHttpOrigin) {
      res.setHeader('Vary', 'Origin');
    }
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, X-API-Key, Content-Type, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, MCP-Protocol-Version');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

function verifyOptionalAuth(req: Request, res: Response, next: NextFunction): void {
  const configuredToken = process.env.MCP_AUTH_TOKEN?.trim();
  if (!configuredToken) {
    next();
    return;
  }
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const supplied = bearer || apiKeyHeader;
  const a = Buffer.from(supplied);
  const b = Buffer.from(configuredToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({
      error: 'Unauthorized: valid Authorization Bearer or X-API-Key token required.',
    });
    return;
  }
  next();
}

interface ActiveMcpSession {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
}

interface ActiveSseSession {
  transport: SSEServerTransport;
  server: McpServer;
}

const mcpSessions = new Map<string, ActiveMcpSession>();
const sseTransports = new Map<string, ActiveSseSession>();

function refreshSessionCount(): void {
  studioStore.activeMcpSessionCount = mcpSessions.size + sseTransports.size;
}

function sendConnectorResult(res: Response, result: ReturnType<typeof executeConnectorTool>): void {
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(result.status).json(result.data);
}

app.use(
  [
    '/mcp',
    '/sse',
    '/messages',
    '/openapi.json',
    '/.well-known',
    '/api/connector',
    '/api/mcp/info',
  ],
  connectorCors
);

// Streamable HTTP MCP Endpoint (POST /mcp)
app.post('/mcp', verifyOptionalAuth, async (req: Request, res: Response) => {
  const sessionIdHeader = req.headers['mcp-session-id'];
  const sessionId = typeof sessionIdHeader === 'string' ? sessionIdHeader : undefined;

  try {
    if (sessionId && mcpSessions.has(sessionId)) {
      const existing = mcpSessions.get(sessionId)!;
      await existing.transport.handleRequest(req, res, req.body);
      return;
    }

    if (!sessionId && isInitializeRequest(req.body)) {
      const server = createStudioMcpServer(studioStore);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          mcpSessions.set(sid, { transport, server });
          refreshSessionCount();
        },
      });
      transport.onclose = () => {
        if (transport.sessionId) {
          mcpSessions.delete(transport.sessionId);
          refreshSessionCount();
        }
      };
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    // Stateless fallback for single-shot HTTP JSON-RPC agents without session handshake
    if (!sessionId && req.body && typeof req.body === 'object' && 'jsonrpc' in req.body) {
      const statelessServer = createStudioMcpServer(studioStore);
      const statelessTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      res.on('close', () => {
        void statelessTransport.close();
        void statelessServer.close();
      });
      await statelessServer.connect(statelessTransport);
      await statelessTransport.handleRequest(req, res, req.body);
      return;
    }

    res.status(400).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Bad Request: Invalid or missing Mcp-Session-Id' },
      id: null,
    });
  } catch (err) {
    console.error('MCP POST /mcp error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null,
      });
    }
  }
});

// Streamable HTTP MCP SSE Notification Stream (GET /mcp)
app.get('/mcp', verifyOptionalAuth, async (req: Request, res: Response) => {
  const sessionId = typeof req.headers['mcp-session-id'] === 'string' ? req.headers['mcp-session-id'] : '';
  const session = sessionId ? mcpSessions.get(sessionId) : undefined;
  if (!session) {
    res.status(400).json({ error: 'Invalid or missing Mcp-Session-Id header for GET /mcp stream.' });
    return;
  }
  await session.transport.handleRequest(req, res);
});

// Close MCP session (DELETE /mcp)
app.delete('/mcp', verifyOptionalAuth, async (req: Request, res: Response) => {
  const sessionId = typeof req.headers['mcp-session-id'] === 'string' ? req.headers['mcp-session-id'] : '';
  const session = sessionId ? mcpSessions.get(sessionId) : undefined;
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  await session.transport.handleRequest(req, res);
});

// Legacy SSE MCP Transport (GET /sse + POST /messages) for Claude Desktop, n8n, LangChain, older connectors
app.get('/sse', verifyOptionalAuth, async (req: Request, res: Response) => {
  try {
    const transport = new SSEServerTransport('/messages', res);
    const server = createStudioMcpServer(studioStore);
    sseTransports.set(transport.sessionId, { transport, server });
    refreshSessionCount();

    res.on('close', () => {
      sseTransports.delete(transport.sessionId);
      refreshSessionCount();
      void server.close();
    });

    await server.connect(transport);
  } catch (err) {
    console.error('MCP GET /sse error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to establish SSE MCP stream.' });
    }
  }
});

app.post('/messages', verifyOptionalAuth, async (req: Request, res: Response) => {
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
  const session = sessionId ? sseTransports.get(sessionId) : undefined;
  if (!session) {
    res.status(404).json({ error: 'SSE MCP session not found or expired.' });
    return;
  }
  try {
    await session.transport.handlePostMessage(req, res, req.body);
  } catch (err) {
    console.error('MCP POST /messages error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to process SSE MCP message.' });
    }
  }
});

// OpenAPI 3.1 Schema & Universal AI Discovery Manifests
app.get('/openapi.json', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  const authRequired = Boolean(process.env.MCP_AUTH_TOKEN?.trim());
  res.json(buildConnectorOpenApiSpec(origin, authRequired));
});

app.get('/.well-known/ai-plugin.json', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  const authRequired = Boolean(process.env.MCP_AUTH_TOKEN?.trim());
  res.json({
    schema_version: 'v1',
    name_for_human: 'Blender Web Studio',
    name_for_model: 'blender_web_studio',
    description_for_human: 'Create, paint, sculpt, animate, and render 3D scenes live from any AI.',
    description_for_model:
      'Control a live 3D studio scene: inspect objects, add 3D primitives or lights, transform positions/rotations/scales, paint PBR materials, apply looping animation presets, scrub the timeline, and trigger photo/video captures.',
    auth: authRequired
      ? { type: 'user_http', authorization_type: 'bearer' }
      : { type: 'none' },
    api: {
      type: 'openapi',
      url: `${origin}/openapi.json`,
      is_user_authenticated: authRequired,
    },
  });
});

app.get('/.well-known/mcp.json', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  const authRequired = Boolean(process.env.MCP_AUTH_TOKEN?.trim());
  res.json({
    name: 'blender-web-studio',
    version: '1.1.0',
    description: 'Universal 3D Modeling & Animation Connector for AI Agents',
    authRequired,
    transports: {
      streamableHttp: `${origin}/mcp`,
      sse: `${origin}/sse`,
      openApiSpec: `${origin}/openapi.json`,
      restTool: `${origin}/api/connector/tool`,
    },
    tools: MCP_TOOL_CATALOG,
  });
});

app.get('/.well-known/oauth-protected-resource', (req: Request, res: Response) => {
  const origin = resolveRequestOrigin(req);
  const authRequired = Boolean(process.env.MCP_AUTH_TOKEN?.trim());
  res.json({
    resource: origin,
    bearer_methods_supported: ['header'],
    scopes_supported: authRequired ? ['studio:write'] : [],
  });
});

// Universal REST Connector Endpoints (ChatGPT Custom Actions, Gemini Extensions, n8n, HTTP agents)
app.get('/api/connector/scene', verifyOptionalAuth, (_req: Request, res: Response) => {
  res.json(getSceneSummary(studioStore));
});

app.get('/api/connector/primitives', verifyOptionalAuth, (_req: Request, res: Response) => {
  res.json(getCatalogSummary());
});

app.post('/api/connector/objects', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(res, executeConnectorTool(studioStore, 'add_object', req.body));
});

app.patch('/api/connector/objects/:objectId', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'transform_object', {
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
      objectId: req.params.objectId,
    })
  );
});

app.delete('/api/connector/objects/:objectId', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'delete_object', { objectId: req.params.objectId })
  );
});

app.post('/api/connector/objects/:objectId/keyframes', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'set_keyframes', {
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
      objectId: req.params.objectId,
    })
  );
});

app.post('/api/connector/objects/:objectId/animate', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'apply_animation_preset', {
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
      objectId: req.params.objectId,
    })
  );
});

app.delete('/api/connector/objects/:objectId/keyframes', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'clear_keyframes', { objectId: req.params.objectId })
  );
});

app.post('/api/connector/objects/:objectId/material', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(
    res,
    executeConnectorTool(studioStore, 'update_material', {
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
      objectId: req.params.objectId,
    })
  );
});

app.post('/api/connector/timeline', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(res, executeConnectorTool(studioStore, 'control_timeline', req.body));
});

app.post('/api/connector/viewport', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(res, executeConnectorTool(studioStore, 'set_camera_and_shading', req.body));
});

app.post('/api/connector/capture', verifyOptionalAuth, (req: Request, res: Response) => {
  sendConnectorResult(res, executeConnectorTool(studioStore, 'trigger_capture', req.body));
});

const connectorToolDispatchSchema = z.object({
  tool: z.string().min(1).max(64),
  arguments: z.record(z.string(), z.any()).optional(),
});

app.post('/api/connector/tool', verifyOptionalAuth, (req: Request, res: Response) => {
  const parsed = connectorToolDispatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Body must include { tool: string, arguments?: object }' });
    return;
  }
  const normalizedTool = parsed.data.tool === 'set_material' ? 'update_material' : parsed.data.tool;
  sendConnectorResult(res, executeConnectorTool(studioStore, normalizedTool, parsed.data.arguments ?? {}));
});

// Studio <-> Browser Viewport Live Sync & Info API
app.get('/api/mcp/info', (_req: Request, res: Response) => {
  res.json({
    connected: studioStore.sseClients.size > 0 || mcpSessions.size + sseTransports.size > 0,
    activeSessions: mcpSessions.size + sseTransports.size,
    connectedViewports: studioStore.sseClients.size,
    revision: studioStore.state.revision,
    authRequired: Boolean(process.env.MCP_AUTH_TOKEN?.trim()),
    endpointPath: '/mcp',
    ssePath: '/sse',
    openApiPath: '/openapi.json',
    restToolPath: '/api/connector/tool',
    tools: MCP_TOOL_CATALOG,
    recentActivity: studioStore.recentActivity,
  });
});

app.get('/api/studio/state', verifyOptionalAuth, (_req: Request, res: Response) => {
  res.json(studioStore.state);
});

const syncPayloadSchema = z.object({
  clientId: z.string().min(1).max(64),
  objects: z.array(z.any()).max(80).optional(),
  selectedId: z.string().nullable().optional(),
  timeline: z.record(z.string(), z.any()).optional(),
  world: z.record(z.string(), z.any()).optional(),
  shadingMode: z.enum(['wireframe', 'solid', 'matcap', 'material', 'rendered']).optional(),
});

app.post('/api/studio/sync', verifyOptionalAuth, (req: Request, res: Response) => {
  const parsed = syncPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid sync payload' });
    return;
  }
  const updated = studioStore.applyClientSync(
    parsed.data as Record<string, unknown>,
    parsed.data.clientId
  );
  res.json({ revision: updated.revision });
});

app.get('/api/studio/events', verifyOptionalAuth, (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  studioStore.addSseClient(res);
  res.write(
    `event: state_sync\ndata: ${JSON.stringify({ sourceClientId: 'server-init', state: studioStore.state })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    studioStore.removeSseClient(res);
  });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Blender Web Studio + MCP Server listening on http://0.0.0.0:${PORT}`);
    console.log(`MCP Streamable HTTP endpoint: http://0.0.0.0:${PORT}/mcp`);
  });
}

void startServer();
