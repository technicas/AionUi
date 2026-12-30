/**
 * WebUI static server.
 *
 * Serves out/renderer/ as the SPA and reverse-proxies /api/*, /ws, /api/stt/stream,
 * /login and /logout to aioncore. All auth goes to backend's aionui-auth crate;
 * /login and /logout are aionui-auth's top-level paths, the rest live under
 * /api/auth/*. /ws and /api/stt/stream are WebSocket/stream upgrades spliced at
 * TCP level; /api/stt/stream is the STT streaming endpoint.
 *
 * Design: Node native http + serve-handler. No Express. No business routes.
 */

import http, { type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import net, { type Socket } from 'node:net';
import serveHandler from 'serve-handler';
import { FETCH_COMPATIBLE_PORT_MAX_ATTEMPTS, isFetchForbiddenPort } from './port-policy.js';

export type StaticServerOptions = {
  staticDir: string;
  backendPort: number;
  port?: number;
  allowRemote?: boolean;
};

export type StaticServerHandle = {
  port: number;
  /** Actual bound listen address (`127.0.0.1` for loopback, `0.0.0.0` for remote). */
  host: string;
  url: string;
  localUrl: string;
  networkUrl?: string;
  lanIP?: string;
  stop: () => Promise<void>;
};

const DEFAULT_PORT = 25808;
const CONNECTION_DRAIN_TIMEOUT_MS = 1000;

/** Default timeout for the loopback auth capability probe (ms). */
export const AUTH_PROBE_TIMEOUT_MS = 5000;

export const REMOTE_WEBUI_REQUIRES_AUTH_MESSAGE =
  'Remote WebUI requires an authenticated backend; Local mode can only be served on loopback';

/** Response header emitted by AionCore Phase 1 on non-local backends. */
export const AIONCORE_AUTH_PHASE_HEADER = 'x-aioncore-auth-phase';

export const AIONCORE_PHASE1_REQUIRED_MESSAGE =
  'AionCore is missing Phase 1 auth security capabilities; use the AionCore bundled with this AionUi release';

export type BackendAuthCapability = 'ok' | 'not-authenticated' | 'missing-auth-phase' | 'unreachable';

/**
 * Probe the loopback backend to confirm it enforces authentication AND exposes
 * the Phase 1 capability header. Older AionCore builds (no Phase 1) return the
 * same 401 JSON in non-local mode but lack the header; they must be rejected
 * instead of exposing a remote WebUI without the Phase 1 hardening.
 */
export async function checkBackendAuthCapability(
  backendPort: number,
  options?: { timeoutMs?: number }
): Promise<BackendAuthCapability> {
  if (!backendPort) return 'unreachable';
  let response: Response;
  try {
    // Do not send cookies, runtime tokens or any other local credentials.
    response = await fetch(`http://127.0.0.1:${backendPort}/api/settings/client`, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(options?.timeoutMs ?? AUTH_PROBE_TIMEOUT_MS),
    });
  } catch {
    return 'unreachable';
  }
  if (![401, 403].includes(response.status) || !response.headers.get('content-type')?.includes('application/json')) {
    await response.body?.cancel().catch(() => {});
    return 'not-authenticated';
  }
  let body: { success?: unknown; code?: unknown };
  try {
    body = (await response.json()) as { success?: unknown; code?: unknown };
  } catch {
    return 'not-authenticated';
  }
  if (body.success !== false || !['UNAUTHORIZED', 'FORBIDDEN', 'USER_CONTEXT_REQUIRED'].includes(String(body.code))) {
    return 'not-authenticated';
  }
  // Conservative: a missing, wrong, or multi-valued/combined header (Node merges
  // repeated headers as "1, 1") is rejected as missing-auth-phase; AionCore is
  // expected to inject a single `x-aioncore-auth-phase: 1` value.
  const phase = response.headers.get(AIONCORE_AUTH_PHASE_HEADER)?.trim();
  return phase === '1' ? 'ok' : 'missing-auth-phase';
}

/** Refuse a remote listener unless the backend actually enforces authentication. */
async function assertRemoteBackendRequiresAuth(backendPort: number): Promise<void> {
  const result = await checkBackendAuthCapability(backendPort);
  if (result === 'ok') return;
  if (result === 'missing-auth-phase') {
    throw new Error(AIONCORE_PHASE1_REQUIRED_MESSAGE);
  }
  throw new Error(REMOTE_WEBUI_REQUIRES_AUTH_MESSAGE);
}

