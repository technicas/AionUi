/**
 * HTTP/WS bridge factory — drop-in replacement for bridge.buildProvider / bridge.buildEmitter
 * that routes calls to aioncore via REST API and WebSocket.
 *
 * Exported helpers produce objects with the same shape as the local IPC bridge,
 * so existing renderer code works without changes.
 */

import { refreshSession, WS_CLOSE_POLICY_VIOLATION } from './sessionRefresh';

// ---------------------------------------------------------------------------
// Base URL
// ---------------------------------------------------------------------------

declare global {
  interface Window {
    __backendPort?: number;
  }
}

/**
 * Resolve the backend port, honoring both renderer and main-process contexts.
 *
 * - Renderer (Electron): the preload bridge writes `window.__backendPort` before
 *   the first HTTP call, so reading from window is authoritative.
 * - Renderer (WebUI browser): no preload, so `window.__backendPort` is missing.
 *   Requests must go to the same origin that served the page; web-host's
 *   static-server reverse-proxies `/api/*` and upgrades `/ws` to the backend
 *   port. See getBaseUrl / getWsUrl below for the WebUI branch.
 * - Main process: `window` is undefined. `src/index.ts` writes the port to
 *   `globalThis.__backendPort` immediately after `backendManager.start()`
 *   resolves, so any main-process ipcBridge caller (e.g. the one-shot
 *   assistant migration hook) hits the correct port.
 * - Fallback `13400` only applies when neither is initialized — the request
 *   will still fail cleanly with ECONNREFUSED rather than masking the bug.
 */
function getBackendPort(): number {
  if (typeof window !== 'undefined' && (window as Window).__backendPort) {
    return (window as Window).__backendPort as number;
  }
  const g = globalThis as typeof globalThis & { __backendPort?: number };
  return g.__backendPort ?? 13400;
}

/**
 * WebUI (browser) mode: no Electron preload, so `window.__backendPort` is not
 * injected. Use same-origin URLs; web-host's static-server handles the reverse
 * proxy / WS upgrade to the backend.
 */
function isWebUiBrowserMode(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && !(window as Window).__backendPort;
}

export function getBaseUrl(): string {
  if (isWebUiBrowserMode()) {
    // Same-origin: calls like fetch(`${baseUrl}/api/foo`) resolve to `/api/foo`
    // on whatever host the page was served from.
    return '';
  }
  return `http://127.0.0.1:${getBackendPort()}`;
}

function withRealtimeHeartbeat(url: string): string {
  if (/(?:[?&])heartbeat=/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}heartbeat=1`;
}

function getWsUrl(): string {
  if (isWebUiBrowserMode()) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return withRealtimeHeartbeat(`${proto}//${window.location.host}/ws`);
  }
  return withRealtimeHeartbeat(`ws://127.0.0.1:${getBackendPort()}/ws`);
}

// ---------------------------------------------------------------------------
// Structured backend error
// ---------------------------------------------------------------------------

/**
 * Error thrown by `httpRequest` when the backend returns a non-2xx response.
 * Carries the structured error envelope (`success: false, error, code`) so
 * callers can branch on `code` without parsing the stringified message.
 *
 * @example
 *   try { await ipcBridge.conversation.sendMessage.invoke(...); }
 *   catch (e) {
 *     if (isBackendHttpError(e) && e.code === 'CONVERSATION_ARCHIVED') { ... }
 *   }
 */
export class BackendHttpError extends Error {
  readonly status: number;
  /** Machine-readable error code from the backend `ErrorResponse.code`, or `''` when parse failed. */
  readonly code: string;
  /** Backend-provided human message from `ErrorResponse.error`, or the raw body when parse failed. */
  readonly backendMessage: string;
  /** Structured backend metadata from `ErrorResponse.details`, when present. */
  readonly details: unknown;
  /** Raw parsed body (object on JSON response, string on text/non-JSON). */
  readonly body: unknown;

