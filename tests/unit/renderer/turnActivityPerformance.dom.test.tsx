/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnActivity, TurnActivityBlock } from '@/common/chat/turnActivity';

const rowRenderState = vi.hoisted(() => ({
  total: 0,
  byId: new Map<string, number>(),
  callbacks: new Map<string, (blockId: string, open: boolean) => void>(),
  propsById: new Map<string, Record<string, unknown>>(),
}));

const resetRowRenderState = () => {
  rowRenderState.total = 0;
  rowRenderState.byId.clear();
  rowRenderState.callbacks.clear();
  rowRenderState.propsById.clear();
};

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

vi.mock('@/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRow', async () => {
  const ReactModule = await import('react');
  type RowProps = {
    block: TurnActivityBlock;
    expanded?: boolean;
    onExpandedChange?: (blockId: string, open: boolean) => void;
  };
  const MockRow = ReactModule.memo((props: RowProps) => {
    const { block, expanded, onExpandedChange } = props;
    rowRenderState.total += 1;
    rowRenderState.byId.set(block.id, (rowRenderState.byId.get(block.id) ?? 0) + 1);
    if (onExpandedChange) rowRenderState.callbacks.set(block.id, onExpandedChange);
    rowRenderState.propsById.set(block.id, { ...props });
    return ReactModule.createElement('div', {
      role: 'listitem',
      'data-testid': 'mock-activity-row',
      'data-block-id': block.id,
      'data-expanded': expanded ? 'true' : 'false',
    });
  });
  return { __esModule: true, default: MockRow };
});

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
  resetRowRenderState();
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

  it('keeps Row props stable: expanding one row re-renders only that row (memo effective)', () => {
    const blocks = makeBlocks(60);
    render(<TurnActivityPanel id='memo-panel' headerId='memo-header' activity={makeActivity(blocks)} />);
    expect(rowRenderState.total).toBe(60);
    const stableCallback = rowRenderState.callbacks.get('perf-block-0');
    expect(stableCallback).toBeTypeOf('function');
    // Every row receives the same stable callback reference.
    for (const callback of rowRenderState.callbacks.values()) {
      expect(callback).toBe(stableCallback);
    }

    act(() => {
      stableCallback?.('perf-block-0', true);
    });
    // Only the expanded row re-renders; other 59 memoized rows are skipped.
    expect(rowRenderState.byId.get('perf-block-0')).toBe(2);
    expect(rowRenderState.byId.get('perf-block-1')).toBe(1);
    expect(rowRenderState.byId.get('perf-block-59')).toBe(1);
    expect(rowRenderState.total).toBe(61);
    expect(rowRenderState.propsById.get('perf-block-0')?.expanded).toBe(true);
    expect(rowRenderState.propsById.get('perf-block-1')?.expanded).toBe(false);
  });

  it('renders a 220-block payload as a trimmed natural list with only the latest 60 rows under a generous budget', () => {
    const blocks = makeBlocks(220);
    const started = performance.now();
    const rendered = render(
      <TurnActivityPanel id='perf-panel' headerId='perf-header' activity={makeActivity(blocks)} />
    );
    const elapsed = performance.now() - started;
    const renderedRows = screen.getAllByTestId('mock-activity-row');
    // Trimmed tail keeps the DOM far below the 220-block payload.
    expect(renderedRows).toHaveLength(60);
    expect(rowRenderState.total).toBe(60);
    expect(renderedRows[0].getAttribute('data-block-id')).toBe('perf-block-160');
    expect(renderedRows[renderedRows.length - 1].getAttribute('data-block-id')).toBe('perf-block-219');
    const list = rendered.container.querySelector('[data-testid="turn-activity-list"]') as HTMLElement;
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.getAttribute('data-trimmed')).toBe('true');
    expect(list.hasAttribute('data-window-start')).toBe(false);
    expect(list.hasAttribute('data-window-end')).toBe(false);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    // Generous budget to avoid CI flakiness while still catching accidental full renders.
    expect(elapsed).toBeLessThan(5000);
  });

  it('renders a 503-block payload with only the latest 60 rows mounted', () => {
    const blocks = makeBlocks(503);
    const started = performance.now();
    const rendered = render(
      <TurnActivityPanel id='perf-panel-503' headerId='perf-header-503' activity={makeActivity(blocks)} />
    );
    const elapsed = performance.now() - started;
    const renderedRows = screen.getAllByTestId('mock-activity-row');
    expect(renderedRows).toHaveLength(60);
    expect(rowRenderState.total).toBe(60);
    expect(renderedRows[0].getAttribute('data-block-id')).toBe('perf-block-443');
    expect(renderedRows[renderedRows.length - 1].getAttribute('data-block-id')).toBe('perf-block-502');
    const list = rendered.container.querySelector('[data-testid="turn-activity-list"]') as HTMLElement;
    expect(list.getAttribute('data-scroll-mode')).toBe('natural');
    expect(list.getAttribute('data-trimmed')).toBe('true');
    expect(list.hasAttribute('data-window-start')).toBe(false);
    expect(list.hasAttribute('data-window-end')).toBe(false);
    expect(screen.getByTestId('turn-activity-show-earlier')).toHaveTextContent('Show 60 earlier steps');
    expect(elapsed).toBeLessThan(5000);
  });
});
