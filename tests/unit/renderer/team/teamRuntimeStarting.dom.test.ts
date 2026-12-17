/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ITeamSlotWork } from '@/common/types/team/teamTypes';
import {
  runtimeStartingConversationIdsKey,
  useRuntimeStartingConversationIds,
} from '@/renderer/pages/team/utils/teamRuntimeStarting';

const work = (overrides: Partial<ITeamSlotWork> = {}): ITeamSlotWork => ({
  slot_id: 'slot-1',
  role: 'teammate',
  state: 'blocked',
  queued_foreground_count: 0,
  queued_background_count: 0,
  active_turn_id: null,
  active_turn_started_at_ms: null,
  active_turn_elapsed_ms: null,
  active_turn_slow: null,
  active_turn_slow_threshold_ms: null,
  blocked_reason: 'runtime_starting',
  team_run_id: null,
  ...overrides,
});

const assistants = [
  { slot_id: 'slot-1', conversation_id: 'conv-1' },
  { slot_id: 'slot-2', conversation_id: 'conv-2' },
];

describe('runtime starting conversation id set stability (BUG-158)', () => {
  it('reuses the same Set reference while the starting content is unchanged', () => {
    const { result, rerender } = renderHook(
      ({ slotWorkBySlot }) => useRuntimeStartingConversationIds(assistants, slotWorkBySlot),
      {
        initialProps: {
          slotWorkBySlot: { 'slot-1': work() } as Record<string, ITeamSlotWork | undefined>,
        },
      }
    );
    const first = result.current;
    expect(Array.from(first)).toEqual(['conv-1']);

    rerender({ slotWorkBySlot: { 'slot-1': work() } });
    expect(result.current).toBe(first);
    expect(runtimeStartingConversationIdsKey(assistants, { 'slot-1': work() })).toBe(
      runtimeStartingConversationIdsKey(assistants, { 'slot-1': work() })
    );
  });

  it('builds a new Set only when the starting membership actually changes', () => {
    const { result, rerender } = renderHook(
      ({ slotWorkBySlot }) => useRuntimeStartingConversationIds(assistants, slotWorkBySlot),
      {
        initialProps: {
          slotWorkBySlot: { 'slot-1': work() } as Record<string, ITeamSlotWork | undefined>,
        },
      }
    );
    const first = result.current;

    rerender({
      slotWorkBySlot: {
        'slot-1': work({ blocked_reason: 'runtime_failed' }),
        'slot-2': work({ slot_id: 'slot-2' }),
      },
    });
    expect(result.current).not.toBe(first);
    expect(Array.from(result.current)).toEqual(['conv-2']);
  });
});
