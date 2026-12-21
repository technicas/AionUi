/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SubagentLiveAnnouncer from '@/renderer/pages/conversation/Messages/components/TurnActivity/SubagentLiveAnnouncer';
import {
  SUBAGENT_ANNOUNCE_CLEAR_MS,
  SUBAGENT_ANNOUNCE_INTERVAL_MS,
  clearSubagentUnseen,
  getSubagentAnnouncement,
  getSubagentUnseenTone,
  markSubagentUnseen,
  notifySubagentTerminal,
  resetSubagentUnseenForTest,
  setSubagentRowVisible,
  useSubagentUnseen,
} from '@/renderer/pages/conversation/Messages/components/TurnActivity/subagentUnseenStore';

const t = ((key: string, options?: { name?: string; defaultValue?: string }) => {
  const suffix = key.replace('conversation.turnActivity.', '');
  return options?.defaultValue ? `${options.defaultValue}` : `${suffix}:${options?.name ?? ''}`;
}) as unknown as TFunction;

const Probe: React.FC<{ id: string }> = ({ id }) => {
  const tone = useSubagentUnseen(id);
  return <span data-testid={`probe-${id}`}>{tone ?? 'none'}</span>;
};

beforeEach(() => {
  resetSubagentUnseenForTest();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('subagent unseen store', () => {
  it('marks, updates and clears unseen state', () => {
    render(<Probe id='sa_1' />);
    expect(screen.getByTestId('probe-sa_1').textContent).toBe('none');
    act(() => markSubagentUnseen('sa_1', 'completed'));
    expect(screen.getByTestId('probe-sa_1').textContent).toBe('done');
    expect(getSubagentUnseenTone('sa_1')).toBe('done');
    act(() => markSubagentUnseen('sa_1', 'failed'));
    expect(screen.getByTestId('probe-sa_1').textContent).toBe('failed');
    act(() => clearSubagentUnseen('sa_1'));
    expect(screen.getByTestId('probe-sa_1').textContent).toBe('none');
    // Clearing a missing id is idempotent.
    act(() => clearSubagentUnseen('missing'));
    // Invalid runtime status is ignored.
    act(() => markSubagentUnseen('sa_bad', 'running' as unknown as 'completed'));
    expect(getSubagentUnseenTone('sa_bad')).toBeNull();
  });

  it('clears visible rows only when the document is visible and focused', () => {
    render(<Probe id='sa_1' />);
    act(() => markSubagentUnseen('sa_1', 'completed'));
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    act(() => setSubagentRowVisible('sa_1', true));
    expect(getSubagentUnseenTone('sa_1')).toBe('done');

    hasFocus.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(getSubagentUnseenTone('sa_1')).toBeNull();

    // Hidden document does not clear on visibilitychange.
    act(() => markSubagentUnseen('sa_2', 'failed'));
    act(() => setSubagentRowVisible('sa_2', true));
    expect(getSubagentUnseenTone('sa_2')).toBeNull();

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => markSubagentUnseen('sa_3', 'failed'));
    act(() => setSubagentRowVisible('sa_3', true));
    expect(getSubagentUnseenTone('sa_3')).toBe('failed');
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(getSubagentUnseenTone('sa_3')).toBeNull();
  });

  it('evicts the oldest entry beyond 200 unseen rows', () => {
    for (let index = 0; index < 201; index += 1) {
      markSubagentUnseen(`sa_${index}`, 'completed');
    }
    expect(getSubagentUnseenTone('sa_0')).toBeNull();
    expect(getSubagentUnseenTone('sa_1')).toBe('done');
    expect(getSubagentUnseenTone('sa_200')).toBe('done');
  });

  it('marks unseen on terminal edges when not visible and skips for interrupted/closed', () => {
    notifySubagentTerminal('sa_1', 'A', 'completed', t);
    expect(getSubagentUnseenTone('sa_1')).toBe('done');
    notifySubagentTerminal('sa_2', 'B', 'failed', t);
    expect(getSubagentUnseenTone('sa_2')).toBe('failed');
    notifySubagentTerminal('sa_3', 'C', 'interrupted', t);
    expect(getSubagentUnseenTone('sa_3')).toBeNull();
    notifySubagentTerminal('sa_4', 'D', 'closed', t);
    expect(getSubagentUnseenTone('sa_4')).toBeNull();
    // Visible + focused rows are already seen.
    render(<Probe id='sa_5' />);
    setSubagentRowVisible('sa_5', true);
    notifySubagentTerminal('sa_5', 'E', 'completed', t);
    expect(getSubagentUnseenTone('sa_5')).toBeNull();
  });

  it('queues announcements with 700ms spacing and clears 1.5s after the last one', () => {
    vi.useFakeTimers();
    render(<SubagentLiveAnnouncer />);
    const live = screen.getByTestId('subagent-live-region');
    expect(live.textContent).toBe('');
    act(() => {
      notifySubagentTerminal('a', 'A', 'completed', t);
      notifySubagentTerminal('b', 'B', 'failed', t);
      notifySubagentTerminal('c', 'C', 'closed', t);
    });
    expect(live.textContent).toBe('Subagent A completed');
    act(() => {
      vi.advanceTimersByTime(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    });
    expect(live.textContent).toBe('Subagent B failed');
    act(() => {
      vi.advanceTimersByTime(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    });
    expect(live.textContent).toBe('Subagent C closed');
    act(() => {
      vi.advanceTimersByTime(SUBAGENT_ANNOUNCE_CLEAR_MS - 1);
    });
    expect(live.textContent).toBe('Subagent C closed');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(live.textContent).toBe('');
    expect(getSubagentAnnouncement()).toBe('');
  });

  it('inserts an empty transition between identical announcements', () => {
    vi.useFakeTimers();
    render(<SubagentLiveAnnouncer />);
    const live = screen.getByTestId('subagent-live-region');
    act(() => {
      notifySubagentTerminal('a', 'A', 'completed', t);
      notifySubagentTerminal('b', 'A', 'completed', t);
    });
    expect(live.textContent).toBe('Subagent A completed');
    act(() => {
      vi.advanceTimersByTime(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    });
    expect(live.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(SUBAGENT_ANNOUNCE_INTERVAL_MS);
    });
    expect(live.textContent).toBe('Subagent A completed');
  });

  it('reset clears unseen, queue and timers', () => {
    vi.useFakeTimers();
    render(<SubagentLiveAnnouncer />);
    act(() => {
      markSubagentUnseen('sa_1', 'completed');
      notifySubagentTerminal('sa_2', 'B', 'failed', t);
    });
    expect(getSubagentUnseenTone('sa_1')).toBe('done');
    expect(screen.getByTestId('subagent-live-region').textContent).toBe('Subagent B failed');
    act(() => resetSubagentUnseenForTest());
    expect(getSubagentUnseenTone('sa_1')).toBeNull();
    expect(screen.getByTestId('subagent-live-region').textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('subagent-live-region').textContent).toBe('');
  });

  it('registers global visibility/focus listeners only once', () => {
    const docSpy = vi.spyOn(document, 'addEventListener');
    const winSpy = vi.spyOn(window, 'addEventListener');
    for (let index = 0; index < 5; index += 1) {
      setSubagentRowVisible(`row_${index}`, true);
    }
    const docVisibilityCalls = docSpy.mock.calls.filter(([type]) => type === 'visibilitychange').length;
    const winFocusCalls = winSpy.mock.calls.filter(([type]) => type === 'focus').length;
    expect(docVisibilityCalls).toBeLessThanOrEqual(1);
    expect(winFocusCalls).toBeLessThanOrEqual(1);
  });
});