  constructor(params: { method: string; path: string; status: number; body: unknown }) {
    const { method, path, status, body } = params;
    let code = '';
    let backendMessage = '';
    let details: unknown;
    if (body && typeof body === 'object') {
      const b = body as { code?: unknown; error?: unknown; details?: unknown };
      if (typeof b.code === 'string') code = b.code;
      if (typeof b.error === 'string') backendMessage = b.error;
      details = b.details;
    } else if (typeof body === 'string') {
      backendMessage = body;
    }
    super(`Backend ${method} ${path} failed (${status}): ${JSON.stringify(body)}`);
    this.name = 'BackendHttpError';
    this.status = status;
    this.code = code;
    this.backendMessage = backendMessage;
    this.details = details;
    this.body = body;
  }
}

export function isBackendHttpError(error: unknown): error is BackendHttpError {
  // Prefer instanceof — fast path in production/bundled contexts.
  if (error instanceof BackendHttpError) return true;
  // Fallback: vite-dev HMR can split the module across chunks, breaking
  // instanceof. Detect by duck-typing on the shape produced by our
  // constructor.
  if (
    error &&
    typeof error === 'object' &&
    'name' in error &&
    (error as { name: unknown }).name === 'BackendHttpError' &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number' &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// HTTP request helper
// ---------------------------------------------------------------------------

/**
 * Per-request overrides for `httpRequest`.
 *
 * `silentStatuses` lets known-soft failures (e.g. a runtime-scoped lookup
 * returning 404 before the agent has attached) skip the noisy `console.error`
 * and the Sentry breadcrumb that comes with it. The error is still thrown so
 * the caller's existing try/catch keeps working.
 */
export type HttpRequestOptions = {
  silentStatuses?: number[];
  /** Extra request headers merged on top of the default `Content-Type`. */
  headers?: Record<string, string>;
  /**
   * Abort the request after this many milliseconds. Omitted = no client-side
   * timeout, preserving the historical behaviour for callers that do not opt in.
   */
  timeoutMs?: number;
};

/**
 * Thrown when a request exceeds `HttpRequestOptions.timeoutMs`. Callers can
 * distinguish a timeout from a backend error by `name`/`code` so the UI can
 * show "request timed out" instead of spinning forever (#3418).
 */
export class HttpTimeoutError extends Error {
  readonly code = 'HTTP_TIMEOUT';

  constructor(
    readonly path: string,
    readonly timeoutMs: number
  ) {
    super(`Request to ${path} timed out after ${timeoutMs}ms`);
    this.name = 'HttpTimeoutError';
  }
}

/** Stable detection across bundled/HMR module splits (instanceof may fail). */
export function isHttpTimeoutError(error: unknown): error is HttpTimeoutError {
  if (error instanceof HttpTimeoutError) return true;
  return (
    error !== null &&
    typeof error === 'object' &&
    (error as { name?: unknown }).name === 'HttpTimeoutError' &&
    (error as { code?: unknown }).code === 'HTTP_TIMEOUT'
  );
}

const SENSITIVE_LOG_KEY_PATTERN = /api[_-]?key|authorization|auth[_-]?token|access[_-]?token|refresh[_-]?token|secret/i;

function redactForLog(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactForLog(item, depth + 1));
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
      key,
      SENSITIVE_LOG_KEY_PATTERN.test(key) ? '[REDACTED]' : redactForLog(entry, depth + 1),
    ])
  );
}

const REFRESH_ENDPOINT = '/api/auth/refresh';
const CHANGE_PASSWORD_ENDPOINT = '/api/auth/change-password';
const CSRF_COOKIE_NAME = 'aionui-csrf-token';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Paths where a 401 is a genuine credential decision rather than an expired
 * session — refreshing and replaying them would be recursive or nonsensical.
 * `/api/auth/change-password` returns 401 `Current password is incorrect` when
 * the current password is wrong; treating it as an expired session would
 * refresh and replay a request that is guaranteed to fail again.
 */
function isAuthEndpoint(path: string): boolean {
  return (
    path.startsWith(REFRESH_ENDPOINT) || path === CHANGE_PASSWORD_ENDPOINT || path === '/login' || path === '/logout'
  );
}

