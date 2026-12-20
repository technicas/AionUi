/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { normalizeTodoEntries, planKey } from '@/common/chat/todo';
import { getChatSurfaceWidthClass } from '@renderer/pages/conversation/utils/chatSurfaceWidth';
import { useConversationRuntimeView } from '@renderer/pages/conversation/runtime/useConversationRuntimeView';
import TurnTodoView from '@renderer/pages/conversation/Messages/components/TurnTodo/TurnTodoView';
import { useTodoCardVisible } from '@renderer/pages/conversation/Messages/components/TurnTodo/todoStores';
import React, { useMemo } from 'react';
import { useLatestPlan } from './useLatestPlan';

/**
 * REQ-043 mirror bar: the same TurnTodoView (`bar` variant) pinned above the
 * send box. It renders ONLY while the turn is running, the plan belongs to the
 * active turn and the in-stream todo card is out of view. When the card is
 * visible (or no card is registered yet — no IntersectionObserver support)
 * behaviour falls back to showing the bar.
 */
const ConversationPlanBar: React.FC<{ conversation_id: string }> = ({ conversation_id }) => {
  const plan = useLatestPlan();
  const { isProcessing, activeTurnId } = useConversationRuntimeView(conversation_id);
  const entries = useMemo(() => normalizeTodoEntries(plan), [plan]);
  const uid = plan ? planKey(plan) : '';
  const cardVisible = useTodoCardVisible(uid);

  if (!plan || entries.length === 0 || !isProcessing) return null;
  // A plan whose turn already ended must not hang over the next turn. Rows
  // written before turn_id existed degrade to the isProcessing check alone.
  if (plan.content.turn_id && plan.content.turn_id !== activeTurnId) return null;
  if (cardVisible) return null;

  return (
    // Same width class the send box and message rows use: the bar sits directly
    // above the send box, so a full-bleed bar would visibly overhang it once the
    // container is wide enough for `.chat-surface-fluid` to reserve gutters.
    <div
      data-testid='conversation-plan-bar'
      // No horizontal padding on the root: `.chat-surface-fluid` sets a computed
      // `width`, and with content-box that padding is ADDED on top — measured
      // 663px against the send box group's 647px, i.e. the bar overhung it by
      // exactly 2x8px. The inset lives on the children instead, which is also
      // how CommandQueuePanel and ThoughtDisplay do it in this same stack.
      className={`${getChatSurfaceWidthClass()} shrink-0 border-t border-solid border-3 border-s-0 border-e-0 border-b-0 py-6px`}
    >
      <TurnTodoView entries={entries} running variant='bar' uid={uid} />
    </div>
  );
};

export default ConversationPlanBar;