// Ranges that are non-internal IPv4 yet never a reachable LAN address, so we
// must never advertise them as the WebUI access URL even when they are the only
// non-loopback interface present:
//   169.254.0.0/16  link-local / APIPA (host got no DHCP lease)
//   198.18.0.0/15   RFC 2544 benchmarking range — handed out by utility tunnels
//                   such as Cloudflare WARP; this is the address that showed up
//                   on a multi-NIC machine instead of the real LAN IP.
const isUnreachableLanRange = (addr: string): boolean => addr.startsWith('169.254.') || /^198\.(18|19)\./.test(addr);

// Rank candidate LAN addresses by how likely they are the network the user
// actually reaches the desktop on. Lower is better. Private (RFC 1918) home /
// office ranges win over anything else; 192.168/16 is the most common LAN, then
// the 172.16/12 block, then 10/8 (frequently carved up by VPNs / corp routing).
const rankLanCandidate = (addr: string): number => {
  if (addr.startsWith('192.168.')) return 0;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(addr)) return 1;
  if (addr.startsWith('10.')) return 2;
  return 3;
};

// Pick the best LAN IPv4 to advertise. Pure over the interface map so it can be
// unit-tested against real multi-NIC layouts. Iterating and returning the first
// non-internal hit (the old behavior) picks whatever the OS lists first, which
// on a multi-NIC box can be a VPN / benchmark adapter rather than the LAN.
export function pickLanIP(nets: ReturnType<typeof networkInterfaces>): string | null {
  const candidates: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name] || []) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      if (isUnreachableLanRange(iface.address)) continue;
      candidates.push(iface.address);
    }
  }
  // Stable sort keeps OS interface order among equally-ranked addresses (e.g. a
  // physical NIC listed before a VPN when both are 10/8).
  candidates.sort((a, b) => rankLanCandidate(a) - rankLanCandidate(b));
  return candidates[0] ?? null;
}

function getLanIP(): string | null {
  return pickLanIP(networkInterfaces());
}

const STRIPPED_CLIENT_HEADERS = new Set([
  'x-aioncore-bootstrap-secret',
  'x-aionui-runtime-token',
  'x-aionui-user-id',
  'x-aionui-conversation-id',
  'x-forwarded-for',
  'x-real-ip',
  'forwarded',
  'x-forwarded-host',
  'x-forwarded-proto',
]);

function normalizeForwardedAddress(address: string | undefined): string | undefined {
  if (!address) return undefined;
  return address.startsWith('::ffff:') ? address.slice(7) : address;
}

function hasForbiddenUpgradeHeader(headers: Map<string, string[]>): boolean {
  for (const name of headers.keys()) {
    if (STRIPPED_CLIENT_HEADERS.has(name)) return true;
  }
  return false;
}

function isValidCrlfHeaderBlock(headerBytes: Buffer): boolean {
  for (let index = 0; index < headerBytes.length; index += 1) {
    const byte = headerBytes[index];
    if (byte === 0) return false;
    if (byte === 0x0a && (index === 0 || headerBytes[index - 1] !== 0x0d)) return false;
    if (byte === 0x0d && (index + 1 >= headerBytes.length || headerBytes[index + 1] !== 0x0a)) return false;
  }
  return true;
}

type ParsedUpgradeRequest = {
  path: string;
  headers: Map<string, string[]>;
};

