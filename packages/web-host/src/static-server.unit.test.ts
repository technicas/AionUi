import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import http from 'node:http';
import net, { type AddressInfo, type Socket } from 'node:net';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import {
  AUTH_PROBE_TIMEOUT_MS,
  checkBackendAuthCapability,
  startStaticServer,
  type StaticServerHandle,
} from './static-server.js';

// candidates let this run even if another local service owns one of the ports.
async function availableBlockedPort(): Promise<number> {
  for (const port of [10080, 6697, 6669, 6000]) {
    const server = net.createServer();
    const bound = await new Promise<boolean>((resolve) => {
      server.once('error', () => resolve(false));
      server.listen(port, '127.0.0.1', () => resolve(true));
    });
    if (bound) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      return port;
    }
  }
  throw new Error('No Fetch-blocked test port could be bound');
}

function forceOuterPort(blockedPort: number, everyAttempt = false): net.Server[] {
  const originalListen = net.Server.prototype.listen;
  const listeners: net.Server[] = [];
  let forced = false;
  vi.spyOn(net.Server.prototype, 'listen').mockImplementation(function (this: net.Server, ...args: unknown[]) {
    if (!listeners.includes(this)) listeners.push(this);
    // Keep the internal HTTP listener real and ephemeral. Only control the
    // OS-selected port of the browser-facing TCP listener.
    if (!(this instanceof http.Server) && args[0] === 0 && (!forced || everyAttempt)) {
      args[0] = blockedPort;
      forced = true;
    }
    return Reflect.apply(originalListen, this, args) as net.Server;
  });
  return listeners;
}

async function mkRendererFixture(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ws-static-'));
  await fs.writeFile(path.join(dir, 'index.html'), '<!doctype html><title>root</title>');
  await fs.mkdir(path.join(dir, 'assets'));
  await fs.writeFile(path.join(dir, 'assets', 'main.js'), 'console.log("hi")');
  return dir;
}

async function startMockBackend(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void
): Promise<{ port: number; close: () => Promise<void> }> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  return {
    port,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

/** Send raw bytes to the public listener and collect the response until close/timeout. */
function rawRequest(port: number, chunks: Array<{ data: string; delayMs?: number }>): Promise<string> {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: '127.0.0.1', port });
    let buf = '';
    let settled = false;
    const finish = (err?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sock.destroy();
      if (err) reject(err);
      else resolve(buf);
    };
    const timer = setTimeout(() => finish(), 3000);
    timer.unref();
    sock.on('connect', () => {
      let index = 0;
      const writeNext = (): void => {
        if (index >= chunks.length) return;
        const chunk = chunks[index];
        index += 1;
        sock.write(chunk.data);
        if (index < chunks.length) {
          setTimeout(writeNext, chunk.delayMs ?? 0);
        }
      };
      writeNext();
    });
    sock.on('data', (chunk) => {
      buf += chunk.toString('latin1');
    });
    sock.on('error', (err) => finish(sock.destroyed ? undefined : err));
    sock.on('close', () => finish());
  });
}

