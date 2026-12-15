/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150 follow-up: realtime.connectionState + synchronous snapshot.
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
  static throwOnConstruct = false;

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
    if (FakeWebSocket.throwOnConstruct) throw new Error('constructor failed');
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

  dispatchClose(code = 1006) {
    this.readyState = FakeWebSocket.CLOSED;
    for (const listener of this.listeners.close) listener({ code, reason: '' } as CloseEvent);
  }
}

const refreshSessionMock = vi.hoisted(() => vi.fn(async () => false));
vi.mock('@/common/adapter/sessionRefresh', () => ({
  WS_CLOSE_POLICY_VIOLATION: 1008,
  refreshSession: refreshSessionMock,
}));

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
const fakeWindow = { __backendPort: 13400 };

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
  vi.spyOn(console, 'error').mockImplementation(() => {});
  FakeWebSocket.instances = [];
  FakeWebSocket.throwOnConstruct = false;
  const bridge = await import('@/common/adapter/httpBridge');
  const events: Array<{ state: string; timestamp: number }> = [];
  const unsubscribe = bridge
    .wsEmitter<{ state: string; timestamp: number }>('realtime.connectionState')
    .on((payload) => events.push(payload));
  return { bridge, events, unsubscribe };
}

describe('httpBridge realtime.connectionState (BUG-150 follow-up)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.unstubAllGlobals();
    refreshSessionMock.mockReset();
    refreshSessionMock.mockResolvedValue(false);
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

  it('exposes the snapshot and emitter through ipcBridge.realtime', async () => {
    const { bridge } = await loadBridge();
    const ipcBridgeModule = await import('@/common/adapter/ipcBridge');

    expect(ipcBridgeModule.realtime.getConnectionState()).toBe(bridge.getRealtimeConnectionState());
    expect(typeof ipcBridgeModule.realtime.connectionState.on).toBe('function');
    FakeWebSocket.instances[0].dispatchOpen();
    expect(ipcBridgeModule.realtime.getConnectionState()).toBe('connected');
  });

  it('starts in connecting, reports connected on first open, and keeps a synchronous snapshot', async () => {
    const { bridge, events } = await loadBridge();
    expect(bridge.getRealtimeConnectionState()).toBe('connecting');
    expect(events).toEqual([]);

    FakeWebSocket.instances[0].dispatchOpen();

    expect(bridge.getRealtimeConnectionState()).toBe('connected');
    expect(events).toEqual([{ state: 'connected', timestamp: expect.any(Number) }]);
  });

  it('reports reconnecting on close after a prior open and connected again after reopen', async () => {
    const { bridge, events } = await loadBridge();
    const first = FakeWebSocket.instances[0];
    first.dispatchOpen();
    events.length = 0;

    first.dispatchClose();
    expect(bridge.getRealtimeConnectionState()).toBe('reconnecting');
    expect(events).toEqual([{ state: 'reconnecting', timestamp: expect.any(Number) }]);

    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    FakeWebSocket.instances[1].dispatchOpen();
    expect(bridge.getRealtimeConnectionState()).toBe('connected');
    expect(events.map((event) => event.state)).toEqual(['reconnecting', 'connected']);
  });

  it('deduplicates repeated reconnecting state changes during failed retries', async () => {
    const { events } = await loadBridge();
    FakeWebSocket.instances[0].dispatchOpen();
    events.length = 0;

    FakeWebSocket.instances[0].dispatchClose();
    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    FakeWebSocket.instances[1].dispatchClose();

    expect(events.filter((event) => event.state === 'reconnecting')).toHaveLength(1);
  });

  it('stays silently connecting when the very first connection never opens', async () => {
    const { bridge, events } = await loadBridge();
    expect(FakeWebSocket.instances).toHaveLength(1);

    FakeWebSocket.instances[0].dispatchClose();
    expect(bridge.getRealtimeConnectionState()).toBe('connecting');
    expect(events).toEqual([]);

    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    FakeWebSocket.instances[1].dispatchClose(1008);
    await Promise.resolve();
    expect(bridge.getRealtimeConnectionState()).toBe('connecting');
    expect(events).toEqual([]);
  });

  it('reports reconnecting when forceReconnect replaces a connected socket', async () => {
    const { bridge, events } = await loadBridge();
    const first = FakeWebSocket.instances[0];
    first.dispatchOpen();
    events.length = 0;

    setHidden(true);
    vi.advanceTimersByTime(31_000);
    setHidden(false);

    expect(bridge.getRealtimeConnectionState()).toBe('reconnecting');
    expect(events).toEqual([{ state: 'reconnecting', timestamp: expect.any(Number) }]);
    expect(first.closeCalls).toBeGreaterThan(0);
    vi.advanceTimersByTime(1000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('reports disconnected when 1008 refresh fails after a prior open', async () => {
    const { bridge, events } = await loadBridge();
    FakeWebSocket.instances[0].dispatchOpen();
    events.length = 0;
    refreshSessionMock.mockResolvedValueOnce(false);

    FakeWebSocket.instances[0].dispatchClose(1008);
    await Promise.resolve();
    await Promise.resolve();

    expect(bridge.getRealtimeConnectionState()).toBe('disconnected');
    expect(events.map((event) => event.state)).toEqual(['reconnecting', 'disconnected']);
  });

  it('returns to reconnecting after 1008 refresh succeeds and connected on reopen', async () => {
    const { bridge, events } = await loadBridge();
    FakeWebSocket.instances[0].dispatchOpen();
    events.length = 0;
    refreshSessionMock.mockResolvedValueOnce(true);

    FakeWebSocket.instances[0].dispatchClose(1008);
    await Promise.resolve();
    await Promise.resolve();

    expect(bridge.getRealtimeConnectionState()).toBe('reconnecting');
    expect(FakeWebSocket.instances).toHaveLength(2);
    FakeWebSocket.instances[1].dispatchOpen();
    expect(bridge.getRealtimeConnectionState()).toBe('connected');
    expect(events.map((event) => event.state)).toEqual(['reconnecting', 'connected']);
  });
});