function parseUpgradeRequest(headerBytes: Buffer): ParsedUpgradeRequest | null {
  if (!isValidCrlfHeaderBlock(headerBytes)) return null;
  const lines = headerBytes.toString('latin1').split('\r\n');
  const requestLine = lines[0];
  const match = /^GET\s+(\/(?:ws|api\/stt\/stream)(?:\?[^\s]*)?)\s+HTTP\/1\.1$/.exec(requestLine);
  if (!match) return null;
  const headers = new Map<string, string[]>();
  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    const colon = line.indexOf(':');
    if (colon <= 0) return null;
    const rawName = line.slice(0, colon);
    // Reject whitespace around the header name or leading obs-fold lines.
    if (rawName !== rawName.trim()) return null;
    const name = rawName.toLowerCase();
    if (!/^[!#$%&'*+\-.^_`|~0-9a-z]+$/.test(name)) return null;
    const value = line.slice(colon + 1).trim();
    const values = headers.get(name) ?? [];
    values.push(value);
    headers.set(name, values);
  }
  return { path: match[1], headers };
}

function headerTokens(headers: Map<string, string[]>, name: string): string[] {
  return (headers.get(name) ?? [])
    .flatMap((value) => value.split(','))
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

function isWebSocketUpgradeRequest(parsed: ParsedUpgradeRequest): boolean {
  const { headers } = parsed;
  if (!headerTokens(headers, 'upgrade').includes('websocket')) return false;
  if (!headerTokens(headers, 'connection').includes('upgrade')) return false;
  if (!(headers.get('host') ?? []).some((value) => value.length > 0)) return false;
  if (!(headers.get('sec-websocket-key') ?? []).some((value) => value.length > 0)) return false;
  if (!headerTokens(headers, 'sec-websocket-version').includes('13')) return false;
  return true;
}

function findHeaderTerminator(buf: Buffer): { index: number; length: number } | null {
  const crlf = buf.indexOf('\r\n\r\n');
  const lf = buf.indexOf('\n\n');
  if (crlf < 0 && lf < 0) return null;
  if (lf >= 0 && (crlf < 0 || lf < crlf)) return { index: lf, length: 2 };
  return { index: crlf, length: 4 };
}

function forwardToBackend(req: IncomingMessage, res: ServerResponse, backendPort: number): void {
  const headers: http.OutgoingHttpHeaders = { ...req.headers };
  for (const key of Object.keys(headers)) {
    if (STRIPPED_CLIENT_HEADERS.has(key.toLowerCase())) delete headers[key];
  }
  const remoteAddress = normalizeForwardedAddress(req.socket.remoteAddress);
  if (remoteAddress) headers['x-forwarded-for'] = remoteAddress;
  const options: http.RequestOptions = {
    hostname: '127.0.0.1',
    port: backendPort,
    path: req.url,
    method: req.method,
    // Keep the browser-visible Host for same-origin/CSRF checks; the TCP
    // destination is already 127.0.0.1:backendPort.
    headers,
  };
  const proxy = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
    proxyRes.pipe(res);
  });
  proxy.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'BACKEND_UNREACHABLE' }));
    } else {
      res.destroy();
    }
  });
  res.once('close', () => {
    // 'close' also fires after a normal response finishes; only tear down the
    // upstream request when the client died before the body was written, so
    // the backend keep-alive connection can be reused.
    if (!res.writableFinished) proxy.destroy();
  });
  req.pipe(proxy);
}

// Max bytes we peek before forcing a routing decision. An HTTP request-line
// on its own is typically < 100 bytes; a full header block is < 2 KB. If we
// haven't seen a newline after 4 KB the client is sending something weird —
// hand it to the internal HTTP server and let it return 400.
const PEEK_LIMIT_BYTES = 4096;

/**
 * Splice `client` to a TCP endpoint on `targetPort`. Any bytes already read
 * from `client` during peek are replayed to the upstream as the first write,
 * so the endpoint sees the full HTTP request as-sent.
 */
function spliceToTcpEndpoint(client: Socket, targetPort: number, initialBytes: Buffer): void {
  client.setNoDelay(true);
  client.setKeepAlive(true);
  client.setTimeout(0);
  // The peek phase left `client` in flowing mode (it had a 'data' listener),
  // but that listener is now removed and the real consumer — `client.pipe(upstream)`
  // — is only wired inside the async 'connect' handler below. Pause here so any
  // body bytes arriving in the gap are buffered by the socket instead of being
  // dropped for lack of a consumer; `pipe()` resumes the socket once connected.
  // Without this, large/buffered uploads (e.g. reverse-proxied POST bodies that
  // span multiple TCP segments) lose their tail bytes and the backend hangs
  // forever waiting for the missing Content-Length (issue #4058).
  client.pause();
  const upstream = net.connect({ host: '127.0.0.1', port: targetPort });
  upstream.setNoDelay(true);
  upstream.setKeepAlive(true);
  upstream.once('connect', () => {
    if (initialBytes.length > 0) upstream.write(initialBytes);
    upstream.pipe(client);
    client.pipe(upstream);
  });
  const tearDown = (): void => {
    client.destroy();
    upstream.destroy();
  };
  upstream.on('error', tearDown);
  client.on('error', tearDown);
  upstream.on('close', tearDown);
  client.on('close', tearDown);
}

