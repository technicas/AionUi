/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-043: the plan bar is now the `bar` variant of TurnTodoView and renders
 * only while the plan's own turn is still running AND the in-stream todo card
 * is out of view (no visibility signal → fallback to showing the bar).
 */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (!params) return key;
      const values = Object.entries(params)
        .filter(([name]) => name !== 'defaultValue')
        .map(([, value]) => value);
      return values.length ? `${key}:${values.join('/')}` : key;
    },
  }),
}));

const latestPlan = vi.fn();
const runtimeView = vi.fn();

vi.mock('@renderer/pages/conversation/PlanBar/useLatestPlan', () => ({
  __esModule: true,
  useLatestPlan: () => latestPlan(),
  selectLatestPlan: () => undefined,
}));

vi.mock('@renderer/pages/conversation/runtime/useConversationRuntimeView', () => ({
  __esModule: true,
  useConversationRuntimeView: () => runtimeView(),
}));

import { getChatSurfaceWidthClass } from '@renderer/pages/conversation/utils/chatSurfaceWidth';
import ConversationPlanBar from '@renderer/pages/conversation/PlanBar/ConversationPlanBar';
import {
  resetTodoStoresForTest,
  setTodoCardVisibility,
} from '@renderer/pages/conversation/Messages/components/TurnTodo/todoStores';

const ENTRIES = [
  { content: 'read the readme', status: 'completed' },
  { content: 'count the files', status: 'in_progress' },
  { content: 'summarize', status: 'pending' },
];

const plan = (turnId?: string) => ({
  id: 'plan:turn-a',
  msg_id: 'turn-a',
  conversation_id: 'conv-1',
  type: 'plan',
  position: 'left',
  created_at: 1,
  content: { entries: ENTRIES, turn_id: turnId },
});

const setup = (opts: { plan?: unknown; isProcessing?: boolean; activeTurnId?: string | null }) => {
  latestPlan.mockReturnValue(opts.plan);
  runtimeView.mockReturnValue({
    isProcessing: opts.isProcessing ?? false,
    activeTurnId: opts.activeTurnId ?? null,
    hydrated: true,
  });
  return render(<ConversationPlanBar conversation_id='conv-1' />);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetTodoStoresForTest();
});

describe('ConversationPlanBar', () => {
  it('renders the todo bar while its own turn is running and the card is not visible', () => {
    setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(screen.getByTestId('turn-todo').getAttribute('data-variant')).toBe('bar');
    expect(screen.getByText('conversation.todo.title')).toBeTruthy();
    expect(screen.getByText('conversation.planBar.progress:1/3')).toBeTruthy();
  });

  it('renders nothing once the turn has ended', () => {
    const { container } = setup({ plan: plan('turn-id-1'), isProcessing: false, activeTurnId: null });
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing for a plan belonging to a previous turn', () => {
    const { container } = setup({ plan: plan('turn-id-OLD'), isProcessing: true, activeTurnId: 'turn-id-NEW' });
    expect(container.innerHTML).toBe('');
  });

  it('falls back to the isProcessing check when the plan carries no turn_id', () => {
    setup({ plan: plan(undefined), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(screen.getByTestId('turn-todo')).toBeTruthy();
  });

  it('renders nothing when there is no plan at all', () => {
    const { container } = setup({ plan: undefined, isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(container.innerHTML).toBe('');
  });

  it('hides the mirror while the in-stream todo card is visible and shows it again when the card leaves view', () => {
    const first = setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(screen.getByTestId('conversation-plan-bar')).toBeTruthy();
    first.unmount();

    setTodoCardVisibility('turn-id-1', true);
    const { container, rerender } = setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(container.innerHTML).toBe('');

    setTodoCardVisibility('turn-id-1', false);
    rerender(<ConversationPlanBar conversation_id='conv-1' />);
    expect(screen.getByTestId('conversation-plan-bar')).toBeTruthy();
  });

  it('uses the same width class as the send box so the bar does not overhang it', () => {
    // The bar sits directly above the send box. Both must share
    // `.chat-surface-fluid`, which reserves side gutters once the container is
    // wide enough — a full-bleed bar visibly overhangs the send box.
    const { container } = setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    const bar = container.querySelector('[data-testid="conversation-plan-bar"]');
    expect(bar?.className).toContain(getChatSurfaceWidthClass());
  });

  it('keeps horizontal padding off the root so it does not overhang the send box', () => {
    // `.chat-surface-fluid` sets a computed `width`; the root resolves as
    // content-box, so padding there is ADDED on top. Measured live: the bar came
    // out 663px against the send box group's 647px — overhanging by exactly
    // 2x8px. The inset belongs on the children.
    const { container } = setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    const bar = container.querySelector('[data-testid="conversation-plan-bar"]') as HTMLElement;
    expect(bar.className).toContain('chat-surface-fluid');
    expect(bar.className).not.toMatch(/(^|\s)-?p[xlre]-/);
  });

  it('renders the bar list inside the scroll container capped by the bar CSS', () => {
    // The bar variant always wraps its list in `turn-todo-scroll`
    // (`.todo[data-variant='bar'] .scroll { max-height: min(22vh, 180px) }`),
    // keeping the viewport-relative cap rather than a fixed pixel height.
    setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(screen.getByTestId('turn-todo-scroll')).toBeTruthy();
  });

  it('is expanded by default so the live progress is visible without a click', () => {
    setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    for (const entry of ENTRIES) {
      expect(screen.getByText(entry.content)).toBeTruthy();
    }
  });

  it('collapses to the header on click and keeps the progress label', () => {
    setup({ plan: plan('turn-id-1'), isProcessing: true, activeTurnId: 'turn-id-1' });
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(false);
    fireEvent.click(screen.getByTestId('turn-todo-toggle'));

    // The list stays in the DOM for aria-controls but is hidden from layout/AT.
    expect(screen.getByTestId('turn-todo-list-wrap').hasAttribute('hidden')).toBe(true);
    expect(screen.getByText('conversation.planBar.progress:1/3')).toBeTruthy();
    expect(screen.getByTestId('turn-todo-toggle').getAttribute('aria-expanded')).toBe('false');
  });
});
