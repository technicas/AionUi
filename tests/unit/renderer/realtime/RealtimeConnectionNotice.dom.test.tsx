/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150 follow-up: non-blocking realtime connection notice component.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeConnectionState } from '@/common/adapter/httpBridge';

const mockState = vi.hoisted(() => ({
  listener: null as ((event: { state: RealtimeConnectionState; timestamp: number }) => void) | null,
  unsubscribe: vi.fn(),
  getConnectionState: vi.fn<() => RealtimeConnectionState>(() => 'connected'),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    realtime: {
      connectionState: {
        on: (cb: (event: { state: RealtimeConnectionState; timestamp: number }) => void) => {
          mockState.listener = cb;
          return mockState.unsubscribe;
        },
      },
      getConnectionState: () => mockState.getConnectionState(),
    },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import RealtimeConnectionNotice from '@/renderer/components/realtime/RealtimeConnectionNotice';

const emit = (state: RealtimeConnectionState) => {
  act(() => {
    mockState.listener?.({ state, timestamp: Date.now() });
  });
};

describe('RealtimeConnectionNotice', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockState.listener = null;
    mockState.unsubscribe.mockReset();
    mockState.getConnectionState.mockReset();
    mockState.getConnectionState.mockReturnValue('connected');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('renders nothing for a healthy connection', () => {
    render(<RealtimeConnectionNotice />);
    expect(screen.queryByRole('status')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows reconnecting after 2s and recovered for 2.5s before hiding', () => {
    render(<RealtimeConnectionNotice />);
    emit('reconnecting');

    act(() => {
      vi.advanceTimersByTime(1_999);
    });
    expect(screen.queryByRole('status')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.reconnecting');

    emit('connected');
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.recovered');

    act(() => {
      vi.advanceTimersByTime(2_499);
    });
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.recovered');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('does not flash when a short disconnect recovers inside the grace window', () => {
    render(<RealtimeConnectionNotice />);
    emit('reconnecting');
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    emit('connected');
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the disconnected copy when auth reconnect is unavailable', () => {
    render(<RealtimeConnectionNotice />);
    emit('disconnected');
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.disconnected');
  });

  it('suppresses the notice while the document is hidden and resumes grace on visible', () => {
    let hidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    render(<RealtimeConnectionNotice />);
    emit('reconnecting');
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.queryByRole('status')).toBeNull();

    hidden = false;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(1_999);
    });
    expect(screen.queryByRole('status')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.reconnecting');
  });

  it('uses the synchronous snapshot for late mounts and cleans up on unmount', () => {
    mockState.getConnectionState.mockReturnValue('reconnecting');
    const { unmount } = render(<RealtimeConnectionNotice />);
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('team.realtime.reconnecting');

    unmount();
    expect(mockState.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