/**
 * Splice a validated WebSocket upgrade to the backend, but only open the raw
 * bidirectional tunnel after the backend answers `101 Switching Protocols`.
 * If the backend rejects the upgrade with a normal HTTP response (e.g. 401/400
 * + keep-alive), forward that error response and close the client connection so
 * the client can never send a second HTTP request through an authorized-looking
 * raw splice. Only the header block is sent before the 101; any bytes already
 * pipelined behind the headers are forwarded only after the tunnel opens.
 */
function spliceUpgradeToTcpEndpoint(
  client: Socket,
  targetPort: number,
  headerBytes: Buffer,
  trailingBytes: Buffer
): void {
  client.setNoDelay(true);
  client.setKeepAlive(true);
  client.setTimeout(0);
  client.pause();
  const upstream = net.connect({ host: '127.0.0.1', port: targetPort });
  upstream.setNoDelay(true);
  upstream.setKeepAlive(true);

  let settled = false;
  let responseBuf = Buffer.alloc(0);
  let rejectForwarded = 0;
  let rejectEnd: number | null = null;
  let rejectDataHandler: ((chunk: Buffer) => void) | null = null;
  let handshakeTimer: NodeJS.Timeout | undefined;
  let rejectTimer: NodeJS.Timeout | undefined;

  const clearTimers = (): void => {
    if (handshakeTimer) clearTimeout(handshakeTimer);
    if (rejectTimer) clearTimeout(rejectTimer);
  };
  const destroyBoth = (): void => {
    if (settled) return;
    settled = true;
    clearTimers();
    client.destroy();
    upstream.destroy();
  };
  const endClientAndStopUpstream = (): void => {
    if (settled) return;
    settled = true;
    clearTimers();
    if (rejectDataHandler) upstream.removeListener('data', rejectDataHandler);
    upstream.destroy();
    if (!client.writableEnded) client.end();
    const timer = setTimeout(() => client.destroy(), 500);
    timer.unref();
  };

  const onUpstreamError = (): void => destroyBoth();
  const onEarlyClientClose = (): void => {
    if (!settled) destroyBoth();
  };
  const onUpstreamEarlyClose = (): void => {
    if (settled) return;
    if (responseBuf.length > 0) {
      client.write(responseBuf);
      endClientAndStopUpstream();
    } else {
      destroyBoth();
    }
  };
  client.once('error', onUpstreamError);
  upstream.once('error', onUpstreamError);
  client.once('close', onEarlyClientClose);
  upstream.once('close', onUpstreamEarlyClose);
  handshakeTimer = setTimeout(() => destroyBoth(), 10_000);
  handshakeTimer.unref();

  const forwardRejectedResponse = (): void => {
    const max = rejectEnd ?? Number.POSITIVE_INFINITY;
    if (responseBuf.length > rejectForwarded) {
      const end = Math.min(responseBuf.length, max);
      if (end > rejectForwarded) {
        client.write(responseBuf.subarray(rejectForwarded, end));
        rejectForwarded = end;
      }
    }
    if (rejectEnd !== null && rejectForwarded >= rejectEnd) {
      endClientAndStopUpstream();
    }
  };
  const onRejectData = (chunk: Buffer): void => {
    responseBuf = Buffer.concat([responseBuf, chunk]);
    forwardRejectedResponse();
  };

  const enterRejectedPhase = (headerEnd: number): void => {
    upstream.pause();
    upstream.removeListener('data', onHandshakeData);
    upstream.removeListener('close', onUpstreamEarlyClose);
    upstream.once('close', endClientAndStopUpstream);
    upstream.once('end', endClientAndStopUpstream);
    const headText = responseBuf.subarray(0, headerEnd + 4).toString('latin1');
    const contentLength = /^content-length:\s*(\d+)\s*$/im.exec(headText);
    rejectEnd = contentLength ? headerEnd + 4 + Number(contentLength[1]) : null;
    rejectDataHandler = onRejectData;
    rejectTimer = setTimeout(() => endClientAndStopUpstream(), 2000);
    rejectTimer.unref();
    upstream.on('data', onRejectData);
    forwardRejectedResponse();
    upstream.resume();
  };

  const enterTunnelPhase = (): void => {
    upstream.pause();
    upstream.removeListener('data', onHandshakeData);
    upstream.removeListener('close', onUpstreamEarlyClose);
    upstream.removeListener('error', onUpstreamError);
    client.removeListener('close', onEarlyClientClose);
    client.removeListener('error', onUpstreamError);
    clearTimeout(handshakeTimer);
    client.write(responseBuf);
    if (trailingBytes.length > 0) upstream.write(trailingBytes);
    upstream.pipe(client);
    client.pipe(upstream);
    upstream.on('error', destroyBoth);
    client.on('error', destroyBoth);
    upstream.once('close', () => {
      if (settled) return;
      settled = true;
      clearTimers();
      if (!client.writableEnded) client.end();
      const timer = setTimeout(() => client.destroy(), 1000);
      timer.unref();
    });
    client.once('close', () => {
      if (settled) return;
      settled = true;
      clearTimers();
      upstream.destroy();
    });
    upstream.resume();
    client.resume();
  };

  const onHandshakeData = (chunk: Buffer): void => {
    responseBuf = Buffer.concat([responseBuf, chunk]);
    if (responseBuf.length > 64 * 1024) {
      destroyBoth();
      return;
    }
    const headerEnd = responseBuf.indexOf('\r\n\r\n');
    if (headerEnd < 0) return;
    const lineEnd = responseBuf.indexOf('\r\n');
    const statusLine = lineEnd >= 0 ? responseBuf.subarray(0, lineEnd).toString('latin1') : '';
    if (/^HTTP\/1\.[01] 101\b/.test(statusLine)) {
      enterTunnelPhase();
    } else {
      enterRejectedPhase(headerEnd);
    }
  };

  upstream.once('connect', () => {
    upstream.write(headerBytes);
    upstream.on('data', onHandshakeData);
  });
}