/**
 * Resolve the Core CSRF double-submit token from the non-HttpOnly
 * `aionui-csrf-token` cookie (AionCore sets it without HttpOnly so JS can echo
 * it in the `x-csrf-token` header; see aionui-auth cookie.rs/csrf.rs).
 *
 * Returns '' when running outside a DOM (main process/node tests) or when the
 * cookie has not been issued yet.
 */
export function resolveCoreCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  let cookieString: string;
  try {
    cookieString = document.cookie;
  } catch {
    return '';
  }
  if (typeof cookieString !== 'string') return '';
  for (const part of cookieString.split(';')) {
    const entry = part.trim();
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    if (entry.slice(0, eq).trim() !== CSRF_COOKIE_NAME) continue;
    const rawValue = entry.slice(eq + 1).trim();
    // AionCore compares the raw cookie value to the header value and emits
    // 64-char hex; do not URL-decode (decoding a '%' would mismatch).
    if (rawValue) return rawValue;
  }
  return '';
}

const CSRF_PROTECTED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function hasCsrfHeader(headers: Record<string, string>): boolean {
  return Object.keys(headers).some((name) => name.toLowerCase() === CSRF_HEADER_NAME);
}

function deleteCsrfHeader(headers: Record<string, string>): void {
  for (const name of Object.keys(headers)) {
    if (name.toLowerCase() === CSRF_HEADER_NAME) delete headers[name];
  }
}

/**
 * Send cookies only when the request is same-origin:
 * - WebUI browser mode serves the SPA from the same origin (relative URLs) and
 *   needs the session + CSRF cookies.
 * - Electron renderers call the local AionCore cross-origin (dev localhost:5173
 *   / packaged file:// -> http://127.0.0.1:<port>), whose local-mode CORS uses
 *   `Access-Control-Allow-Origin: *` without credentials; `include` would make
 *   Chromium reject every API response. Any same-origin target still qualifies.
 */
function shouldIncludeCredentials(url: string): boolean {
  if (isWebUiBrowserMode()) return true;
  if (typeof window === 'undefined') return false;
  try {
    const location = (window as Window & { location?: { origin?: string; href?: string } }).location;
    const pageOrigin = location?.origin ?? (location?.href ? new URL(location.href).origin : undefined);
    if (!pageOrigin || pageOrigin === 'null') return false;
    return new URL(url, pageOrigin).origin === pageOrigin;
  } catch {
    return false;
  }
}

function sendHttpRequest(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: unknown,
  signal?: AbortSignal
): Promise<Response> {
  const url = `${getBaseUrl()}${path}`;
  return fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: shouldIncludeCredentials(url) ? 'include' : 'same-origin',
    signal,
  });
}

