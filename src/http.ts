import http from 'node:http';
import os from 'node:os';
import WebSocket, { WebSocketServer } from 'ws';
import { RuntimeEngine } from './runtime.js';
import type { RuntimeCapabilities, RuntimeDevice, StartRunRequest } from './types.js';

const VERSION = '0.1.0';

export interface ServerOptions {
  host?: string;
  port?: number;
  engine?: RuntimeEngine;
}

export interface RuntimeServer {
  server: http.Server;
  engine: RuntimeEngine;
  url: string;
  close: () => Promise<void>;
}

export async function createRuntimeServer(options: ServerOptions = {}): Promise<RuntimeServer> {
  const host = options.host ?? '127.0.0.1';
  const port = options.port ?? 8765;
  const engine = options.engine ?? new RuntimeEngine();

  const server = http.createServer(async (request, response) => {
    try {
      await routeRequest(engine, request, response);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      writeJson(response, 500, { error: message });
    }
  });

  const webSocketServer = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const runId = resolveRunIdFromWebSocketRequest(request);
    if (!runId || !engine.getRun(runId)) {
      socket.destroy();
      return;
    }

    webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
      attachRunEventStream(engine, webSocket, runId);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(port, host, resolve);
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const url = `http://${host}:${actualPort}`;

  return {
    server,
    engine,
    url,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        webSocketServer.close((wsError) => {
          if (wsError) {
            reject(wsError);
            return;
          }
          server.close((httpError) => {
            if (httpError) {
              reject(httpError);
              return;
            }
            resolve();
          });
        });
      });
    }
  };
}

function resolveRunIdFromWebSocketRequest(request: http.IncomingMessage): string | null {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
  const dynamicPathMatch = url.pathname.match(/^\/runs\/([^/]+)\/events$/);
  if (dynamicPathMatch) {
    return dynamicPathMatch[1];
  }

  if (url.pathname === '/runs/events') {
    return url.searchParams.get('runId');
  }

  return null;
}

function attachRunEventStream(engine: RuntimeEngine, socket: WebSocket, runId: string): void {
  for (const event of engine.listEvents(runId)) {
    socket.send(JSON.stringify(event));
  }

  const listener = (envelope: { runId: string; event: unknown }) => {
    if (envelope.runId === runId && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(envelope.event));
    }
  };

  engine.on('event', listener);
  socket.on('close', () => engine.off('event', listener));
}

async function routeRequest(
  engine: RuntimeEngine,
  request: http.IncomingMessage,
  response: http.ServerResponse
): Promise<void> {
  const method = request.method ?? 'GET';
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if (method === 'GET' && url.pathname === '/health') {
    writeJson(response, 200, { ok: true, name: 'Azent-Mate', version: VERSION });
    return;
  }

  if (method === 'GET' && url.pathname === '/capabilities') {
    writeJson(response, 200, buildCapabilities());
    return;
  }

  if (method === 'POST' && url.pathname === '/flows/runs') {
    const body = await readJson<StartRunRequest>(request);
    const run = engine.startRun(body.flow);
    writeJson(response, 202, { runId: run.runId, status: run.status });
    return;
  }

  const runStatusMatch = url.pathname.match(/^\/runs\/([^/]+)$/);
  if (method === 'GET' && runStatusMatch) {
    const run = engine.getRun(runStatusMatch[1]);
    if (!run) {
      writeJson(response, 404, { error: 'Run not found.' });
      return;
    }
    writeJson(response, 200, run);
    return;
  }

  const cancelMatch = url.pathname.match(/^\/runs\/([^/]+)\/cancel$/);
  if (method === 'POST' && cancelMatch) {
    const run = engine.cancelRun(cancelMatch[1]);
    writeJson(response, 200, { runId: run.runId, status: run.status });
    return;
  }

  writeJson(response, 404, { error: 'Not found.' });
}

function buildCapabilities(): { device: RuntimeDevice; capabilities: RuntimeCapabilities } {
  return {
    device: {
      deviceId: `local-${os.hostname()}`,
      name: os.hostname() || 'Azent Mate',
      os: process.platform,
      runtimeVersion: VERSION,
      status: 'online',
      connectionMode: 'lan',
      lastSeenAt: new Date().toISOString()
    },
    capabilities: {
      llm: false,
      localFiles: false,
      shell: 'disabled',
      mcp: false,
      ollama: false,
      gpu: false,
      maxConcurrentRuns: 1
    }
  };
}

async function readJson<T>(request: http.IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    throw new Error('Expected JSON request body.');
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
}

function writeJson(response: http.ServerResponse, statusCode: number, payload: unknown): void {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(payload));
}