/**
 * Decide routing from the first chunk of an incoming HTTP connection:
 *  - `true`  → `GET /ws[...] HTTP/1.x` or `GET /api/stt/stream[...] HTTP/1.x` (candidate WebSocket upgrade), buffer full headers and validate before splicing
 *  - `false` → any other HTTP method / path, hand to internal HTTP server
 *  - `null`  → need more bytes (no newline yet)
 */
function peekWsRoute(buf: Buffer): boolean | null {
  const newlineIdx = buf.indexOf(0x0a); // \n
  if (newlineIdx < 0) return null;
  const firstLine = buf.slice(0, newlineIdx).toString('ascii');
  return /^GET\s+\/(?:ws|api\/stt\/stream)(?:\?[^\s]*)?\s+HTTP\/1\.[01]\r?$/.test(firstLine);
}

export async function startStaticServer(opts: StaticServerOptions): Promise<StaticServerHandle> {
  const port = opts.port ?? DEFAULT_PORT;
  if (port !== 0 && isFetchForbiddenPort(port)) {
    throw new Error(`WebUI port ${port} is blocked by Fetch; choose another port`);
  }
  const allowRemote = opts.allowRemote === true;
  if (allowRemote) await assertRemoteBackendRequiresAuth(opts.backendPort);
  const host = allowRemote ? '0.0.0.0' : '127.0.0.1';
  const connections = new Set<Socket>();
  const trackConnection = (socket: Socket): void => {
    connections.add(socket);
    socket.once('close', () => connections.delete(socket));
  };
  // Per-connection count of requests whose response has not closed yet. Idle
  // keep-alive connections have count 0 and can be torn down as soon as stop
  // begins; in-flight ones are left to finish within the drain window.
  const activeHttpRequests = new Map<Socket, number>();
  // Public TCP sockets that have not been routed to the HTTP server or an
  // upgraded tunnel yet (no complete request line seen). They carry no work
  // and are closed immediately on stop.
  const pendingPeekSockets = new Set<Socket>();
  let stopRequested = false;

  // The HTTP server listens only on loopback — user traffic hits the outer
  // net.Server first. We route to this server for everything except WS
  // upgrades and STT stream upgrades, which go straight to the backend via a raw TCP splice.
  //
  // Why two listeners instead of using `http.Server`'s native `upgrade` event:
  // bun 1.3's http-compat layer does not faithfully forward writes on the
  // socket delivered to the `upgrade` handler, so the backend's 101 response
  // never reaches the browser (see #2824). Making the outer listener pure
  // TCP avoids touching that code path on both bun and node.
  const http_server: Server = http.createServer(async (req, res) => {
    const socket = req.socket;
    activeHttpRequests.set(socket, (activeHttpRequests.get(socket) ?? 0) + 1);
    let released = false;
    const releaseRequest = (): void => {
      if (released) return;
      released = true;
      const remaining = (activeHttpRequests.get(socket) ?? 1) - 1;
      activeHttpRequests.set(socket, remaining);
      if (stopRequested && remaining === 0) socket.destroy();
    };
    res.once('finish', releaseRequest);
    res.once('close', releaseRequest);
    try {
      if (!req.url || !req.method) {
        res.writeHead(400).end();
        return;
      }

      // Defense in depth: `/internal/*` is aioncore's loopback-only internal
      // route family (e.g. POST /internal/shutdown). It has no WebUI client,
      // so never reverse-proxy it and never fall back to the SPA shell.
      if (req.url === '/internal' || req.url.startsWith('/internal/') || req.url.startsWith('/internal?')) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'NOT_FOUND' }));
        return;
      }

      // /api/* — reverse proxy to backend (includes /api/auth/*).
      // /login and /logout are aionui-auth's top-level auth endpoints: proxy them too
      // so WebUI browser clients reach the backend without a path-rewrite.
      if (req.url.startsWith('/api/') || req.url.startsWith('/api?') || req.url === '/login' || req.url === '/logout') {
        forwardToBackend(req, res, opts.backendPort);
        return;
      }

      // static files + SPA fallback
      await serveHandler(req, res, {
        public: opts.staticDir,
        rewrites: [{ source: '**', destination: '/index.html' }],
      });
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'INTERNAL_ERROR' }));
      } else {
        res.destroy();
      }
    }
  });
  http_server.on('connection', (socket: Socket) => {
    trackConnection(socket);
    activeHttpRequests.set(socket, 0);
    socket.once('close', () => activeHttpRequests.delete(socket));
  });

  // Internal HTTP server — 127.0.0.1 ephemeral port, never visible to the user.
  await new Promise<void>((resolve, reject) => {
    http_server.once('error', reject);
    http_server.listen(0, '127.0.0.1', () => {
      http_server.off('error', reject);
      resolve();
    });
  });
  const internalPort = (http_server.address() as { port: number } | null)?.port;
  if (!internalPort) {
    throw new Error('internal HTTP server failed to bind to a port');
  }

  // User-facing listener: inspect the first line of every TCP connection and
  // route to either the backend (for /ws and /api/stt/stream upgrades) or the internal HTTP
  // server (everything else). Both routes use raw TCP splice — no reliance
  // on http.Server's upgrade event.
  const tcp_server = net.createServer((client: Socket) => {
    trackConnection(client);
    pendingPeekSockets.add(client);
    let peeked = Buffer.alloc(0);
    let settled = false;
    const cleanup = (): void => {
      if (settled) return;
      settled = true;
      pendingPeekSockets.delete(client);
      client.removeListener('data', onData);
      client.removeListener('error', onEarlyError);
      client.removeListener('end', onEarlyEnd);
    };
    client.once('close', () => pendingPeekSockets.delete(client));
    const rejectUpgrade = (statusLine: string): void => {
      cleanup();
      client.once('error', () => {});
      client.end(`${statusLine}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => {
        client.destroy();
      });
    };
    const onData = (chunk: Buffer): void => {
      peeked = Buffer.concat([peeked, chunk]);
      const decision = peekWsRoute(peeked);
      if (decision === null && peeked.length < PEEK_LIMIT_BYTES) return;
      if (decision !== true) {
        cleanup();
        spliceToTcpEndpoint(client, internalPort, peeked);
        return;
      }
      // Candidate WS/STT upgrades are spliced at TCP level only after the full
      // header block is validated: strict CRLF framing, a genuine WebSocket
      // handshake, and no local-trust / forwarding headers.
      const terminator = findHeaderTerminator(peeked);
      if (!terminator) {
        if (peeked.length > PEEK_LIMIT_BYTES) {
          rejectUpgrade('HTTP/1.1 431 Request Header Fields Too Large');
        }
        return;
      }
      if (terminator.index + terminator.length > PEEK_LIMIT_BYTES) {
        rejectUpgrade('HTTP/1.1 431 Request Header Fields Too Large');
        return;
      }
      // Bare-LF terminated header blocks are rejected fail-closed so parsing can
      // never disagree with hyper/httparse's LF acceptance.
      if (terminator.length !== 4) {
        rejectUpgrade('HTTP/1.1 400 Bad Request');
        return;
      }
      const headerBytes = peeked.subarray(0, terminator.index);
      const parsed = parseUpgradeRequest(headerBytes);
      if (!parsed) {
        rejectUpgrade('HTTP/1.1 400 Bad Request');
        return;
      }
      if (hasForbiddenUpgradeHeader(parsed.headers)) {
        rejectUpgrade('HTTP/1.1 403 Forbidden');
        return;
      }
      if (!isWebSocketUpgradeRequest(parsed)) {
        rejectUpgrade('HTTP/1.1 400 Bad Request');
        return;
      }
      const trailingBytes = peeked.subarray(terminator.index + terminator.length);
      const wireHeaderBytes = peeked.subarray(0, terminator.index + terminator.length);
      cleanup();
      spliceUpgradeToTcpEndpoint(client, opts.backendPort, wireHeaderBytes, trailingBytes);
    };
    const onEarlyError = (): void => {
      cleanup();
      client.destroy();
    };
    const onEarlyEnd = (): void => {
      // Client closed before we saw a request line — nothing to route.
      cleanup();
      client.destroy();
    };
    client.on('data', onData);
    client.on('error', onEarlyError);
    client.on('end', onEarlyEnd);
  });

  let actualPort = 0;
  try {
    for (let attempt = 0; attempt < FETCH_COMPATIBLE_PORT_MAX_ATTEMPTS; attempt++) {
      await new Promise<void>((resolve, reject) => {
        tcp_server.once('error', reject);
        tcp_server.listen(port, host, () => {
          tcp_server.off('error', reject);
          resolve();
        });
      });
      actualPort = (tcp_server.address() as { port: number } | null)?.port ?? 0;
      if (actualPort > 0 && !isFetchForbiddenPort(actualPort)) break;

      // A port selected by the OS can still be blocked by browsers and Node's
      // fetch. Reject the live listener and retry, retaining the accepted socket
      // instead of reserving/releasing a port before the final bind.
      for (const socket of connections) socket.destroy();
      await new Promise<void>((resolve) => tcp_server.close(() => resolve()));
    }
    if (actualPort === 0 || isFetchForbiddenPort(actualPort)) {
      throw new Error('Failed to get a fetch-compatible WebUI port');
    }
  } catch (error) {
    await new Promise<void>((resolve) => http_server.close(() => resolve()));
    throw error;
  }

  const boundHost = (tcp_server.address() as { address?: string; port: number } | null)?.address ?? host;
  const lanIP = allowRemote ? (getLanIP() ?? undefined) : undefined;
  const localUrl = `http://127.0.0.1:${actualPort}`;
  const networkUrl = lanIP ? `http://${lanIP}:${actualPort}` : undefined;
  let stopping: Promise<void> | undefined;

  return {
    port: actualPort,
    host: boundHost,
    url: networkUrl ?? localUrl,
    localUrl,
    networkUrl,
    lanIP,
    stop: () => {
      stopping ??= (async () => {
        // Stop accepting work, allow active HTTP requests a brief drain, then
        // close idle and upgraded connections that server.close cannot end.
        stopRequested = true;
        for (const client of pendingPeekSockets) client.destroy();
        for (const [socket, active] of activeHttpRequests) {
          if (active === 0) socket.destroy();
        }
        const deadline = setTimeout(() => {
          for (const socket of connections) socket.destroy();
        }, CONNECTION_DRAIN_TIMEOUT_MS);
        deadline.unref();
        try {
          await new Promise<void>((resolve) => tcp_server.close(() => resolve()));
          await new Promise<void>((resolve) => http_server.close(() => resolve()));
        } finally {
          clearTimeout(deadline);
        }
      })();
      return stopping;
    },
  };
}

export async function stopStaticServer(handle: StaticServerHandle): Promise<void> {
  await handle.stop();
}
