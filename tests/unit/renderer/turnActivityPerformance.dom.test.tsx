/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    database: { getConversationMessage: { invoke: vi.fn() } },
    fs: { getImageBase64: { invoke: vi.fn() } },
  },
}));

import TurnActivityPanel from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityPanel';
import TurnActivityHeader from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityHeader';
import TurnActivityRow from '@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRow';

const makeBlocks = (count: number): TurnActivityBlock[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `perf-block-${index}`,
    seq: index + 1,
    kind: 'status',
    status: 'done',
    title_text: `step-${index} ${'x'.repeat(120)}`,
  }));

const makeActivity = (blocks: TurnActivityBlock[]): TurnActivity => ({
  conversation_id: 'conv-1',
  turn_id: 'turn-perf',
  started_at_ms: 1000,
  status: 'done',
  revision: 1,
  header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: blocks.length },
  blocks,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-16T10:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Turn Activity performance characteristics', () => {
  it('memoizes header/row components for streaming message list updates', () => {
    const memoType = Symbol.for('react.memo');
    expect((TurnActivityHeader as unknown as { $$typeof: symbol }).$$typeof).toBe(memoType);
    expect((TurnActivityRow as unknown as { $$typeof: symbol }).$$typeof).toBe(memoType);
  });

  it('renders a 200-block payload with a bounded DOM window under a generous budget', () => {
    const blocks = makeBlocks(220);
    const started = performance.now();
    render(<TurnActivityPanel id='perf-panel' headerId='perf-header' activity={makeActivity(blocks)} />);
    const elapsed = performance.now() - started;
    const renderedRows = screen.getAllByTestId('turn-activity-row');
    // Windowing keeps the DOM far below the 220-block payload.
    expect(renderedRows.length).toBeGreaterThan(0);
    expect(renderedRows.length).toBeLessThan(80);
    expect(screen.getByTestId('turn-activity-window-bottom')).toBeInTheDocument();
    // Generous budget to avoid CI flakiness while still catching accidental full renders.
    expect(elapsed).toBeLessThan(5000);
  });
});
