/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity } from '@/common/chat/turnActivity';
import {
  shouldShowTurnElapsed,
  TURN_ACTIVITY_TIMER_THRESHOLD_MS,
  useTurnActivityElapsed,
} from '@/renderer/pages/conversation/utils/turnActivityClock';

const makeActivity = (overrides: Partial<TurnActivity> = {}): TurnActivity => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-1',
  started_at_ms: 10000,
  status: 'blocked',
  revision: 1,
  header: { title_kind: 'WaitingApproval', step_count: 1, elapsed_ms: 0 },
  blocks: [],
  ...overrides,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});

describe('turnActivityClock blocked vs terminal', () => {
  it('keeps a blocked activity timing from started_at_ms instead of freezing at header.elapsed_ms=0', () => {
    const { result, rerender } = renderHook(({ activity }) => useTurnActivityElapsed(activity), {
      initialProps: { activity: makeActivity() },
    });
    expect(result.current).toBe(0);
    expect(shouldShowTurnElapsed(result.current, false)).toBe(false);

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current).toBe(4000);
    expect(result.current < TURN_ACTIVITY_TIMER_THRESHOLD_MS).toBe(true);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(5000);
    expect(shouldShowTurnElapsed(result.current, false)).toBe(true);

    // Transition to done with a sub-5s ended_at_ms: stops at the terminal total.
    rerender({
      activity: makeActivity({
        status: 'done',
        ended_at_ms: 13000,
        header: { title_kind: 'WorkedFor', step_count: 0 },
      }),
    });
    expect(result.current).toBe(3000);
    expect(shouldShowTurnElapsed(result.current, true)).toBe(true);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(3000);

    // Denied terminal also stops at ended_at_ms.
    rerender({
      activity: makeActivity({ status: 'denied', ended_at_ms: 12000, header: { title_kind: 'Denied', step_count: 1 } }),
    });
    expect(result.current).toBe(2000);
  });

  it('pauses a blocked clock while the document is hidden and recomputes on visible', () => {
    const { result } = renderHook(() => useTurnActivityElapsed(makeActivity()));
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(result.current).toBe(6000);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(4000);
    });
    expect(result.current).toBe(6000);

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe(10000);
  });

  it('keeps running <5s hidden and shows terminal <5s always', () => {
    const running = makeActivity({ status: 'running', header: { title_kind: 'Working', step_count: 0 } });
    expect(shouldShowTurnElapsed(1000, false)).toBe(false);
    expect(shouldShowTurnElapsed(4999, false)).toBe(false);
    expect(shouldShowTurnElapsed(5000, false)).toBe(true);
    expect(shouldShowTurnElapsed(0, true)).toBe(true);
    expect(shouldShowTurnElapsed(2500, true)).toBe(true);
    expect(running.status).toBe('running');
  });
});