export async function httpRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: HttpRequestOptions
): Promise<T> {
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options?.headers) {
    Object.assign(headers, options.headers);
  }

  // Auto-attach CSRF only to state-changing methods (GET/HEAD/OPTIONS bypass
  // AionCore's CSRF middleware and would trigger needless CORS preflights).
  // A caller-provided header is preserved; auto-attached tokens are re-read from
  // the cookie before a refresh replay so a rotated token is picked up.
  const callerSuppliedCsrf = hasCsrfHeader(headers);
  const syncCsrfHeader = (): void => {
    if (callerSuppliedCsrf || !CSRF_PROTECTED_METHODS.has(method.toUpperCase())) return;
    deleteCsrfHeader(headers);
    const token = resolveCoreCsrfToken();
    if (token) {
      headers[CSRF_HEADER_NAME] = token;
    }
  };
  syncCsrfHeader();

  console.debug(
    `[httpBridge] ${method} ${path}`,
    body !== undefined ? JSON.stringify(redactForLog(body)).slice(0, 500) : '(no body)'
  );

  const timeoutMs = options?.timeoutMs;
  const controller = timeoutMs && timeoutMs > 0 ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;

  try {
    let response = await sendHttpRequest(method, path, headers, body, controller?.signal);

    // Expired access cookie → 401. Attempt one silent session refresh, then replay
    // the original request — the WebUI half of the #4124 fix. refreshSession() is a
    // no-op outside browser mode and single-flights concurrent 401s into one POST.
    // The auth endpoints themselves are skipped to avoid recursion.
    if (response.status === 401 && !isAuthEndpoint(path)) {
      console.debug(`[httpBridge] ${method} ${path} → 401, attempting session refresh`);
      const refreshed = await refreshSession();
      if (refreshed) {
        console.debug(`[httpBridge] session refreshed, replaying ${method} ${path}`);
        syncCsrfHeader();
        response = await sendHttpRequest(method, path, headers, body, controller?.signal);
      }
    }

    if (!response.ok) {
      // Response body can only be consumed once — read as text, then try JSON
      const rawText = await response.text().catch(() => '');
      let errorBody: unknown;
      try {
        errorBody = JSON.parse(rawText);
      } catch {
        errorBody = rawText;
      }
      if (options?.silentStatuses?.includes(response.status)) {
        console.debug(`[httpBridge] ${method} ${path} → ${response.status} (silenced)`, errorBody);
      } else {
        console.error(`[httpBridge] ${method} ${path} → ${response.status}`, errorBody);
      }
      throw new BackendHttpError({ method, path, status: response.status, body: errorBody });
    }

    console.debug(`[httpBridge] ${method} ${path} → ${response.status} OK`);

    const contentType = response.headers.get('Content-Type');
    if (!contentType?.includes('application/json')) {
      return undefined as T;
    }

    const json = await response.json();
    // Backend wraps in { success, data, ... } — unwrap when present
    if (json && typeof json === 'object' && 'data' in json) {
      return json.data as T;
    }
    return json as T;
  } catch (error) {
    if (controller?.signal.aborted) {
      throw new HttpTimeoutError(path, timeoutMs!);
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Provider factories (same shape as bridge.buildProvider)
// ---------------------------------------------------------------------------

type ProviderLike<Data, Params> = {
  provider: (handler: (params: Params) => Promise<Data>) => void;
  invoke: Params extends undefined ? () => Promise<Data> : (params: Params) => Promise<Data>;
};

export function withResponseMap<Raw, Mapped, Params>(
  inner: ProviderLike<Raw, Params>,
  map: (data: Raw) => Mapped
): ProviderLike<Mapped, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const raw = await (inner.invoke as (p?: Params) => Promise<Raw>)(params);
      return map(raw);
    }) as ProviderLike<Mapped, Params>['invoke'],
  };
}

export function httpGet<Data, Params = undefined>(
  path: string | ((params: Params) => string),
  options?: HttpRequestOptions
): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const resolvedPath = typeof path === 'function' ? path(params!) : path;
      return httpRequest<Data>('GET', resolvedPath, undefined, options);
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

export function httpPost<Data, Params = undefined>(
  path: string | ((params: Params) => string),
  mapBody?: (params: Params) => unknown,
  options?: HttpRequestOptions
): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const resolvedPath = typeof path === 'function' ? path(params!) : path;
      const body = mapBody ? mapBody(params!) : params;
      return httpRequest<Data>('POST', resolvedPath, body, options);
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

export function httpPut<Data, Params = undefined>(
  path: string | ((params: Params) => string),
  mapBody?: (params: Params) => unknown,
  mapHeaders?: (params: Params) => Record<string, string> | undefined
): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const resolvedPath = typeof path === 'function' ? path(params!) : path;
      const body = mapBody ? mapBody(params!) : params;
      const headers = mapHeaders ? mapHeaders(params!) : undefined;
      return httpRequest<Data>('PUT', resolvedPath, body, headers ? { headers } : undefined);
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

export function httpPatch<Data, Params = undefined>(
  path: string | ((params: Params) => string),
  mapBody?: (params: Params) => unknown
): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const resolvedPath = typeof path === 'function' ? path(params!) : path;
      const body = mapBody ? mapBody(params!) : params;
      return httpRequest<Data>('PATCH', resolvedPath, body);
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

