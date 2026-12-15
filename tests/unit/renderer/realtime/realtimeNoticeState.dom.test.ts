/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150 follow-up: pure notice state machine.
 *
 * @vitest-environment jsdom
 */

import { describe, expect, it } from 'vitest';
import {
  RECOVERED_VISIBLE_MS,
  SHOW_DELAY_MS,
  createNoticeState,
  reduceNoticeState,
  type NoticeAction,
  type NoticeState,
  type RealtimeTransportState,
} from '@/renderer/components/realtime/realtimeNoticeState';

const apply = (state: NoticeState, ...actions: NoticeAction[]): NoticeState =>
  actions.reduce((current, action) => reduceNoticeState(current, action), state);

const connected = (hidden = false): NoticeState => createNoticeState('connected', hidden);

describe('realtimeNoticeState', () => {
  it('exposes the documented timing constants', () => {
    expect(SHOW_DELAY_MS).toBe(2_000);
    expect(RECOVERED_VISIBLE_MS).toBe(2_500);
  });

  it('stays hidden for healthy connected and initial connecting states', () => {
    expect(connected().phase).toBe('hidden');
    expect(createNoticeState('connecting', false).phase).toBe('hidden');
  });

  it('shows reconnecting only after the grace timer fires while still disconnected', () => {
    const grace = apply(connected(), { type: 'transport', state: 'reconnecting' });
    expect(grace.phase).toBe('hidden');

    const shown = apply(grace, { type: 'show-due' });
    expect(shown.phase).toBe('reconnecting');

    const stillShown = apply(shown, { type: 'show-due' });
    expect(stillShown.phase).toBe('reconnecting');
  });

  it('does not flash or show recovered when reconnecting recovers within the grace window', () => {
    const disconnected = apply(connected(), { type: 'transport', state: 'reconnecting' });
    const recovered = apply(disconnected, { type: 'transport', state: 'connected' });
    expect(recovered.phase).toBe('hidden');
    expect(apply(recovered, { type: 'recovered-due' }).phase).toBe('hidden');
  });

  it('shows disconnected copy immediately when a visible banner escalates', () => {
    const shown = apply(connected(), { type: 'transport', state: 'reconnecting' }, { type: 'show-due' });
    const unavailable = apply(shown, { type: 'transport', state: 'disconnected' });
    expect(unavailable.phase).toBe('disconnected');
  });

  it('shows recovered after a visible reconnect and hides on recovered timer', () => {
    const shown = apply(connected(), { type: 'transport', state: 'reconnecting' }, { type: 'show-due' });
    const recovered = apply(shown, { type: 'transport', state: 'connected' });
    expect(recovered.phase).toBe('recovered');
    expect(apply(recovered, { type: 'recovered-due' }).phase).toBe('hidden');
  });

  it('hides and clears phases while the document is hidden, and re-enters grace on visible', () => {
    const shown = apply(connected(), { type: 'transport', state: 'reconnecting' }, { type: 'show-due' });
    const hidden = apply(shown, { type: 'visibility', hidden: true });
    expect(hidden.phase).toBe('hidden');
    expect(apply(hidden, { type: 'show-due' }).phase).toBe('hidden');

    // A reconnect that happens while hidden must not queue a recovered banner.
    const reconnectedWhileHidden = apply(hidden, { type: 'transport', state: 'connected' });
    expect(reconnectedWhileHidden.phase).toBe('hidden');
    const visible = apply(reconnectedWhileHidden, { type: 'visibility', hidden: false });
    expect(visible.phase).toBe('hidden');
  });

  it('re-applies the grace window when still disconnected on returning visible', () => {
    const hidden = apply(connected(), { type: 'visibility', hidden: true });
    const disconnectedHidden = apply(hidden, { type: 'transport', state: 'reconnecting' });
    expect(disconnectedHidden.phase).toBe('hidden');

    const visible = apply(disconnectedHidden, { type: 'visibility', hidden: false });
    expect(visible.phase).toBe('hidden');
    expect(apply(visible, { type: 'show-due' }).phase).toBe('reconnecting');
  });

  it('restarts the grace window when a recovered banner is interrupted by another drop', () => {
    const shown = apply(connected(), { type: 'transport', state: 'reconnecting' }, { type: 'show-due' });
    const recovered = apply(shown, { type: 'transport', state: 'connected' });
    expect(recovered.phase).toBe('recovered');

    const droppedAgain = apply(recovered, { type: 'transport', state: 'reconnecting' });
    expect(droppedAgain.phase).toBe('hidden');
    expect(apply(droppedAgain, { type: 'show-due' }).phase).toBe('reconnecting');
  });

  it('treats connecting as silent even after a prior visible connection', () => {
    const shown = apply(connected(), { type: 'transport', state: 'reconnecting' }, { type: 'show-due' });
    const connecting = apply(shown, { type: 'transport', state: 'connecting' as RealtimeTransportState });
    expect(connecting.phase).toBe('hidden');
  });
});
