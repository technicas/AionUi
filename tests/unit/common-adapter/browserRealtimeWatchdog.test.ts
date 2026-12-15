/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150: silent-dead WebSocket recovery for the WebUI browser adapter.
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

  dispatchMessage(payload: unknown) {
    const event = { data: JSON.stringify(payload) } as MessageEvent<string>;
    for (const listener of this.listeners.message) listener(event);
  }
}

const bridgeMock = vi.hoisted(() => ({ adapter: vi.fn() }));
vi.mock('@/common/platform/bridge', () => ({
  bridge: { adapter: bridgeMock.adapter },
}));

const INBOUND_SILENCE_MS = 90_000;
const VISIBLE_RECONNECT_MIN_HIDDEN_MS = 30_000;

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
const fakeWindow = {
  location: { protocol: 'http:', hostname: 'localhost', host: 'localhost:25808', pathname: '/', hash: '' },
  setTimeout: (...args: Parameters<typeof setTimeout>) => globalThis.setTimeout(...args) as unknown as number,
  clearTimeout: (id: number) => globalThis.clearTimeout(id),
};

function setHidden(hidden: boolean) {
  fakeDocument.hidden = hidden;
  fakeDocument.visibilityState = hidden ? 'hidden' : 'visible';
  docStub.dispatch('visibilitychange');
}

async function loadBrowserAdapter() {
  vi.stubGlobal('window', Object.assign(fakeWindow, winStub));
  vi.stubGlobal('document', Object.assign(fakeDocument, docStub));
  vi.stubGlobal('WebSocket', FakeWebSocket as unknown as typeof WebSocket);
  FakeWebSocket.instances = [];
  bridgeMock.adapter.mockClear();
  bridgeMock.adapter.mockImplementation((config: { on: (emitter: { emit: () => void }) => void }) => {
    config.on({ emit: () => {} });
  });
  await import('@/common/adapter/browser');
}

describe('browser.ts WebSocket silent-dead recovery (BUG-150)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.unstubAllGlobals();
    fakeDocument.hidden = false;
    fakeDocument.visibilityState = 'visible';
    docStub.listeners.clear();
    winStub.listeners.clear();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('connects with heartbeat=1 and keeps it across reconnects', async () => {
    await loadBrowserAdapter();
    expect(FakeWebSocket.instances[0].url).toBe('ws://localhost:25808/ws?heartbeat=1');

    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();
    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS + 1_000);
    setHidden(false);
    vi.advanceTimersByTime(600);

    expect(FakeWebSocket.instances.length).toBeGreaterThanOrEqual(2);
    const reconnectUrl = FakeWebSocket.instances[1].url;
    expect(reconnectUrl).toBe('ws://localhost:25808/ws?heartbeat=1');
    expect(reconnectUrl.match(/heartbeat=/g)).toHaveLength(1);
  });

  it('replies pong to a server ping', async () => {
    await loadBrowserAdapter();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    socket.dispatchMessage({ name: 'ping', data: { timestamp: 1 } });

    expect(socket.sent.map((raw) => JSON.parse(raw) as unknown)).toContainEqual({
      name: 'pong',
      data: { timestamp: expect.any(Number) },
    });
  });

  it('forces close + reconnect after inbound silence once heartbeat was observed', async () => {
    await loadBrowserAdapter();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();
    socket.dispatchMessage({ name: 'ping', data: {} });

    vi.advanceTimersByTime(INBOUND_SILENCE_MS + 30_000);

    expect(socket.closeCalls).toBeGreaterThan(0);
    expect(FakeWebSocket.instances.length).toBeGreaterThanOrEqual(2);
  });

  it('does not arm the silence watchdog without an observed server heartbeat', async () => {
    await loadBrowserAdapter();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    vi.advanceTimersByTime(INBOUND_SILENCE_MS + 60_000);

    expect(socket.closeCalls).toBe(0);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('forces reconnect on visible after a long hide', async () => {
    await loadBrowserAdapter();
    const socket = FakeWebSocket.instances[0];
    socket.dispatchOpen();

    setHidden(true);
    vi.advanceTimersByTime(VISIBLE_RECONNECT_MIN_HIDDEN_MS + 1_000);
    setHidden(false);

    expect(socket.closeCalls).toBeGreaterThan(0);
    vi.advanceTimersByTime(600);
    expect(FakeWebSocket.instances.length).toBeGreaterThanOrEqual(2);
  });
});