export function httpDelete<Data, Params = undefined>(
  path: string | ((params: Params) => string)
): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (params?: Params) => {
      const resolvedPath = typeof path === 'function' ? path(params!) : path;
      return httpRequest<Data>('DELETE', resolvedPath);
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

/**
 * Stub provider for features not yet implemented in the backend.
 * Returns a sensible default value and logs a warning.
 */
export function stubProvider<Data, Params = undefined>(name: string, defaultValue: Data): ProviderLike<Data, Params> {
  return {
    provider: () => {},
    invoke: (async (_params?: Params) => {
      console.warn(`[httpBridge] stub: ${name} not yet implemented in backend`);
      return defaultValue;
    }) as ProviderLike<Data, Params>['invoke'],
  };
}

// ---------------------------------------------------------------------------
// WebSocket singleton
// ---------------------------------------------------------------------------

type WsCallback = (data: unknown) => void;
const REALTIME_RECONNECTED_EVENT = 'realtime.reconnected';
const REALTIME_CONNECTION_STATE_EVENT = 'realtime.connectionState';
const wsListeners = new Map<string, Set<WsCallback>>();
let ws: WebSocket | null = null;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let wsReconnectAttempt = 0;
let wsHasOpened = false;

export type RealtimeConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type RealtimeConnectionStateEvent = {
  state: RealtimeConnectionState;
  timestamp: number;
};

let wsConnectionState: RealtimeConnectionState = 'connecting';

function setWsConnectionState(next: RealtimeConnectionState): void {
  if (wsConnectionState === next) return;
  wsConnectionState = next;
  dispatchWsEvent(REALTIME_CONNECTION_STATE_EVENT, { state: next, timestamp: Date.now() });
}

export function getRealtimeConnectionState(): RealtimeConnectionState {
  return wsConnectionState;
}

/**
 * BUG-150: AionCore's realtime heartbeat pings every 30s and times out at 60s
 * (crates/aionui-realtime/src/types.rs). The client allows two missed pings:
 * 90s = 3 * 30s, which is also comfortably above the server timeout.
 */
export const WS_INBOUND_SILENCE_MS = 90_000;
export const WS_WATCHDOG_TICK_MS = 15_000;
export const WS_VISIBLE_RECONNECT_MIN_HIDDEN_MS = 30_000;
export const WS_FORCE_RECONNECT_COOLDOWN_MS = 5_000;

let wsLastInboundAt = 0;
let wsServerHeartbeatSeen = false;
let wsWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
let wsHiddenAt: number | null = null;
let wsLastForcedReconnectAt = 0;
let wsLifecycleInstalled = false;

function clearWsWatchdog(): void {
  if (wsWatchdogTimer !== null) {
    clearTimeout(wsWatchdogTimer);
    wsWatchdogTimer = null;
  }
}

function armWsWatchdog(): void {
  clearWsWatchdog();
  if (!ws || ws.readyState !== WebSocket.OPEN || !wsServerHeartbeatSeen) return;
  wsWatchdogTimer = setTimeout(() => {
    wsWatchdogTimer = null;
    if (!ws || ws.readyState !== WebSocket.OPEN || !wsServerHeartbeatSeen) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (Date.now() - wsLastInboundAt > WS_INBOUND_SILENCE_MS) {
      forceReconnect('inbound-silence');
      return;
    }
    armWsWatchdog();
  }, WS_WATCHDOG_TICK_MS);
}

function forceReconnect(reason: string): void {
  const current = ws;
  if (!current) return;
  const now = Date.now();
  if (now - wsLastForcedReconnectAt < WS_FORCE_RECONNECT_COOLDOWN_MS) return;
  wsLastForcedReconnectAt = now;
  console.warn('[ensureWs] forcing reconnect:', reason);
  if (wsHasOpened) {
    setWsConnectionState('reconnecting');
  }
  clearWsWatchdog();
  // Detach first: a half-open TCP socket may never fire close() promptly.
  ws = null;
  wsServerHeartbeatSeen = false;
  if (current.readyState !== WebSocket.CLOSED && current.readyState !== WebSocket.CLOSING) {
    try {
      current.close();
    } catch {
      /* ignore close errors */
    }
  }
  scheduleWsReconnect();
}

function onWsBecameActive(source: string, hiddenMs: number): void {
  if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
    ensureWs();
    return;
  }
  if (ws.readyState === WebSocket.CONNECTING) return;
  if (source !== 'visibility' && typeof document !== 'undefined' && document.hidden) return;
  const hiddenLongEnough = hiddenMs >= WS_VISIBLE_RECONNECT_MIN_HIDDEN_MS;
  const heartbeatStale = wsServerHeartbeatSeen && Date.now() - wsLastInboundAt > WS_INBOUND_SILENCE_MS;
  if (hiddenLongEnough || heartbeatStale) {
    forceReconnect(source === 'visibility' ? 'visible-after-hidden' : `${source}-stale`);
  } else if (wsServerHeartbeatSeen) {
    armWsWatchdog();
  }
}

