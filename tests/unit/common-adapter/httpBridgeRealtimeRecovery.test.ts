/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150: silent-dead WebSocket recovery for the Electron HTTP/WS adapter.
 *
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type SocketEventMap = {
  open: () => void;
  message: (event: MessageEvent<string>) => void;
  close: (event: CloseEvent) => void;
  error: () => void;
};

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readyState = FakeWebSocket.CONNECTING;
  sent: string[] = [];
  closeCalls = 0;
  private readonly listeners: { [K in keyof SocketEventMap]: SocketEventMap[K][] } = {
    open: [],
    message: [],
    close: [],
    error: [],
  };

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener<K extends keyof SocketEventMap>(type: K, listener: SocketEventMap[K]) {
    this.listeners[type].push(listener);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closeCalls++;
    this.readyState = FakeWebSocket.CLOSED;
  }

  dispatchOpen() {
    this.readyState = FakeWebSocket.OPEN;
    for (const listener of this.listeners.open) listener();
  }

  dispatchMessage(name: string, data: unknown = {}) {
    const event = { data: JSON.stringify({ name, data }) } as MessageEvent<string>;
    for (const listener of this.listeners.message) listener(event);
  }

  dispatchClose() {
    this.readyState = FakeWebSocket.CLOSED;
    for (const listener of this.listeners.close) listener({ code: 1006, reason: '' } as CloseEvent);
  }
}

const INBOUND_SILENCE_MS = 90_000;
const VISIBLE_RECONNECT_MIN_HIDDEN_MS = 30_000;
const FORCE_COOLDOWN_MS = 5_000;

function createEventTargetStub() {
  const listeners = new Map<string, Set<(event?: unknown) => void>>();
  return {
    listeners,
    addEventListener(type: string, listener: (event?: unknown) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event?: unknown) => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string) {
      for (const listener of listeners.get(type) ?? []) listener();
    },
  };
}

const docStub = createEventTargetStub();
const winStub = createEventTargetStub();
const fakeDocument = { hidden: false, visibilityState: 'visible' };
const fakeWindow: { __backendPort?: number; location?: { protocol: string; host: string } } = {
  __backendPort: 13400,
};

function setHidden(hidden: boolean) {
  fakeDocument.hidden = hidden;
  fakeDocument.visibilityState = hidden ? 'hidden' : 'visible';
  docStub.dispatch('visibilitychange');
}

async function loadBridge() {
  vi.stubGlobal('window', Object.assign(fakeWindow, winStub));
  vi.stubGlobal('document', Object.assign(fakeDocument, docStub));
  vi.stubGlobal('WebSocket', FakeWebSocket as unknown as typeof WebSocket);
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  FakeWebSocket.instances = [];
  const bridge = await import('@/common/adapter/httpBridge');
  const events: unknown[] = [];
  const unsubscribe = bridge.wsEmitter('realtime.reconnected').on((payload: unknown) => events.push(payload));
  return { bridge, events, unsubscribe };
}

describe('httpBridge WebSocket silent-dead recovery (BUG-150)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.unstubAllGlobals();
    fakeDocument.hidden = false;
    fakeDocument.visibilityState = 'visible';
    fakeWindow.__backendPort = 13400;
    delete fakeWindow.location;
    docStub.listeners.clear();
    winStub.listeners.clear();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('appends heartbeat=1 on the desktop and WebUI WS URLs', async () => {
    await loadBridge();
    expect(FakeWebSocket.instances[0].url).toBe('ws://127.0.0.1:13400/ws?heartbeat=1');

    vi.resetModules();
    delete fakeWindow.__backendPort;
    fakeWindow.location = { protocol: 'https:', host: 'ui.example:8443' };
    await loadBridge();
    expect(FakeWebSocket.instances[0].url).toBe('wss://ui.example:8443/ws?heartbeat=1');
  });

  it('keeps a single heartbeat=1 parameter across reconnects', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS + 1_000);
    setHidden(false);
    vi.advanceTimersByTime(1_000);

    expect(FakeWebSocket.instances).toHaveLength(2);
    const reconnectUrl = FakeWebSocket.instances[1].url;
    expect(reconnectUrl).toBe('ws://127.0.0.1:13400/ws?heartbeat=1');
    expect(reconnectUrl.match(/heartbeat=/g)).toHaveLength(1);
  });

  it('replies pong to a server ping without dispatching ping to business listeners', async () => {
    const { bridge } = await loadBridge();
    const pingEvents: unknown[] = [];
    bridge.wsEmitter('ping').on((payload: unknown) => pingEvents.push(payload));
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    socket.dispatchMessage('ping', { timestamp: 123 });

    expect(socket.sent.map((raw) => JSON.parse(raw) as unknown)).toContainEqual({
      name: 'pong',
      data: { timestamp: expect.any(Number) },
    });
    expect(pingEvents).toEqual([]);
  });

  it('forces close + reconnect after inbound silence once heartbeat was observed', async () => {
    const { events } = await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();
    socket.dispatchMessage('ping', {});

    vi.advanceTimersByTime(INBOUND_SILENCE_MS + 30_000);

    expect(socket.closeCalls).toBeGreaterThan(0);
    expect(FakeWebSocket.instances).toHaveLength(2);
    FakeWebSocket.instances[1].dispatchOpen();
    expect(events).toHaveLength(1);
  });

  it('does not reconnect while server pings keep arriving', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();
    socket.dispatchMessage('ping', {});

    for (let i = 0; i < 4; i++) {
      vi.advanceTimersByTime(30_000);
      socket.dispatchMessage('ping', {});
    }

    expect(socket.closeCalls).toBe(0);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('does not arm the silence watchdog when no server heartbeat was observed', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    vi.advanceTimersByTime(INBOUND_SILENCE_MS + 60_000);

    expect(socket.closeCalls).toBe(0);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('forces reconnect on visible after the window was hidden long enough', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS + 1_000);
    setHidden(false);

    expect(socket.closeCalls).toBeGreaterThan(0);
    vi.advanceTimersByTime(1_000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('keeps a healthy socket when hidden for a short time', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS - 5_000);
    setHidden(false);

    expect(socket.closeCalls).toBe(0);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('ignores stale socket close events after a forced reconnect', async () => {
    await loadBridge();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();
    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS + 1_000);
    setHidden(false);
    vi.advanceTimersByTime(1_000);
    expect(FakeWebSocket.instances).toHaveLength(2);

    const replacement = FakeWebSocket.instances[1];
    replacement.dispatchOpen();
    socket.dispatchClose();
    vi.advanceTimersByTime(FORCE_COOLDOWN_MS * 2);

    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(replacement.readyState).toBe(FakeWebSocket.OPEN);
  });
});
