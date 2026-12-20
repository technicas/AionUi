/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-043: activity-summary mode no longer hides the mirror via a task_plan
 * row (TurnActivityPanel filters task_plan); mirror visibility is governed by
 * whether the in-stream todo card is in view.
 */

import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${Object.values(params).join('/')}` : key),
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

import ConversationPlanBar from '@renderer/pages/conversation/PlanBar/ConversationPlanBar';
import {
  resetTodoStoresForTest,
  setTodoCardVisibility,
} from '@renderer/pages/conversation/Messages/components/TurnTodo/todoStores';

const ENTRIES = [{ content: 'read the readme', status: 'in_progress' }];

const plan = (turnId?: string) => ({
  id: 'plan:turn-a',
  msg_id: 'turn-a',
  conversation_id: 'conv-1',
  type: 'plan',
  position: 'left',
  created_at: 1,
  content: { entries: ENTRIES, turn_id: turnId },
});

const setup = () => {
  latestPlan.mockReturnValue(plan('turn-id-1'));
  runtimeView.mockReturnValue({ isProcessing: true, activeTurnId: 'turn-id-1', hydrated: true });
  return render(<ConversationPlanBar conversation_id='conv-1' />);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetTodoStoresForTest();
});

describe('ConversationPlanBar card-visibility coordination (REQ-043)', () => {
  it('shows the mirror when the in-stream card is not visible', () => {
    setup();
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });

  it('hides the mirror when the in-stream card is visible (regardless of activity summary mode)', () => {
    setTodoCardVisibility('turn-id-1', true);
    const { container } = setup();
    expect(screen.queryByTestId('conversation-plan-bar')).not.toBeInTheDocument();
    expect(container.innerHTML).toBe('');
  });

  it('only reacts to visibility of its own turn', () => {
    setTodoCardVisibility('turn-other', true);
    setup();
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });

  it('shows the mirror again once the card leaves the viewport', () => {
    setTodoCardVisibility('turn-id-1', true);
    const { rerender } = setup();
    expect(screen.queryByTestId('conversation-plan-bar')).not.toBeInTheDocument();

    setTodoCardVisibility('turn-id-1', false);
    rerender(<ConversationPlanBar conversation_id='conv-1' />);
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });
});