function installWsLifecycleListeners(): void {
  if (wsLifecycleInstalled || typeof window === 'undefined') return;
  if (typeof window.addEventListener !== 'function') return;
  wsLifecycleInstalled = true;
  if (typeof document !== 'undefined') {
    if (document.hidden) wsHiddenAt = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        wsHiddenAt = Date.now();
        return;
      }
      const hiddenMs = wsHiddenAt === null ? 0 : Date.now() - wsHiddenAt;
      wsHiddenAt = null;
      onWsBecameActive('visibility', hiddenMs);
    });
  }
  window.addEventListener('focus', () => onWsBecameActive('focus', 0));
  window.addEventListener('online', () => onWsBecameActive('online', 0));
}

function dispatchWsEvent(eventName: string, payload: unknown): void {
  const handlers = wsListeners.get(eventName);
  if (!handlers) return;
  for (const handler of handlers) {
    try {
      handler(payload);
    } catch {
      /* never crash listener */
    }
  }
}

function ensureWs(): void {
  if (typeof window === 'undefined') {
    console.debug('[ensureWs] skipped: no window');
    return;
  }
  installWsLifecycleListeners();
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    console.debug('[ensureWs] skipped: already open/connecting, readyState=', ws.readyState);
    return;
  }
  if (wsReconnectTimer !== null) {
    clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }

  const url = getWsUrl();
  console.debug('[ensureWs] connecting to', url);
  try {
    ws = new WebSocket(url);
  } catch (e) {
    console.error('[ensureWs] WebSocket constructor threw:', e);
    if (wsHasOpened) {
      setWsConnectionState('reconnecting');
    }
    scheduleWsReconnect();
    return;
  }

  const current = ws;
  wsLastInboundAt = 0;
  wsServerHeartbeatSeen = false;
  clearWsWatchdog();

  current.addEventListener('open', () => {
    if (ws !== current) return;
    console.debug('[ensureWs] CONNECTED');
    wsLastInboundAt = Date.now();
    wsServerHeartbeatSeen = false;
    const isReconnect = wsHasOpened;
    wsHasOpened = true;
    wsReconnectAttempt = 0;
    if (isReconnect) {
      dispatchWsEvent(REALTIME_RECONNECTED_EVENT, { timestamp: Date.now() });
    }
    setWsConnectionState('connected');
  });

  current.addEventListener('close', (e) => {
    if (ws !== current) return;
    console.debug('[ensureWs] CLOSED code=' + e.code + ' reason=' + e.reason);
    ws = null;
    clearWsWatchdog();
    wsServerHeartbeatSeen = false;
    if (wsHasOpened) {
      setWsConnectionState('reconnecting');
    }
    if (e.code === WS_CLOSE_POLICY_VIOLATION) {
      // Auth policy violation (expired/missing session). Blindly reconnecting with
      // the same dead cookie is the #4124 loop — refresh once and only reconnect if
      // it succeeds. On failure the realtime stream stays down until re-auth;
      // browser.ts's bridge socket drives the /login redirect.
      void handleWsAuthClose();
      return;
    }
    scheduleWsReconnect();
  });

  current.addEventListener('error', (e) => {
    if (ws !== current) return;
    console.error('[ensureWs] ERROR', e);
    current.close();
  });

  current.addEventListener('message', (event: MessageEvent) => {
    if (ws !== current) return;
    wsLastInboundAt = Date.now();
    try {
      const msg = JSON.parse(event.data as string) as {
        name?: string;
        event?: string;
        data?: unknown;
        payload?: unknown;
      };
      const eventName = msg.name ?? msg.event;
      if (msg.name === 'ping' || eventName === 'ping') {
        wsServerHeartbeatSeen = true;
        if (current.readyState === WebSocket.OPEN) {
          try {
            current.send(JSON.stringify({ name: 'pong', data: { timestamp: Date.now() } }));
          } catch {
            /* ignore pong send errors */
          }
        }
        armWsWatchdog();
        return;
      }
      const payload = msg.data ?? msg.payload;
      console.debug('[WS:msg]', eventName, JSON.stringify(payload).slice(0, 200));
      if (eventName) {
        dispatchWsEvent(eventName, payload);
      }
    } catch {
      // ignore non-JSON
    }
  });
}

