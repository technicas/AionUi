/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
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
const sessionDisplayMode = vi.fn();
const turnActivities = vi.fn();

vi.mock('@renderer/pages/conversation/PlanBar/useLatestPlan', () => ({
  __esModule: true,
  useLatestPlan: () => latestPlan(),
  selectLatestPlan: () => undefined,
}));

vi.mock('@renderer/pages/conversation/runtime/useConversationRuntimeView', () => ({
  __esModule: true,
  useConversationRuntimeView: () => runtimeView(),
}));

vi.mock('@/renderer/hooks/chat/useSessionDisplayMode', () => ({
  normalizeSessionDisplayMode: (value: unknown) => (value === 'activity' ? 'activity' : 'classic'),
  resolveSessionDisplayMode: (value: unknown) => (value === 'activity' ? 'activity' : 'classic'),
  useSessionDisplayMode: () => [sessionDisplayMode()],
}));

vi.mock('@renderer/pages/conversation/Messages/hooks/useTurnActivities', () => ({
  useTurnActivities: () => ({ activities: turnActivities(), activityList: [], getTurnActivities: async () => [] }),
}));

import ConversationPlanBar from '@renderer/pages/conversation/PlanBar/ConversationPlanBar';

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

const setup = (opts: { mode?: 'classic' | 'activity'; activities?: Record<string, unknown> }) => {
  latestPlan.mockReturnValue(plan('turn-id-1'));
  runtimeView.mockReturnValue({ isProcessing: true, activeTurnId: 'turn-id-1', hydrated: true });
  sessionDisplayMode.mockReturnValue(opts.mode ?? 'classic');
  turnActivities.mockReturnValue(opts.activities ?? {});
  return render(<ConversationPlanBar conversation_id='conv-1' />);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ConversationPlanBar activity-summary coordination (M5)', () => {
  const coveringActivities = {
    'turn-id-1': {
      conversation_id: 'conv-1',
      turn_id: 'turn-id-1',
      status: 'running',
      revision: 1,
      header: { title_kind: 'Plan', step_count: 1 },
      blocks: [{ id: 'plan:turn-a', seq: 1, kind: 'task_plan', detail_ref: { message_id: 'plan:turn-a' } }],
    },
  };

  it('keeps the plan bar in classic mode even when an activity carries task_plan', () => {
    setup({ mode: 'classic', activities: coveringActivities });
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });

  it('hides the plan bar in activity mode when task_plan covers the plan', () => {
    const { container } = setup({ mode: 'activity', activities: coveringActivities });
    expect(screen.queryByTestId('conversation-plan-bar')).not.toBeInTheDocument();
    expect(container.innerHTML).toBe('');
  });

  it('keeps the plan bar in activity mode when no activity covers the plan yet', () => {
    setup({ mode: 'activity', activities: {} });
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });

  it('keeps the plan bar when the task_plan belongs to an unrelated plan', () => {
    setup({
      mode: 'activity',
      activities: {
        'turn-other': {
          conversation_id: 'conv-1',
          turn_id: 'turn-other',
          status: 'running',
          revision: 1,
          header: { title_kind: 'Plan', step_count: 1 },
          blocks: [{ id: 'plan:turn-other', seq: 1, kind: 'task_plan', detail_ref: { message_id: 'plan:turn-other' } }],
        },
      },
    });
    expect(screen.getByTestId('conversation-plan-bar')).toBeInTheDocument();
  });
});