async function startRawBackend(
  onSocket: (socket: Socket) => void
): Promise<{ port: number; received: () => string; connections: () => number; close: () => Promise<void> }> {
  let connections = 0;
  const chunks: string[] = [];
  const sockets = new Set<Socket>();
  const server = net.createServer((socket) => {
    connections += 1;
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('data', (chunk) => chunks.push(chunk.toString('latin1')));
    onSocket(socket);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = (server.address() as AddressInfo).port;
  return {
    port,
    received: () => chunks.join(''),
    connections: () => connections,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

describe('static-server', () => {
  let handle: StaticServerHandle | null = null;
  let stopBackend: (() => Promise<void>) | null = null;
  let staticDir = '';

  beforeEach(async () => {
    staticDir = await mkRendererFixture();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (handle) {
      await handle.stop();
      handle = null;
    }
    if (stopBackend) {
      await stopBackend();
      stopBackend = null;
    }
    await fs.rm(staticDir, { recursive: true, force: true });
  });

  it('retries a Fetch-blocked ephemeral listener before advertising the WebUI URL', async () => {
    const blockedPort = await availableBlockedPort();
    forceOuterPort(blockedPort);
    handle = await startStaticServer({ staticDir, backendPort: 1, port: 0 });

    const response = await fetch(`${handle.localUrl}/`);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<title>root</title>');
    expect(handle.port).not.toBe(blockedPort);
  });

  it('bounds blocked ephemeral-port retries and closes every startup listener on failure', async () => {
    const blockedPort = await availableBlockedPort();
    const listeners = forceOuterPort(blockedPort, true);
    await expect(
      startStaticServer({ staticDir, backendPort: 1, port: 0 }).then((started) => {
        handle = started;
        return started;
      })
    ).rejects.toThrow('Failed to get a fetch-compatible WebUI port');
    expect(listeners.every((server) => !server.listening)).toBe(true);
  });

  it('rejects an explicitly configured Fetch-blocked WebUI port', async () => {
    await expect(
      startStaticServer({ staticDir, backendPort: 1, port: 10080 }).then((started) => {
        handle = started;
        return started;
      })
    ).rejects.toThrow('WebUI port 10080 is blocked by Fetch');
  });

  it('accepts an explicitly configured non-blocked WebUI port', async () => {
    const placeholder = net.createServer();
    await new Promise<void>((resolve) => placeholder.listen(0, '127.0.0.1', () => resolve()));
    const freePort = (placeholder.address() as AddressInfo).port;
    await new Promise<void>((resolve) => placeholder.close(() => resolve()));

    handle = await startStaticServer({ staticDir, backendPort: 1, port: freePort });
    expect(handle.port).toBe(freePort);
    const response = await fetch(`${handle.localUrl}/`);
    expect(response.status).toBe(200);
  });

  it('keeps the backend connection reusable after a normal response', async () => {
    let backendConnections = 0;
    const sockets = new Set<Socket>();
    const backend = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain', connection: 'keep-alive' });
      res.end('ok');
    });
    backend.on('connection', (socket) => {
      backendConnections += 1;
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
    });
    await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', () => resolve()));
    const backendPort = (backend.address() as AddressInfo).port;
    stopBackend = async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => backend.close(() => resolve()));
    };
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const first = await fetch(`${handle.localUrl}/api/first`);
    expect(await first.text()).toBe('ok');
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = await fetch(`${handle.localUrl}/api/second`);
    expect(await second.text()).toBe('ok');

    expect(backendConnections).toBe(1);
  });

  it('does not truncate a large in-flight response when stop starts draining', async () => {
    const chunk = Buffer.alloc(64 * 1024, 0x61);
    const chunkCount = 8;
    const backend = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      let sent = 0;
      const timer = setInterval(() => {
        if (sent >= chunkCount) {
          clearInterval(timer);
          res.end();
          return;
        }
        sent += 1;
        res.write(chunk);
      }, 10);
      res.on('close', () => clearInterval(timer));
    });
    await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', () => resolve()));
    const backendPort = (backend.address() as AddressInfo).port;
    stopBackend = () => new Promise<void>((resolve) => backend.close(() => resolve()));
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    let received = 0;
    let stopping: Promise<void> | undefined;
    await new Promise<void>((resolve, reject) => {
      const request = http.request(
        { host: '127.0.0.1', port: handle.port, path: '/api/large', method: 'GET' },
        (res) => {
          res.on('data', (data: Buffer) => {
            received += data.length;
            if (!stopping) stopping = handle.stop();
          });
          res.on('end', () => resolve());
          res.on('error', reject);
        }
      );
      request.on('error', reject);
      request.end();
    });

    expect(received).toBe(chunk.length * chunkCount);
    await stopping;
  });

  it('destroys the upstream proxy request when the client disconnects', async () => {
    const sockets = new Set<Socket>();
    let resolveClosed: (() => void) | undefined;
    const backendClosed = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });
    const backend = http.createServer((req, _res) => {
      req.on('close', () => resolveClosed?.());
      req.socket.on('close', () => resolveClosed?.());
      // never respond; the client will abort mid-request
    });
    backend.on('connection', (socket) => {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
    });
    await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', () => resolve()));
    const backendPort = (backend.address() as AddressInfo).port;
    stopBackend = async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => backend.close(() => resolve()));
    };
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const client = http.request({ host: '127.0.0.1', port: handle.port, path: '/api/stream', method: 'GET' });
    client.on('error', () => {});
    client.end();
    await new Promise((resolve) => setTimeout(resolve, 100));
    client.destroy();

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const outcome = await Promise.race([
        backendClosed.then(() => 'closed'),
        new Promise<string>((resolve) => {
          timer = setTimeout(() => resolve('timeout'), 1000);
        }),
      ]);
      expect(outcome).toBe('closed');
    } finally {
      clearTimeout(timer);
    }
  });

  it.each(['idle', 'websocket'])('bounds shutdown with an open %s connection', async (kind) => {
    const backendSockets = new Set<Socket>();
    const backend = net.createServer((socket) => {
      backendSockets.add(socket);
      socket.on('close', () => backendSockets.delete(socket));
      socket.once('data', () =>
        socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n')
      );
    });
    backend.listen(0, '127.0.0.1');
    await once(backend, 'listening');
    const backendPort = (backend.address() as AddressInfo).port;
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });
    const client = net.connect(handle.port, '127.0.0.1');
    await once(client, 'connect');
    if (kind === 'websocket') {
      const response = once(client, 'data');
      client.write('GET /ws HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
      await response;
    }
    const stopping = handle.stop();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const outcome = await Promise.race([
        stopping.then(() => 'stopped'),
        new Promise<string>((resolve) => {
          timer = setTimeout(() => resolve('timeout'), 2500);
        }),
      ]);
      expect(outcome).toBe('stopped');
      const concurrentStop = handle.stop();
      expect(concurrentStop).toBe(stopping);
      await expect(concurrentStop).resolves.toBeUndefined();
      await expect(handle.stop()).resolves.toBeUndefined();
    } finally {
      clearTimeout(timer);
      client.destroy();
      for (const socket of backendSockets) socket.destroy();
      await stopping;
      await new Promise<void>((resolve) => backend.close(() => resolve()));
      handle = null;
    }
  });

  it('serves static index.html at /', async () => {
    const backend = await startMockBackend((_req, res) => res.end('nope'));
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });
    const r = await fetch(`${handle.localUrl}/`);
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).toContain('<title>root</title>');
  });

  it('SPA fallback: /chat/123 returns index.html', async () => {
    const backend = await startMockBackend((_req, res) => res.end('nope'));
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });
    const r = await fetch(`${handle.localUrl}/chat/123`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('<title>root</title>');
  });

  it('static asset /assets/main.js served', async () => {
    const backend = await startMockBackend((_req, res) => res.end('nope'));
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });
    const r = await fetch(`${handle.localUrl}/assets/main.js`);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('hi');
  });

  it('/api/* reverse-proxies to backend', async () => {
    const backend = await startMockBackend((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ path: req.url, method: req.method }));
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });
    const r = await fetch(`${handle.localUrl}/api/anything`);
    expect(r.status).toBe(200);
    const json = (await r.json()) as { path: string };
    expect(json.path).toBe('/api/anything');
  });

  it('/internal/* is rejected locally and never reaches the backend', async () => {
    let backendHits = 0;
    const backend = await startMockBackend((req, res) => {
      backendHits += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ path: req.url, method: req.method }));
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const shutdown = await fetch(`${handle.localUrl}/internal/shutdown`, { method: 'POST' });
    expect(shutdown.status).toBe(404);
    expect(await shutdown.json()).toEqual({ error: 'NOT_FOUND' });

    const other = await fetch(`${handle.localUrl}/internal/anything`);
    expect(other.status).toBe(404);
    expect(backendHits).toBe(0);

    // Normal /api/* proxying is unaffected.
    const proxied = await fetch(`${handle.localUrl}/api/anything`);
    expect(proxied.status).toBe(200);
    expect(backendHits).toBe(1);
  });

  it('strips local-trust and forwarding headers, overwrites x-forwarded-for, and keeps Host/auth/cookie/origin', async () => {
    let seenHeaders: http.IncomingHttpHeaders = {};
    const backend = await startMockBackend((req, res) => {
      seenHeaders = req.headers;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const response = await new Promise<number>((resolve, reject) => {
      const request = http.request(
        {
          host: '127.0.0.1',
          port: handle!.port,
          path: '/api/headers',
          method: 'GET',
          headers: {
            host: 'lan.example:25808',
            'x-aioncore-bootstrap-secret': 'leaked-bootstrap',
            'x-aionui-runtime-token': 'leaked-runtime',
            'x-aionui-user-id': 'spoofed-user',
            'x-aionui-conversation-id': 'spoofed-conversation',
            'x-forwarded-for': '203.0.113.9',
            'x-real-ip': '203.0.113.9',
            forwarded: 'for=203.0.113.9',
            'x-forwarded-host': 'evil.example',
            'x-forwarded-proto': 'https',
            authorization: 'Bearer user-token',
            cookie: 'aionui-session=abc',
            origin: 'http://lan.example:25808',
          },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode ?? 0));
        }
      );
      request.on('error', reject);
      request.end();
    });

    expect(response).toBe(200);
    for (const name of [
      'x-aioncore-bootstrap-secret',
      'x-aionui-runtime-token',
      'x-aionui-user-id',
      'x-aionui-conversation-id',
      'x-real-ip',
      'forwarded',
      'x-forwarded-host',
      'x-forwarded-proto',
    ]) {
      expect(seenHeaders[name], name).toBeUndefined();
    }
    expect(seenHeaders['x-forwarded-for']).toBe('127.0.0.1');
    expect(seenHeaders.host).toBe('lan.example:25808');
    expect(seenHeaders.authorization).toBe('Bearer user-token');
    expect(seenHeaders.cookie).toBe('aionui-session=abc');
    expect(seenHeaders.origin).toBe('http://lan.example:25808');
  });

  it.each(['/ws', '/api/stt/stream'])(
    'rejects a non-upgrade GET %s without splicing and drops a pipelined keep-alive follow-up',
    async (path) => {
      const backend = await startRawBackend(() => {});
      stopBackend = backend.close;
      handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

      const raw = await rawRequest(handle.port, [
        {
          data:
            `GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n` +
            'GET /api/settings/client HTTP/1.1\r\nHost: 127.0.0.1\r\n' +
            'x-forwarded-for: 203.0.113.9\r\nx-aioncore-bootstrap-secret: forged\r\n\r\n',
        },
      ]);

      expect(raw).toMatch(/^HTTP\/1\.1 400/i);
      expect(raw).toMatch(/Connection: close/i);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(backend.connections()).toBe(0);
      expect(backend.received()).not.toContain('x-forwarded-for');
      expect(backend.received()).not.toContain('forged');
    }
  );

  it.each([
    [
      'mixed CRLF terminator',
      'GET /ws HTTP/1.1\nHost: 127.0.0.1\nx-forwarded-for: 203.0.113.9\nx-aioncore-bootstrap-secret: forged\r\n\r\n',
    ],
    [
      'pure LF terminator',
      'GET /ws HTTP/1.1\nHost: 127.0.0.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Version: 13\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nx-forwarded-for: 203.0.113.9\n\n',
    ],
    [
      'bare LF on /api/stt/stream',
      'GET /api/stt/stream HTTP/1.1\nHost: 127.0.0.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Version: 13\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nx-aioncore-bootstrap-secret: forged\r\n\r\n',
    ],
  ])('rejects a header block with %s with 400 and never splices', async (_name, request) => {
    const backend = await startRawBackend(() => {});
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const raw = await rawRequest(handle.port, [{ data: request }]);

    expect(raw).toMatch(/^HTTP\/1\.1 400/i);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(backend.connections()).toBe(0);
  });

  it.each([
    [
      'missing Upgrade header',
      'Connection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13',
    ],
    [
      'Connection without upgrade token',
      'Upgrade: websocket\r\nConnection: keep-alive\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13',
    ],
    ['missing Sec-WebSocket-Key', 'Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13'],
    [
      'unsupported Sec-WebSocket-Version',
      'Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 8',
    ],
  ])('rejects a /ws request with %s with 400 and never splices', async (_name, headers) => {
    const backend = await startRawBackend(() => {});
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const raw = await rawRequest(handle.port, [{ data: `GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\n${headers}\r\n\r\n` }]);

    expect(raw).toMatch(/^HTTP\/1\.1 400/i);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(backend.connections()).toBe(0);
  });

  it('accepts case-insensitive Upgrade and comma-separated Connection tokens across split chunks', async () => {
    const { createHash } = await import('node:crypto');
    const backend = http.createServer();
    backend.on('upgrade', (req, socket) => {
      const wsKey = (req.headers['sec-websocket-key'] as string) || '';
      const accept = createHash('sha1')
        .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\n');
      socket.write('Upgrade: websocket\r\n');
      socket.write('Connection: Upgrade\r\n');
      socket.write(`Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      socket.write(Buffer.from([0x81, 0x00]));
      socket.end();
    });
    await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', () => resolve()));
    const backendPort = (backend.address() as AddressInfo).port;
    stopBackend = () => new Promise<void>((resolve) => backend.close(() => resolve()));
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const request =
      `GET /ws HTTP/1.1\r\nHost: 127.0.0.1:${handle.port}\r\n` +
      'Upgrade: WebSocket\r\nConnection: keep-alive, Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
    const split = Math.floor(request.length / 2);
    const raw = await rawRequest(handle.port, [
      { data: request.slice(0, split) },
      { data: request.slice(split), delayMs: 20 },
    ]);

    expect(raw).toMatch(/^HTTP\/1\.1 101/i);
  });

  it('splits the final CRLFCRLF terminator across TCP chunks and still proxies the handshake', async () => {
    const backend = await startRawBackend((socket) => {
      socket.end('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const request =
      `GET /ws HTTP/1.1\r\nHost: 127.0.0.1:${handle.port}\r\n` +
      'Upgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
    const raw = await rawRequest(handle.port, [
      { data: request.slice(0, request.length - 1) },
      { data: request.slice(-1), delayMs: 20 },
    ]);

    expect(raw).toMatch(/^HTTP\/1\.1 101/i);
  });

  it('forwards a chunked non-101 rejection response and closes without a tunnel', async () => {
    const backend = await startRawBackend((socket) => {
      socket.end(
        'HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\nConnection: keep-alive\r\n\r\n2\r\n{}\r\n0\r\n\r\n'
      );
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const validHandshake =
      'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
    const pipelined =
      'GET /api/settings/client HTTP/1.1\r\nHost: 127.0.0.1\r\n' +
      'x-forwarded-for: 203.0.113.9\r\nx-aioncore-bootstrap-secret: forged\r\n\r\n';
    const raw = await rawRequest(handle.port, [{ data: validHandshake + pipelined }]);

    expect(raw).toMatch(/^HTTP\/1\.1 400/i);
    expect(raw).toContain('2\r\n{}\r\n0\r\n\r\n');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(backend.received()).toContain('GET /ws HTTP/1.1');
    expect(backend.received()).not.toContain('/api/settings/client');
    expect(backend.received()).not.toContain('forged');
  });

  it('does not forward pipelined bytes when the backend rejects a valid WS upgrade with keep-alive HTTP', async () => {
    const backend = await startRawBackend((socket) => {
      socket.write(
        'HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: keep-alive\r\n\r\n{}'
      );
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const validHandshake =
      'GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
    const pipelined =
      'GET /api/settings/client HTTP/1.1\r\nHost: 127.0.0.1\r\n' +
      'x-forwarded-for: 203.0.113.9\r\nx-aioncore-bootstrap-secret: forged\r\n\r\n';
    const raw = await rawRequest(handle.port, [{ data: validHandshake + pipelined }]);

    expect(raw).toMatch(/^HTTP\/1\.1 400/i);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(backend.received()).toContain('GET /ws HTTP/1.1');
    expect(backend.received()).not.toContain('/api/settings/client');
    expect(backend.received()).not.toContain('x-forwarded-for');
    expect(backend.received()).not.toContain('forged');
  });

  it.each(['/ws', '/api/stt/stream'])(
    'rejects a %s upgrade carrying a forbidden header with 403 and never splices to the backend',
    async (path) => {
      let backendConnections = 0;
      const backend = net.createServer((socket) => {
        backendConnections += 1;
        socket.destroy();
      });
      backend.listen(0, '127.0.0.1');
      await once(backend, 'listening');
      const backendPort = (backend.address() as AddressInfo).port;
      stopBackend = () => new Promise<void>((resolve) => backend.close(() => resolve()));
      handle = await startStaticServer({ staticDir, backendPort, port: 0 });

      const { port: publicPort } = handle;
      const response = await new Promise<string>((resolve, reject) => {
        const sock = net.connect({ host: '127.0.0.1', port: publicPort }, () => {
          sock.write(
            `GET ${path} HTTP/1.1\r\n` +
              `Host: 127.0.0.1:${publicPort}\r\n` +
              'Upgrade: websocket\r\n' +
              'Connection: Upgrade\r\n' +
              'Sec-WebSocket-Version: 13\r\n' +
              'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
              'x-aioncore-bootstrap-secret: leaked\r\n' +
              '\r\n'
          );
        });
        let buf = '';
        sock.on('data', (chunk) => {
          buf += chunk.toString('latin1');
          if (buf.includes('\r\n\r\n')) {
            sock.destroy();
            resolve(buf);
          }
        });
        sock.on('error', reject);
        setTimeout(() => {
          sock.destroy();
          reject(new Error('timeout waiting for 403'));
        }, 3000).unref();
      });

      expect(response).toMatch(/^HTTP\/1\.1 403/i);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(backendConnections).toBe(0);
    }
  );

  it('bounds a WebSocket header block to 4096 bytes without splicing', async () => {
    let backendConnections = 0;
    const backend = net.createServer((socket) => {
      backendConnections += 1;
      socket.destroy();
    });
    backend.listen(0, '127.0.0.1');
    await once(backend, 'listening');
    const backendPort = (backend.address() as AddressInfo).port;
    stopBackend = () => new Promise<void>((resolve) => backend.close(() => resolve()));
    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const { port: publicPort } = handle;
    const response = await new Promise<string>((resolve, reject) => {
      const sock = net.connect({ host: '127.0.0.1', port: publicPort }, () => {
        sock.write(`GET /ws HTTP/1.1\r\nHost: 127.0.0.1:${publicPort}\r\nX-Big: ${'a'.repeat(5000)}`);
      });
      let buf = '';
      sock.on('data', (chunk) => {
        buf += chunk.toString('latin1');
      });
      sock.on('close', () => resolve(buf));
      sock.on('error', reject);
      setTimeout(() => {
        sock.destroy();
        resolve(buf);
      }, 3000).unref();
    });

    expect(response).toMatch(/^HTTP\/1\.1 431/i);
    expect(backendConnections).toBe(0);
  });

  it('/login reverse-proxies to backend (no local handler)', async () => {
    const backend = await startMockBackend((req, res) => {
      if (req.url === '/login' && req.method === 'POST') {
        res.writeHead(200, {
          'content-type': 'application/json',
          'set-cookie': 'aionui-session=backend-token; Path=/; HttpOnly',
        });
        res.end(JSON.stringify({ success: true, proxied: true }));
        return;
      }
      res.writeHead(404).end();
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const r = await fetch(`${handle.localUrl}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'anything' }),
    });
    expect(r.status).toBe(200);
    expect(r.headers.get('set-cookie')).toMatch(/aionui-session=backend-token/);
    const json = (await r.json()) as { proxied: boolean };
    expect(json.proxied).toBe(true);
  });

  it('/api/auth/user reverse-proxies to backend (no local handler)', async () => {
    const backend = await startMockBackend((req, res) => {
      if (req.url === '/api/auth/user' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ success: true, user: { username: 'from-backend', id: 'from-backend' } }));
        return;
      }
      res.writeHead(404).end();
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const r = await fetch(`${handle.localUrl}/api/auth/user`);
    expect(r.status).toBe(200);
    const json = (await r.json()) as { user: { username: string } };
    expect(json.user.username).toBe('from-backend');
  });

  it('/logout reverse-proxies to backend (no local handler)', async () => {
    const backend = await startMockBackend((req, res) => {
      if (req.url === '/logout' && req.method === 'POST') {
        res.writeHead(200, {
          'content-type': 'application/json',
          'set-cookie': 'aionui-session=; Path=/; Max-Age=0',
        });
        res.end(JSON.stringify({ success: true, proxied: true }));
        return;
      }
      res.writeHead(404).end();
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const r = await fetch(`${handle.localUrl}/logout`, { method: 'POST' });
    expect(r.status).toBe(200);
    expect(r.headers.get('set-cookie')).toMatch(/Max-Age=0/);
  });

  it('/api proxy returns 502 when backend unreachable', async () => {
    // allocate a port then free it
    const placeholder = await startMockBackend((_req, res) => res.end());
    const freePort = placeholder.port;
    await placeholder.close();

    handle = await startStaticServer({ staticDir, backendPort: freePort, port: 0 });
    const r = await fetch(`${handle.localUrl}/api/anything`);
    expect(r.status).toBe(502);
  });

  it('/ws WebSocket upgrade is spliced to backend and 101 is relayed', async () => {
    // Mock backend that accepts any WebSocket upgrade and replies with 101.
    // We don't run a real ws protocol — just verify the upgrade response makes
    // it back through the TCP-splice proxy. This is the exact regression path
    // that bun 1.3's http-compat upgrade handler broke.
    const { createHash } = await import('node:crypto');
    const net = await import('node:net');
    const httpMod = await import('node:http');
    const backendServer = httpMod.createServer();
    backendServer.on('upgrade', (req, socket) => {
      const wsKey = (req.headers['sec-websocket-key'] as string) || '';
      const accept = createHash('sha1')
        .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\n');
      socket.write('Upgrade: websocket\r\n');
      socket.write('Connection: Upgrade\r\n');
      socket.write(`Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      // Send a single 0-length WS text frame as a liveness marker then close.
      socket.write(Buffer.from([0x81, 0x00]));
      socket.end();
    });
    await new Promise<void>((r) => backendServer.listen(0, '127.0.0.1', () => r()));
    stopBackend = () => new Promise<void>((r) => backendServer.close(() => r()));
    const backendPort = (backendServer.address() as { port: number }).port;

    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    // Speak raw HTTP/1.1 upgrade over a TCP socket against the public listener.
    const { port: publicPort } = handle;
    const status: string = await new Promise((resolve, reject) => {
      const sock = net.connect({ host: '127.0.0.1', port: publicPort }, () => {
        sock.write(
          'GET /ws HTTP/1.1\r\n' +
            `Host: 127.0.0.1:${publicPort}\r\n` +
            'Upgrade: websocket\r\n' +
            'Connection: Upgrade\r\n' +
            'Sec-WebSocket-Version: 13\r\n' +
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
            '\r\n'
        );
      });
      let buf = Buffer.alloc(0);
      sock.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        const headEnd = buf.indexOf('\r\n\r\n');
        if (headEnd >= 0) {
          const firstLine = buf.slice(0, buf.indexOf(0x0a)).toString('ascii');
          sock.destroy();
          resolve(firstLine.trim());
        }
      });
      sock.on('error', reject);
      setTimeout(() => {
        sock.destroy();
        reject(new Error('timeout waiting for 101'));
      }, 3000).unref();
    });
    expect(status).toMatch(/HTTP\/1\.1 101/i);
  });

  it('/api/stt/stream WebSocket upgrade is spliced to backend and 101 is relayed', async () => {
    // Same as /ws test but for STT streaming endpoint.
    const { createHash } = await import('node:crypto');
    const net = await import('node:net');
    const httpMod = await import('node:http');
    const backendServer = httpMod.createServer();
    backendServer.on('upgrade', (req, socket) => {
      const wsKey = (req.headers['sec-websocket-key'] as string) || '';
      const accept = createHash('sha1')
        .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\n');
      socket.write('Upgrade: websocket\r\n');
      socket.write('Connection: Upgrade\r\n');
      socket.write(`Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      socket.write(Buffer.from([0x81, 0x00]));
      socket.end();
    });
    await new Promise<void>((r) => backendServer.listen(0, '127.0.0.1', () => r()));
    stopBackend = () => new Promise<void>((r) => backendServer.close(() => r()));
    const backendPort = (backendServer.address() as { port: number }).port;

    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const { port: publicPort } = handle;
    const status: string = await new Promise((resolve, reject) => {
      const sock = net.connect({ host: '127.0.0.1', port: publicPort }, () => {
        sock.write(
          'GET /api/stt/stream HTTP/1.1\r\n' +
            `Host: 127.0.0.1:${publicPort}\r\n` +
            'Upgrade: websocket\r\n' +
            'Connection: Upgrade\r\n' +
            'Sec-WebSocket-Version: 13\r\n' +
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
            '\r\n'
        );
      });
      let buf = Buffer.alloc(0);
      sock.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        const headEnd = buf.indexOf('\r\n\r\n');
        if (headEnd >= 0) {
          const firstLine = buf.slice(0, buf.indexOf(0x0a)).toString('ascii');
          sock.destroy();
          resolve(firstLine.trim());
        }
      });
      sock.on('error', reject);
      setTimeout(() => {
        sock.destroy();
        reject(new Error('timeout waiting for 101'));
      }, 3000).unref();
    });
    expect(status).toMatch(/HTTP\/1\.1 101/i);
  });

  it('/api/stt/stream with query params is spliced to backend', async () => {
    const { createHash } = await import('node:crypto');
    const net = await import('node:net');
    const httpMod = await import('node:http');
    const backendServer = httpMod.createServer();
    backendServer.on('upgrade', (req, socket) => {
      const wsKey = (req.headers['sec-websocket-key'] as string) || '';
      const accept = createHash('sha1')
        .update(wsKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\n');
      socket.write('Upgrade: websocket\r\n');
      socket.write('Connection: Upgrade\r\n');
      socket.write(`Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      socket.write(Buffer.from([0x81, 0x00]));
      socket.end();
    });
    await new Promise<void>((r) => backendServer.listen(0, '127.0.0.1', () => r()));
    stopBackend = () => new Promise<void>((r) => backendServer.close(() => r()));
    const backendPort = (backendServer.address() as { port: number }).port;

    handle = await startStaticServer({ staticDir, backendPort, port: 0 });

    const { port: publicPort } = handle;
    const status: string = await new Promise((resolve, reject) => {
      const sock = net.connect({ host: '127.0.0.1', port: publicPort }, () => {
        sock.write(
          'GET /api/stt/stream?lang=en&model=default HTTP/1.1\r\n' +
            `Host: 127.0.0.1:${publicPort}\r\n` +
            'Upgrade: websocket\r\n' +
            'Connection: Upgrade\r\n' +
            'Sec-WebSocket-Version: 13\r\n' +
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n' +
            '\r\n'
        );
      });
      let buf = Buffer.alloc(0);
      sock.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        const headEnd = buf.indexOf('\r\n\r\n');
        if (headEnd >= 0) {
          const firstLine = buf.slice(0, buf.indexOf(0x0a)).toString('ascii');
          sock.destroy();
          resolve(firstLine.trim());
        }
      });
      sock.on('error', reject);
      setTimeout(() => {
        sock.destroy();
        reject(new Error('timeout waiting for 101'));
      }, 3000).unref();
    });
    expect(status).toMatch(/HTTP\/1\.1 101/i);
  });

  it('POST body with a large payload is fully forwarded to backend (no byte drop during splice)', async () => {
    // Regression for #4058: WebUI uploads hang forever at 100%. When the routing
    // decision fired on the first chunk, the pre-router removed its 'data'
    // listener but left the socket in flowing mode; body bytes arriving before
    // the async `client.pipe(upstream)` was wired had no consumer and were
    // silently dropped. The backend then waited forever for the missing bytes,
    // so the browser upload sat at 100% and never returned. A body large enough
    // to span multiple TCP segments reproduces the race deterministically.
    const BODY_LEN = 512 * 1024; // 512 KB — spans several TCP segments

    const backend = await startMockBackend((req, res) => {
      let received = 0;
      req.on('data', (chunk: Buffer) => {
        received += chunk.length;
      });
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ received }));
      });
    });
    stopBackend = backend.close;
    handle = await startStaticServer({ staticDir, backendPort: backend.port, port: 0 });

    const { port: publicPort } = handle;
    const body = Buffer.alloc(BODY_LEN, 0x61); // 512 KB of 'a'

    const received: number = await new Promise((resolve, reject) => {
      const request = http.request(
        {
          host: '127.0.0.1',
          port: publicPort,
          method: 'POST',
          path: '/api/fs/upload',
          headers: {
            'content-type': 'application/octet-stream',
            'content-length': BODY_LEN,
          },
        },
        (res) => {
          let raw = '';
          res.setEncoding('utf8');
          res.on('data', (c) => {
            raw += c;
          });
          res.on('end', () => {
            try {
              resolve((JSON.parse(raw) as { received: number }).received);
            } catch (e) {
              reject(e as Error);
            }
          });
        }
      );
      request.on('error', reject);
      request.setTimeout(5000, () => {
        request.destroy(new Error('timeout: backend never received the full body (bytes dropped in splice)'));
      });
      request.end(body);
    });

    expect(received).toBe(BODY_LEN);
  });

  it('network URL populated only when allowRemote=true', async () => {
    const backend = await startMockBackend((_req, res) => res.end('nope'));
    stopBackend = backend.close;
    const h1 = await startStaticServer({
      staticDir,
      backendPort: backend.port,
      port: 0,
      allowRemote: false,
    });
    expect(h1.networkUrl).toBeUndefined();
    expect(h1.host).toBe('127.0.0.1');
    await h1.stop();

    const authBackend = await startMockBackend((_req, res) => {
      res.writeHead(401, { 'content-type': 'application/json', 'x-aioncore-auth-phase': '1' });
      res.end(JSON.stringify({ success: false, code: 'UNAUTHORIZED' }));
    });
    const h2 = await startStaticServer({
      staticDir,
      backendPort: authBackend.port,
      port: 0,
      allowRemote: true,
    });
    // may still be undefined on CI machines without a LAN interface
    expect(typeof h2.networkUrl === 'string' || h2.networkUrl === undefined).toBe(true);
    expect(h2.host).toBe('0.0.0.0');
    await h2.stop();
    await authBackend.close();
  });
});

describe('static-server remote auth probe', () => {
  const REMOTE_REJECTED = 'Remote WebUI requires an authenticated backend; Local mode can only be served on loopback';
  let staticDir = '';
  const servers: Array<{ close: () => Promise<void> }> = [];
  const handles: StaticServerHandle[] = [];

  const startBackend = async (handler: (req: http.IncomingMessage, res: http.ServerResponse) => void) => {
    const backend = await startMockBackend(handler);
    servers.push(backend);
    return backend;
  };

  const startServer = async (backendPort: number, allowRemote: boolean, port = 0) => {
    const handle = await startStaticServer({ staticDir, backendPort, port, allowRemote });
    handles.push(handle);
    return handle;
  };

  beforeEach(async () => {
    staticDir = await mkRendererFixture();
  });

  afterEach(async () => {
    await Promise.all(handles.splice(0).map((handle) => handle.stop()));
    await Promise.all(servers.splice(0).map((server) => server.close()));
    await fs.rm(staticDir, { recursive: true, force: true });
  });

  it('rejects allowRemote when the backend serves local unauthenticated responses', async () => {
    const backend = await startBackend((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { 'theme.activeId': 'light' } }));
    });

    await expect(
      startStaticServer({ staticDir, backendPort: backend.port, port: 0, allowRemote: true })
    ).rejects.toThrow(REMOTE_REJECTED);
  });

  it.each([
    [401, 'UNAUTHORIZED'],
    [401, 'USER_CONTEXT_REQUIRED'],
    [403, 'FORBIDDEN'],
    [403, 'UNAUTHORIZED'],
  ])('allows allowRemote when anonymous access is rejected with %i JSON %s', async (status, code) => {
    const backend = await startBackend((_req, res) => {
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'x-aioncore-auth-phase': '1',
      });
      res.end(JSON.stringify({ success: false, error: 'denied', code }));
    });

    const handle = await startServer(backend.port, true);
    expect(handle.port).toBeGreaterThan(0);
  });

  it.each([
    ['missing', undefined],
    ['wrong value', '2'],
    ['combined values', '1, 1'],
  ])('rejects auth backends with %s x-aioncore-auth-phase header and leaves no listener', async (_name, phase) => {
    const backend = await startBackend((_req, res) => {
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (phase !== undefined) headers['x-aioncore-auth-phase'] = phase;
      res.writeHead(401, headers);
      res.end(JSON.stringify({ success: false, error: 'denied', code: 'UNAUTHORIZED' }));
    });
    const placeholder = await startMockBackend((_req, res) => res.end());
    const freePort = placeholder.port;
    await placeholder.close();

    await expect(
      startStaticServer({ staticDir, backendPort: backend.port, port: freePort, allowRemote: true })
    ).rejects.toThrow(/AionCore.*Phase 1.*bundled/i);

    await expect(
      new Promise<void>((resolve, reject) => {
        const socket = http.request({ host: '127.0.0.1', port: freePort, path: '/' }, (res) => {
          res.resume();
          resolve();
        });
        socket.on('error', reject);
        socket.end();
      })
    ).rejects.toThrow();
  });

  it('rejects non-JSON, wrong-status, and malformed error bodies', async () => {
    const cases: Array<[string, number, string, unknown]> = [
      ['401 HTML', 401, 'text/html', '<html>login</html>'],
      ['403 text', 403, 'text/plain', 'Forbidden'],
      ['401 JSON success true', 401, 'application/json', { success: true, code: 'UNAUTHORIZED' }],
      ['401 JSON wrong code', 401, 'application/json', { success: false, code: 'OTHER' }],
      ['401 JSON missing code', 401, 'application/json', { success: false }],
      ['401 JSON malformed body', 401, 'application/json', '{not json'],
      ['200 JSON error', 200, 'application/json', { success: false, code: 'UNAUTHORIZED' }],
      ['500 JSON', 500, 'application/json', { success: false, code: 'UNAUTHORIZED' }],
    ];
    await Promise.all(
      cases.map(async ([, status, contentType, body]) => {
        const backend = await startBackend((_req, res) => {
          res.writeHead(status, { 'content-type': contentType });
          res.end(typeof body === 'string' ? body : JSON.stringify(body));
        });
        await expect(
          startStaticServer({ staticDir, backendPort: backend.port, port: 0, allowRemote: true })
        ).rejects.toThrow(REMOTE_REJECTED);
      })
    );
  });

  it('rejects redirects and unreachable or port-0 backends', async () => {
    const redirectBackend = await startBackend((_req, res) => {
      res.writeHead(302, { location: '/login' });
      res.end();
    });
    await expect(
      startStaticServer({ staticDir, backendPort: redirectBackend.port, port: 0, allowRemote: true })
    ).rejects.toThrow(REMOTE_REJECTED);

    const placeholder = await startMockBackend((_req, res) => res.end());
    const freePort = placeholder.port;
    await placeholder.close();
    await expect(startStaticServer({ staticDir, backendPort: freePort, port: 0, allowRemote: true })).rejects.toThrow(
      REMOTE_REJECTED
    );
    await expect(startStaticServer({ staticDir, backendPort: 0, port: 0, allowRemote: true })).rejects.toThrow(
      REMOTE_REJECTED
    );
  });

  it('probes /api/settings/client on loopback without cookies or authorization', async () => {
    const probed: Array<{ url?: string; method?: string; headers: http.IncomingHttpHeaders }> = [];
    const backend = await startBackend((req, res) => {
      probed.push({ url: req.url, method: req.method, headers: req.headers });
      res.writeHead(401, { 'content-type': 'application/json', 'x-aioncore-auth-phase': '1' });
      res.end(JSON.stringify({ success: false, code: 'UNAUTHORIZED' }));
    });

    await startServer(backend.port, true);

    expect(probed).toHaveLength(1);
    expect(probed[0].url).toBe('/api/settings/client');
    expect(probed[0].method).toBe('GET');
    expect(probed[0].headers.host).toBe(`127.0.0.1:${backend.port}`);
    expect(probed[0].headers.cookie).toBeUndefined();
    expect(probed[0].headers.authorization).toBeUndefined();
  });

  it('leaves no listener behind when the remote probe rejects', async () => {
    const backend = await startBackend((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
    });
    const placeholder = await startMockBackend((_req, res) => res.end());
    const freePort = placeholder.port;
    await placeholder.close();

    await expect(
      startStaticServer({ staticDir, backendPort: backend.port, port: freePort, allowRemote: true })
    ).rejects.toThrow(REMOTE_REJECTED);

    await expect(
      new Promise<void>((resolve, reject) => {
        const socket = http.request({ host: '127.0.0.1', port: freePort, path: '/' }, (res) => {
          res.resume();
          resolve();
        });
        socket.on('error', reject);
        socket.end();
      })
    ).rejects.toThrow();
  });

  it('does not probe when allowRemote is false and keeps loopback serving local backends', async () => {
    const requests: string[] = [];
    const backend = await startBackend((req, res) => {
      requests.push(`${req.method} ${req.url}`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
    });

    const handle = await startServer(backend.port, false);
    const response = await fetch(`${handle.localUrl}/api/settings/client`);
    expect(response.status).toBe(200);
    expect(requests).toEqual(['GET /api/settings/client']);
  });
});

describe('checkBackendAuthCapability timeout', () => {
  it('keeps the 5s default probe timeout', () => {
    expect(AUTH_PROBE_TIMEOUT_MS).toBe(5000);
  });

  it('treats a hanging backend as unreachable once the probe timeout elapses', async () => {
    const sockets: Socket[] = [];
    const backend = net.createServer((socket) => {
      sockets.push(socket);
      // Accept the connection but never write a response.
    });
    await new Promise<void>((resolve) => backend.listen(0, '127.0.0.1', () => resolve()));
    const backendPort = (backend.address() as AddressInfo).port;
    try {
      const started = Date.now();
      await expect(checkBackendAuthCapability(backendPort, { timeoutMs: 50 })).resolves.toBe('unreachable');
      expect(Date.now() - started).toBeLessThan(2000);
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => backend.close(() => resolve()));
    }
  });
});