function scheduleWsReconnect(): void {
  if (wsReconnectTimer) return;
  const delay = Math.min(1000 * Math.pow(2, wsReconnectAttempt), 30000);
  wsReconnectAttempt++;
  wsReconnectTimer = setTimeout(() => {
    wsReconnectTimer = null;
    ensureWs();
  }, delay);
}

/**
 * Handle a realtime socket closed for auth policy violation (code 1008): attempt
 * one shared session refresh, then reconnect only if the session was renewed.
 * A failed refresh means the session is truly dead — we stop rather than loop.
 */
async function handleWsAuthClose(): Promise<void> {
  const refreshed = await refreshSession();
  if (refreshed) {
    wsReconnectAttempt = 0;
    ensureWs();
    return;
  }
  if (wsHasOpened && ws === null) {
    setWsConnectionState('disconnected');
  }
}

/**
 * Send an outbound frame over the shared WS singleton, wrapped in the realtime
 * envelope `{ name, data }` (backend routes by `name`; the fs monitor uses
 * `name === "fs"`, see stage-1 protocol.md v3).
 *
 * Ordered-stream semantics: if the socket is not OPEN the frame is **dropped**
 * (never buffered). The caller re-declares full state on reconnect (the monitor
 * client zeroes `current` and re-subscribes via `realtime.reconnected`), so a
 * dropped outbound never leaves an undetectable gap. Returns `true` when the
 * frame was handed to the socket.
 */
export function wsSend(name: string, data: unknown): boolean {
  ensureWs();
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return false;
  }
  try {
    ws.send(JSON.stringify({ name, data }));
    return true;
  } catch (e) {
    console.error('[wsSend] send failed:', e);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Emitter factory (same shape as bridge.buildEmitter)
// ---------------------------------------------------------------------------

type EmitterLike<Params> = {
  on: (callback: Params extends undefined ? () => void : (params: Params) => void) => () => void;
  emit: Params extends undefined ? () => void : (params: Params) => void;
};

export function wsEmitter<Params = undefined>(
  eventName: string
): EmitterLike<Params> & { getState?: () => RealtimeConnectionState } {
  const emitter: EmitterLike<Params> & { getState?: () => RealtimeConnectionState } = {
    on: (callback: (params: Params) => void) => {
      ensureWs();
      if (!wsListeners.has(eventName)) {
        wsListeners.set(eventName, new Set());
      }
      const cb = callback as WsCallback;
      wsListeners.get(eventName)!.add(cb);
      return () => {
        wsListeners.get(eventName)?.delete(cb);
      };
    },
    emit: (() => {}) as EmitterLike<Params>['emit'],
  };
  if (eventName === REALTIME_CONNECTION_STATE_EVENT) {
    emitter.getState = getRealtimeConnectionState;
  }
  return emitter;
}

export function wsMappedEmitter<Params = undefined>(
  eventName: string,
  transform: (raw: unknown) => Params
): EmitterLike<Params> {
  const inner = wsEmitter<unknown>(eventName);
  return {
    on: (callback: (params: Params) => void) => {
      return inner.on((raw) => {
        callback(transform(raw));
      });
    },
    emit: (() => {}) as EmitterLike<Params>['emit'],
  };
}

/**
 * Stub emitter for events not yet implemented in the backend.
 */
export function stubEmitter<Params = undefined>(_name: string): EmitterLike<Params> {
  return {
    on: () => () => {},
    emit: (() => {}) as EmitterLike<Params>['emit'],
  };
}
