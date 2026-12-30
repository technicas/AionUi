/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IConversationArtifact } from '@/common/adapter/ipcBridge';
import type {
  IFileChangeSummary,
  IMessageAcpToolCall,
  IMessagePlan,
  IMessageToolCall,
  IMessageToolGroup,
  TMessage,
} from '@/common/chat/chatLib';
import { extractFileChanges } from '@/common/chat/fileChanges';
import FileChangeCard from './FileChangeCard';
import type { TurnActivity } from '@/common/chat/turnActivity';
import { collectTruncatedActivityTails, coveredLegacyMessageIds } from '@/common/chat/turnActivity';
import { normalizeTodoEntries, planKey } from '@/common/chat/todo';
import { useSessionDisplayMode, resolveSessionDisplayMode } from '@/renderer/hooks/chat/useSessionDisplayMode';
import { useConversationContextSafe } from '@/renderer/hooks/context/ConversationContext';
import { useConversationRuntimeView } from '@/renderer/pages/conversation/runtime/useConversationRuntimeView';
import { getChatSurfaceWidthClass } from '@/renderer/pages/conversation/utils/chatSurfaceWidth';
import { iconColors } from '@/renderer/styles/colors';
import {
  CHAT_MESSAGE_JUMP_EVENT,
  CHAT_PIN_BOTTOM_EVENT,
  type ChatMessageJumpDetail,
  type ChatPinBottomDetail,
} from '@/renderer/utils/chat/chatMinimapEvents';
import { collectAiCopyRows, type TurnCopyItem } from '@/renderer/utils/chat/turnCopy';
import { Image } from '@arco-design/web-react';
import { Down, Info } from '@icon-park/react';
import MessageAcpPermission from '@renderer/pages/conversation/Messages/acp/MessageAcpPermission';
import MessageQuestion from './MessageQuestion';
import MessagePlanApproval from './MessagePlanApproval';
import MessageElicitation from './MessageElicitation';
import MessagePermission from './components/MessagePermission';
import MessageAcpTerminalOutput from '@renderer/pages/conversation/Messages/acp/MessageAcpTerminalOutput';
import MessageAcpToolCall from '@renderer/pages/conversation/Messages/acp/MessageAcpToolCall';
import classNames from 'classnames';
import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { uuid } from '@renderer/utils/common';
import './messages.css';
import HOC from '@renderer/utils/ui/HOC';
import type { FileChangeInfo } from './MessageFileChanges';
import MessageFileChanges, { parseDiff } from './MessageFileChanges';
import { useConversationArtifacts } from './artifacts';
import { MessageAnchorRail } from './anchorRail';
import {
  useLoadAnchorMessageWindow,
  useLoadPreviousMessagePage,
  useMessageList,
  useMessageListLoading,
  useMessagePaginationState,
} from './hooks';
import { useTurnActivities } from './hooks/useTurnActivities';
import TurnActivityView from './components/TurnActivity/TurnActivityView';
import SubagentLiveAnnouncer from './components/TurnActivity/SubagentLiveAnnouncer';
import {
  TurnActivityOuterScrollContext,
  TurnActivityScrollAnchorContext,
} from './components/TurnActivity/TurnActivityScrollAnchorContext';
import TurnTodoView from './components/TurnTodo/TurnTodoView';
import MessageAgentStatus from './components/MessageAgentStatus';
import MessageTips from './components/MessageTips';
import MessageToolCall from './components/MessageToolCall';
import MessageToolGroup from './components/MessageToolGroup';
import MessageToolGroupSummary from './components/MessageToolGroupSummary';
import MessageCronTrigger from './components/MessageCronTrigger';
import MessageSkillSuggest from './components/MessageSkillSuggest';
import MessageText from './components/MessageText';
import TeammateFoldToolbar from './components/TeammateFoldToolbar';
import { collectFoldableTeammateIds, teammateFoldBodyId, type TeammateFoldCandidate } from './utils/teammateFold';
import MessageThinking from './components/MessageThinking';
import type { WriteFileResult } from './types';
import { useAutoScroll } from './useAutoScroll';
import { normalizeTimelineSenderGroups } from '@/renderer/pages/team/utils/teamTimelineGrouping';
import SelectionReplyButton from './components/SelectionReplyButton';
import { PreviewImageIndexProvider } from './components/previewImageIndex';

type IMessageVO =
  | TMessage
  | { type: 'file_summary'; id: string; diffs: FileChangeInfo[]; sourceMessageIds: string[]; created_at: number }
  | {
      type: 'tool_summary';
      id: string;
      messages: Array<IMessageToolGroup | IMessageAcpToolCall | IMessageToolCall>;
      sourceMessageIds: string[];
      created_at: number;
    }
  | { type: 'turn_activity'; id: string; activity: TurnActivity; created_at: number }
  | { type: 'turn_todo'; id: string; plan: IMessagePlan; created_at: number }
  | {
      type: 'file_changes';
      id: string;
      summary: IFileChangeSummary;
      tool?: string;
      sourceMessageId: string;
      created_at: number;
    }
  | {
      type: 'turn_activity_tail';
      id: string;
      activity: TurnActivity;
      count: number;
      showNote: boolean;
      items: IMessageVO[];
      created_at: number;
    };
type IArtifactVO = { type: 'artifact'; id: string; artifact: IConversationArtifact; created_at: number };
type IProcessedItem = IMessageVO | IArtifactVO;

type CompactAcpToolCallContent = IMessageAcpToolCall['content'] & {
  _compact?: {
    truncated?: boolean;
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasRenderableAcpDiff = (message: IMessageAcpToolCall): boolean => {
  const content = message.content as CompactAcpToolCallContent | undefined;
  if (!content?.update) return false;

  // Compact history may truncate either side of a diff, making its line counts unreliable.
  if (content._compact?.truncated === true) return false;

  const updateContent: unknown = content.update.content;
  if (!Array.isArray(updateContent)) return false;

  const contentItems = updateContent.filter(isRecord);
  if (contentItems.length !== updateContent.length) return false;

  const diffItems = contentItems.filter((item) => item.type === 'diff');
  return (
    diffItems.length > 0 &&
    diffItems.every(
      (item) =>
        typeof item.path === 'string' &&
        item.path.trim().length > 0 &&
        (typeof item.old_text === 'string' || typeof item.new_text === 'string')
    )
  );
};

const isWriteFileResult = (value: unknown): value is WriteFileResult =>
  isRecord(value) &&
  'file_diff' in value &&
  typeof value.file_diff === 'string' &&
  value.file_diff.length > 0 &&
  'file_name' in value &&
  typeof value.file_name === 'string';

type ConversationLocationState = {
  targetMessageId?: string;
  fromConversationSearch?: boolean;
};

const getProcessedItemSourceMessageIds = (item: IProcessedItem): string[] => {
  if ('type' in item && item.type === 'turn_todo') {
    return [];
  }
  if ('type' in item && item.type === 'turn_activity_tail') {
    return item.items.flatMap((child) => getProcessedItemSourceMessageIds(child));
  }
  if ('type' in item && item.type === 'artifact') {
    return [item.id];
  }
  if ('type' in item && item.type === 'tool_summary') {
    return item.sourceMessageIds;
  }
  if ('type' in item && item.type === 'file_summary') {
    return item.sourceMessageIds;
  }
  if ('type' in item && item.type === 'file_changes') {
    // Derived card: never attributed to a source message, so the BUG-163
    // truncated-tail grouping never swallows it under the activity panel.
    return [];
  }
  return 'id' in item ? [item.id] : [];
};

const matchesTargetMessage = (item: IProcessedItem, targetMessageId?: string): boolean => {
  if (!targetMessageId) {
    return false;
  }
  return getProcessedItemSourceMessageIds(item).includes(targetMessageId);
};

const getProcessedItemAnchorId = (item: IProcessedItem): string => {
  const sourceIds = getProcessedItemSourceMessageIds(item);
  return sourceIds[0] || ('id' in item ? item.id : uuid());
};

const getProcessedItemCreatedAt = (item: IProcessedItem): number => {
  if ('type' in item && ['file_summary', 'tool_summary', 'artifact'].includes(item.type)) {
    return item.created_at;
  }
  return item.created_at ?? 0;
};

const highlightStyle: React.CSSProperties = {
  backgroundColor: 'var(--color-aou-1)',
  boxShadow: '0 0 0 1px var(--color-aou-6-brand) inset',
  borderRadius: '12px',
};

const getUnhandledMessageType = (_message: never): string => 'unknown';

// Image preview context
export const ImagePreviewContext = createContext<{ inPreviewGroup: boolean }>({ inPreviewGroup: false });

const MessageListSkeleton: React.FC<{ rowWidthClass: string }> = ({ rowWidthClass }) => {
  const rows = [
    { align: 'left', bubbleWidth: '100%', lines: [72, 58, 64] },
    { align: 'right', bubbleWidth: '82%', lines: [54, 48] },
    { align: 'left', bubbleWidth: '100%', lines: [68, 76, 44] },
    { align: 'left', bubbleWidth: '100%', lines: [46, 52] },
    { align: 'right', bubbleWidth: '78%', lines: [60, 42, 36] },
    { align: 'left', bubbleWidth: '100%', lines: [74, 62] },
    { align: 'right', bubbleWidth: '84%', lines: [52, 66] },
    { align: 'left', bubbleWidth: '100%', lines: [64, 56, 40] },
    { align: 'right', bubbleWidth: '80%', lines: [58, 46] },
  ] as const;

  return (
    <div
      className='flex-1 h-full overflow-y-auto pb-10px box-border'
      data-testid='message-list-skeleton'
      style={{ minHeight: '100%' }}
    >
      <div className='min-h-full flex flex-col justify-between py-10px box-border'>
        {rows.map((row, index) => (
          <div
            key={index}
            className={classNames(`${rowWidthClass} min-w-0 flex items-start message-item px-8px m-t-10px`, {
              'justify-start': row.align === 'left',
              'justify-end': row.align === 'right',
            })}
          >
            <div
              className='flex-none min-w-0 rd-16px p-14px'
              style={{
                width: row.bubbleWidth,
                maxWidth: '100%',
                background: 'var(--color-fill-1)',
                border: '1px solid var(--color-border-2)',
              }}
            >
              <div className='flex flex-col gap-10px'>
                {row.lines.map((width, lineIndex) => (
                  <div
                    key={lineIndex}
                    className='h-12px rd-999px'
                    style={{
                      width: `${width}%`,
                      background:
                        'linear-gradient(90deg, var(--color-fill-2) 0%, var(--color-fill-3) 50%, var(--color-fill-2) 100%)',
                      backgroundSize: '200% 100%',
                      animation: 'message-list-skeleton-shimmer 1.4s ease-in-out infinite',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <style>{`
        @keyframes message-list-skeleton-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  );
};

const MessageItem: React.FC<{
  message: TMessage;
  highlighted?: boolean;
  rowWidthClass: string;
  showCopyRow?: boolean;
  isLastMessage?: boolean;
  hasForkAnchor?: boolean;
  turnTexts?: string[];
  foldOpen?: boolean;
  onFoldToggle?: (id: string) => void;
}> = React.memo(
  HOC((props) => {
    const { message, highlighted, rowWidthClass } = props as {
      message: TMessage;
      highlighted?: boolean;
      rowWidthClass: string;
    };
    return (
      <div
        id={`message-${message.id}`}
        data-testid={`message-${message.type}-${message.position}`}
        data-message-type={message.type}
        data-message-position={message.position}
        className={classNames(
          `${rowWidthClass} min-w-0 flex items-start message-item [&>div]:max-w-full px-8px m-t-10px`,
          message.type,
          {
            'justify-center': message.position === 'center',
            'justify-end': message.position === 'right',
            'justify-start': message.position === 'left',
          }
        )}
        style={highlighted ? highlightStyle : undefined}
      >
        {props.children}
      </div>
    );
  })(
    ({
      message,
      showCopyRow,
      isLastMessage,
      hasForkAnchor,
      turnTexts,
      foldOpen,
      onFoldToggle,
    }: {
      message: TMessage;
      highlighted?: boolean;
      rowWidthClass: string;
      showCopyRow?: boolean;
      isLastMessage?: boolean;
      hasForkAnchor?: boolean;
      turnTexts?: string[];
      foldOpen?: boolean;
      onFoldToggle?: (id: string) => void;
    }) => {
      const { t } = useTranslation();
      switch (message.type) {
        case 'text':
          return (
            <MessageText
              message={message}
              showCopyRow={showCopyRow}
              isLastMessage={isLastMessage}
              hasForkAnchor={hasForkAnchor}
              turnTexts={turnTexts}
              foldOpen={foldOpen}
              onFoldToggle={onFoldToggle}
            ></MessageText>
          );
        case 'tips':
          return <MessageTips message={message}></MessageTips>;
        case 'tool_call':
          return <MessageToolCall message={message}></MessageToolCall>;
        case 'tool_group':
          return <MessageToolGroup message={message}></MessageToolGroup>;
        case 'agent_status':
          return <MessageAgentStatus message={message}></MessageAgentStatus>;
        case 'permission':
          return <MessagePermission message={message}></MessagePermission>;
        case 'acp_permission':
          return <MessageAcpPermission message={message}></MessageAcpPermission>;
        case 'ask':
          return <MessageQuestion message={message}></MessageQuestion>;
        case 'plan_approval':
          return <MessagePlanApproval message={message}></MessagePlanApproval>;
        case 'elicitation':
          return <MessageElicitation message={message}></MessageElicitation>;
        case 'acp_tool_call':
          return <MessageAcpToolCall message={message}></MessageAcpToolCall>;
        case 'acp_terminal_output':
          return <MessageAcpTerminalOutput message={message}></MessageAcpTerminalOutput>;
        case 'thinking':
          return <MessageThinking message={message}></MessageThinking>;
        // Both are filtered out of `processedList` above and never reach this
        // switch. These arms exist only to keep the `default` branch's
        // exhaustiveness check (`getUnhandledMessageType`) satisfied — a plan
        // renders in ConversationPlanBar, not as a stream row.
        case 'available_commands':
        case 'reply_suggestion':
        case 'plan':
          return null;
        default:
          return <div>{t('messages.unknownMessageType', { type: getUnhandledMessageType(message) })}</div>;
      }
    }
  ),
  (prev, next) =>
    prev.message.id === next.message.id &&
    prev.message.content === next.message.content &&
    prev.message.position === next.message.position &&
    prev.message.type === next.message.type &&
    prev.highlighted === next.highlighted &&
    prev.rowWidthClass === next.rowWidthClass &&
    prev.showCopyRow === next.showCopyRow &&
    prev.isLastMessage === next.isLastMessage &&
    prev.hasForkAnchor === next.hasForkAnchor &&
    prev.foldOpen === next.foldOpen &&
    prev.onFoldToggle === next.onFoldToggle &&
    // Compare by content: the map is rebuilt per render, so reference equality
    // would defeat the memo for the one row that carries the copy button.
    (prev.turnTexts === next.turnTexts ||
      (prev.turnTexts?.length === next.turnTexts?.length &&
        (prev.turnTexts ?? []).every((segment, i) => segment === next.turnTexts?.[i])))
);

const lastRealMessageId = (items: IProcessedItem[]): string | undefined => {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if ('type' in item && item.type === 'turn_activity_tail') {
      const nested = lastRealMessageId(item.items);
      if (nested) return nested;
      continue;
    }
    if (
      'type' in item &&
      (item.type === 'file_summary' ||
        item.type === 'file_changes' ||
        item.type === 'tool_summary' ||
        item.type === 'artifact' ||
        item.type === 'turn_activity' ||
        item.type === 'turn_todo')
    ) {
      continue;
    }
    return (item as TMessage).id;
  }
  return undefined;
};

const MessageList: React.FC<{ className?: string; emptySlot?: React.ReactNode; trailingSlot?: React.ReactNode }> = ({
  emptySlot,
  trailingSlot,
}) => {
  const list = useMessageList();
  const isMessageListLoading = useMessageListLoading();
  const pagination = useMessagePaginationState();
  const artifacts = useConversationArtifacts();
  const conversationContext = useConversationContextSafe();
  const rowWidthClass = getChatSurfaceWidthClass();
  const loadPreviousMessagePage = useLoadPreviousMessagePage(conversationContext?.conversation_id);
  const loadAnchorMessageWindow = useLoadAnchorMessageWindow(conversationContext?.conversation_id);
  // While the agent is still streaming, the in-progress turn's last text keeps
  // moving down, so we defer its copy/timestamp row until the turn finishes to
  // avoid the row flashing in and the layout reflowing mid-stream.
  const { isProcessing, activeTurnId } = useConversationRuntimeView(conversationContext?.conversation_id ?? '');
  const { t } = useTranslation();
  const location = useLocation();
  const locationState = (location.state || {}) as ConversationLocationState;
  const targetMessageId = locationState.targetMessageId;
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | undefined>();
  const handledTargetKeyRef = useRef<string>('');
  const loadingTargetKeyRef = useRef<string>('');
  const scrollerElementRef = useRef<HTMLDivElement | null>(null);
  const contentElementRef = useRef<HTMLDivElement | null>(null);

  const [sessionDisplayMode] = useSessionDisplayMode();
  const activityMode = resolveSessionDisplayMode(sessionDisplayMode) === 'activity';
  const conversationId = conversationContext?.conversation_id;
  const { activities: turnActivityMap, loadMore: loadMoreTurnActivities } = useTurnActivities(conversationId, {
    enabled: activityMode,
  });

  // Pre-process message list to group tool outputs into summary cards
  const processedList = useMemo(() => {
    const result: Array<IMessageVO> = [];
    let diffsChanges: FileChangeInfo[] = [];
    let diffsSourceMessageIds: string[] = [];
    let toolList: Array<IMessageToolGroup | IMessageAcpToolCall | IMessageToolCall> = [];
    let toolSourceMessageIds: string[] = [];

    const pushFileDiffChanges = (changes: FileChangeInfo, sourceMessageId: string, created_at: number) => {
      if (!diffsChanges.length) {
        diffsSourceMessageIds = [];
        result.push({
          type: 'file_summary',
          id: `summary-${sourceMessageId}`,
          diffs: diffsChanges,
          sourceMessageIds: diffsSourceMessageIds,
          created_at,
        });
      }
      diffsChanges.push(changes);
      diffsSourceMessageIds.push(sourceMessageId);
      toolList = [];
      toolSourceMessageIds = [];
    };
    const pushToolList = (message: IMessageToolGroup | IMessageAcpToolCall | IMessageToolCall) => {
      if (!toolList.length) {
        toolSourceMessageIds = [];
        result.push({
          type: 'tool_summary',
          id: `tool-summary-${message.id}`,
          messages: toolList,
          sourceMessageIds: toolSourceMessageIds,
          created_at: message.created_at ?? 0,
        });
      }
      toolList.push(message);
      toolSourceMessageIds.push(message.id);
      diffsChanges = [];
      diffsSourceMessageIds = [];
    };
    const pushStandaloneMessage = (message: TMessage) => {
      toolList = [];
      toolSourceMessageIds = [];
      diffsChanges = [];
      diffsSourceMessageIds = [];
      result.push(message);
    };

    const activityList = activityMode ? Object.values(turnActivityMap) : [];
    const coveredIds = new Set<string>();
    const activitiesByAnchor = new Map<string, TurnActivity[]>();
    const unplacedActivities: TurnActivity[] = [];
    const truncatedTails = activityMode ? collectTruncatedActivityTails(activityList, list) : [];
    const tailOwnerByMessageId = new Map<string, TurnActivity>();
    const tailCountByTurnId = new Map<string, number>();
    for (const tail of truncatedTails) {
      for (const id of tail.messageIds) tailOwnerByMessageId.set(id, tail.activity);
      tailCountByTurnId.set(tail.activity.turn_id, tail.messageIds.size);
    }
    if (activityList.length > 0) {
      const messageIds = new Set(list.map((message) => message.id));
      for (const activity of activityList) {
        const covered = coveredLegacyMessageIds(activity, list);
        for (const id of covered) coveredIds.add(id);
        let anchorId: string | undefined;
        for (const message of list) {
          if (covered.has(message.id)) {
            anchorId = message.id;
            break;
          }
        }
        if (!anchorId && activity.assistant_msg_id && messageIds.has(activity.assistant_msg_id)) {
          anchorId = activity.assistant_msg_id;
        }
        if (!anchorId) {
          const match = list.find(
            (message) => message.backend_turn_id === activity.turn_id || message.msg_id === activity.turn_id
          );
          if (match) anchorId = match.id;
        }
        if (anchorId) {
          const bucket = activitiesByAnchor.get(anchorId) ?? [];
          bucket.push(activity);
          activitiesByAnchor.set(anchorId, bucket);
        } else {
          unplacedActivities.push(activity);
        }
      }
    }
    const createActivityItem = (activity: TurnActivity, createdAt: number): IMessageVO => ({
      type: 'turn_activity',
      id: `turn-activity:${activity.turn_id}`,
      activity,
      created_at: createdAt,
    });

    // REQ-043: collect the latest plan snapshot per turn and anchor each todo
    // card to the first message of its turn (falling back to the plan row).
    const plansByTurn = new Map<string, IMessagePlan>();
    for (const message of list) {
      if (message.type !== 'plan' || !message.content?.entries) continue;
      if (normalizeTodoEntries(message).length === 0) continue;
      const key = planKey(message);
      const previous = plansByTurn.get(key);
      if (!previous || (message.created_at ?? 0) >= (previous.created_at ?? 0)) {
        plansByTurn.set(key, message);
      }
    }
    const todoBefore = new Map<string, IMessageVO[]>();
    const todoFallbackByPlanId = new Map<string, IMessageVO>();
    for (const [key, plan] of plansByTurn) {
      const turnId = plan.content.turn_id;
      const anchor = turnId
        ? list.find((message) => message.backend_turn_id === turnId || message.msg_id === turnId)
        : undefined;
      const todoItem: IMessageVO = {
        type: 'turn_todo',
        id: `turn-todo:${key}`,
        plan,
        created_at: anchor?.created_at ?? plan.created_at ?? 0,
      };
      if (anchor) {
        const bucket = todoBefore.get(anchor.id) ?? [];
        bucket.push(todoItem);
        todoBefore.set(anchor.id, bucket);
      } else {
        todoFallbackByPlanId.set(plan.id, todoItem);
      }
    }

    for (let i = 0, len = list.length; i < len; i++) {
      const message = list[i];
      const anchoredTodos = todoBefore.get(message.id);
      if (anchoredTodos) {
        for (const todo of anchoredTodos) result.push(todo);
      }
      const anchoredActivities = activityMode ? activitiesByAnchor.get(message.id) : undefined;
      if (anchoredActivities) {
        for (const activity of anchoredActivities) {
          result.push(createActivityItem(activity, message.created_at ?? activity.started_at_ms));
        }
      }
      // A plan never renders as a stream row; unanchored legacy plans render the
      // todo card at the plan row's original position.
      if (message.type === 'plan') {
        const fallbackTodo = todoFallbackByPlanId.get(message.id);
        if (fallbackTodo) result.push(fallbackTodo);
        continue;
      }
      // REQ-047 Phase 2: derive file-change cards BEFORE the activity-coverage
      // filter so the card shows in both classic and activity-summary modes
      // (in activity mode the legacy tool row is hidden, the card stays).
      if (!message.hidden && (message.type === 'tool_call' || message.type === 'tool_group')) {
        const extracted = extractFileChanges(message);
        if (extracted.cards.length > 0) {
          toolList = [];
          toolSourceMessageIds = [];
          diffsChanges = [];
          diffsSourceMessageIds = [];
          extracted.cards.forEach((card, index) => {
            result.push({
              type: 'file_changes',
              id: `file-changes:${message.id}:${card.itemId ?? index}:${index}`,
              summary: card.summary,
              tool: card.tool,
              sourceMessageId: message.id,
              created_at: message.created_at ?? 0,
            });
          });
          if (extracted.remainingToolGroupContent) {
            pushToolList({
              ...(message as IMessageToolGroup),
              content: extracted.remainingToolGroupContent as IMessageToolGroup['content'],
            });
          }
          continue;
        }
      }
      // Activity-summary mode hides only the legacy rows covered by this turn's snapshot.
      if (activityMode && coveredIds.has(message.id)) continue;
      // Skip hidden and available_commands messages
      if (message.hidden) continue;
      if (message.type === 'available_commands') continue;
      // REQ-009: the composer's grey suggestion, never a stream row.
      if (message.type === 'reply_suggestion') continue;
      if (message.type === 'tool_group') {
        const writeFileResults = message.content.flatMap((item) =>
          item.name === 'WriteFile' && isWriteFileResult(item.result_display) ? [item.result_display] : []
        );
        if (writeFileResults.length > 0 && writeFileResults.length === message.content.length) {
          writeFileResults.forEach((writeFileResult) => {
            pushFileDiffChanges(
              parseDiff(writeFileResult.file_diff, writeFileResult.file_name),
              message.id,
              message.created_at ?? 0
            );
          });
          continue;
        }
        pushToolList(message);
        continue;
      }
      if (message.type === 'acp_tool_call') {
        if (hasRenderableAcpDiff(message)) {
          pushStandaloneMessage(message);
          continue;
        }
        pushToolList(message);
        continue;
      }
      if (message.type === 'tool_call') {
        pushToolList(message);
        continue;
      }
      pushStandaloneMessage(message);
    }
    for (const activity of unplacedActivities) {
      result.push(createActivityItem(activity, activity.started_at_ms));
    }
    const visibleArtifacts = artifacts
      .filter((artifact) => {
        if (artifact.kind === 'cron_trigger') return artifact.status === 'active';
        if (artifact.kind === 'skill_suggest') return artifact.status === 'pending';
        return false;
      })
      .map<IArtifactVO>((artifact) => ({
        type: 'artifact',
        id: artifact.id,
        artifact,
        created_at: artifact.created_at,
      }));

    const sorted = [...result, ...visibleArtifacts].toSorted(
      (a, b) => getProcessedItemCreatedAt(a) - getProcessedItemCreatedAt(b)
    );
    // BUG-163: group tail legacy rows that belong to a truncated activity
    // snapshot under one container with an explicit truncation notice, so they
    // are attributed to the summary instead of leaking as classic rows.
    let groupedItems: IProcessedItem[] = sorted;
    if (tailOwnerByMessageId.size > 0) {
      const grouped: IProcessedItem[] = [];
      let tailRun: IMessageVO[] = [];
      let tailActivity: TurnActivity | undefined;
      const announced = new Set<string>();
      const flushTail = () => {
        if (!tailActivity || tailRun.length === 0) {
          tailRun = [];
          tailActivity = undefined;
          return;
        }
        const showNote = !announced.has(tailActivity.turn_id);
        if (showNote) announced.add(tailActivity.turn_id);
        grouped.push({
          type: 'turn_activity_tail',
          id: `turn-activity-tail:${tailActivity.turn_id}${showNote ? '' : `:${grouped.length}`}`,
          activity: tailActivity,
          count: tailCountByTurnId.get(tailActivity.turn_id) ?? tailRun.length,
          showNote,
          items: tailRun,
          created_at: getProcessedItemCreatedAt(tailRun[0]),
        });
        tailRun = [];
        tailActivity = undefined;
      };
      for (const item of sorted) {
        const sourceIds = getProcessedItemSourceMessageIds(item);
        if (sourceIds.length > 0) {
          const owners = new Set<TurnActivity>();
          for (const sourceId of sourceIds) {
            const owner = tailOwnerByMessageId.get(sourceId);
            if (owner) owners.add(owner);
          }
          const owner =
            owners.size === 1 && sourceIds.every((sourceId) => tailOwnerByMessageId.has(sourceId))
              ? [...owners][0]
              : undefined;
          if (owner) {
            if (tailActivity && tailActivity !== owner) flushTail();
            tailActivity = owner;
            tailRun.push(item as IMessageVO);
            continue;
          }
        }
        flushTail();
        grouped.push(item);
      }
      flushTail();
      groupedItems = grouped;
    }
    // BUG-159: keep a sender's teammate messages together when a synthetic
    // turn_activity item landed between them (e.g. Lead task notice → member
    // turn starts → Lead detailed prompt steered while running).
    return normalizeTimelineSenderGroups(groupedItems);
  }, [activityMode, artifacts, list, turnActivityMap]);

  // REQ-039: teammate replies fold to a single line by default; expansion is
  // remembered by message id across re-renders/resyncs. Bulk expand/collapse
  // applies only to these foldable rows.
  const workspace = conversationContext?.workspace;
  const [openTeammateIds, setOpenTeammateIds] = useState<Record<string, boolean>>({});
  const toggleTeammateFold = useCallback((id: string) => {
    setOpenTeammateIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);
  const foldableTeammateIds = useMemo(
    () => collectFoldableTeammateIds(processedList as unknown as TeammateFoldCandidate[], workspace),
    [processedList, workspace]
  );
  const setAllTeammateFold = useCallback(
    (open: boolean) => {
      setOpenTeammateIds((prev) => {
        const next = { ...prev };
        for (const id of foldableTeammateIds) next[id] = open;
        return next;
      });
    },
    [foldableTeammateIds]
  );
  const foldAllOpen = foldableTeammateIds.length > 0 && foldableTeammateIds.every((id) => openTeammateIds[id] === true);
  const firstFoldableIndex = useMemo(() => {
    if (foldableTeammateIds.length < 2) return -1;
    return processedList.findIndex(
      (item) =>
        collectFoldableTeammateIds([item] as unknown as TeammateFoldCandidate[], workspace)[0] ===
        foldableTeammateIds[0]
    );
  }, [foldableTeammateIds, processedList, workspace]);

  // An AI reply can be split into several messages (thinking / multiple text /
  // tool blocks). The hover copy + timestamp row should appear once per turn,
  // after the turn's last text — not under every intermediate text block.
  // Collect the id of the last AI text in each turn; a turn runs until the next
  // user (right) message. Tool/file/artifact items don't end a turn and, per the
  // fallback strategy, the row stays on the turn's last text even when followed
  // by tool blocks. While the conversation is still streaming, the final turn's
  // row is withheld (it would otherwise appear then shift down as more text
  // streams in); earlier, already-finished turns always keep their row.
  const { copyRowIds: aiCopyRowTextIds, turnTextsById: aiTurnTextsById } = useMemo(
    () => collectAiCopyRows(processedList as TurnCopyItem[], isProcessing),
    [processedList, isProcessing]
  );

  // The last REAL message in the visible timeline (pseudo entries like
  // file/tool summaries don't count). HEAD-fork backends (claude/ACP) only
  // show the fork entry point here — see `isForkEnabled`.
  const lastMessageId = useMemo(() => lastRealMessageId(processedList as IProcessedItem[]), [processedList]);

  // Mirror of the server's fork-anchor resolution ("nearest backend_turn_id at
  // or before the message"): a message is mid-history forkable once ANY message
  // at-or-before it carries a turn anchor. Legacy/copied rows before the first
  // anchor stay un-forkable and their entry is hidden instead of 422-ing.
  const forkAnchoredIds = useMemo(() => {
    const ids = new Set<string>();
    let seenAnchor = false;
    const visit = (items: IProcessedItem[]) => {
      for (const item of items) {
        if ('type' in item && item.type === 'turn_activity_tail') {
          visit(item.items);
          continue;
        }
        if (
          'type' in item &&
          (item.type === 'file_summary' ||
            item.type === 'file_changes' ||
            item.type === 'tool_summary' ||
            item.type === 'artifact' ||
            item.type === 'turn_activity')
        ) {
          continue;
        }
        const message = item as TMessage;
        if (message.backend_turn_id) seenAnchor = true;
        if (seenAnchor) ids.add(message.id);
      }
    };
    visit(processedList as IProcessedItem[]);
    return ids;
  }, [processedList]);

  // Use auto-scroll hook
  const {
    handleScrollerRef,
    handleContentRef,
    handleScroll,
    handleWheel,
    handlePointerDown,
    beginScrollAnchor,
    showScrollButton,
    scrollToBottom,
    isPinnedToBottom,
    scrollElementIntoView,
    hideScrollButton,
  } = useAutoScroll({
    messages: list,
    itemCount: processedList.length,
  });

  // BUG-220: lets an expanding turn activity panel follow its latest rows when
  // the reader is already at the bottom of the outer message list.
  const outerActivityScroll = useMemo(
    () => ({
      isPinnedToBottom: () => (typeof isPinnedToBottom === 'function' ? isPinnedToBottom() : false),
      scrollToBottom,
    }),
    [isPinnedToBottom, scrollToBottom]
  );

  const setScrollerRef = useCallback(
    (element: HTMLDivElement | null) => {
      scrollerElementRef.current = element;
      handleScrollerRef(element);
    },
    [handleScrollerRef]
  );

  const setContentRef = useCallback(
    (element: HTMLDivElement | null) => {
      contentElementRef.current = element;
      handleContentRef(element);
    },
    [handleContentRef]
  );

  const handleMessageListScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      handleScroll(event);
      const scroller = event.currentTarget;
      if (!pagination.hasMoreBefore || pagination.isLoadingBefore || scroller.scrollTop > 160) {
        return;
      }

      const previousHeight = contentElementRef.current?.scrollHeight ?? 0;
      void loadPreviousMessagePage().then((loaded) => {
        if (!loaded) return;
        // Older message pages may carry turns whose activity page is not loaded yet.
        if (activityMode) void loadMoreTurnActivities();
        requestAnimationFrame(() => {
          const nextHeight = contentElementRef.current?.scrollHeight ?? previousHeight;
          scroller.scrollTop += nextHeight - previousHeight;
        });
      });
    },
    [
      activityMode,
      handleScroll,
      loadMoreTurnActivities,
      loadPreviousMessagePage,
      pagination.hasMoreBefore,
      pagination.isLoadingBefore,
    ]
  );

  useEffect(() => {
    if (!targetMessageId || processedList.length === 0) {
      return;
    }

    const targetKey = `${location.key}:${targetMessageId}`;
    if (handledTargetKeyRef.current === targetKey) {
      return;
    }

    const targetIndex = processedList.findIndex((item) => matchesTargetMessage(item, targetMessageId));
    if (targetIndex === -1) {
      if (loadingTargetKeyRef.current !== targetKey) {
        loadingTargetKeyRef.current = targetKey;
        void loadAnchorMessageWindow(targetMessageId).then((loaded) => {
          if (!loaded) {
            loadingTargetKeyRef.current = '';
          }
        });
      }
      return;
    }

    handledTargetKeyRef.current = targetKey;
    loadingTargetKeyRef.current = '';
    setHighlightedMessageId(targetMessageId);
    hideScrollButton();

    requestAnimationFrame(() => {
      const targetElement = document.getElementById(`message-${getProcessedItemAnchorId(processedList[targetIndex])}`);
      scrollElementIntoView(targetElement, {
        behavior: 'smooth',
        block: 'center',
      });
    });

    const timer = window.setTimeout(() => {
      setHighlightedMessageId((current) => (current === targetMessageId ? undefined : current));
    }, 2400);

    return () => window.clearTimeout(timer);
  }, [hideScrollButton, loadAnchorMessageWindow, location.key, processedList, scrollElementIntoView, targetMessageId]);

  useEffect(() => {
    const handleMessageJump = (event: Event) => {
      const detail = (event as CustomEvent<ChatMessageJumpDetail>).detail;
      if (!detail || !detail.conversation_id) return;
      if (!conversationContext?.conversation_id || detail.conversation_id !== conversationContext.conversation_id)
        return;

      const targetIndex = processedList.findIndex((item) => {
        if (
          (item as { type?: string }).type === 'file_summary' ||
          (item as { type?: string }).type === 'file_changes' ||
          (item as { type?: string }).type === 'tool_summary' ||
          (item as { type?: string }).type === 'artifact'
        ) {
          return false;
        }
        const message = item as TMessage;
        if (detail.messageId && message.id === detail.messageId) return true;
        if (detail.msgId && message.msg_id === detail.msgId) return true;
        return false;
      });
      if (targetIndex < 0) {
        const anchorMessageId = detail.messageId;
        if (!anchorMessageId) return;
        void loadAnchorMessageWindow(anchorMessageId).then((loaded) => {
          if (!loaded) return;
          setHighlightedMessageId(anchorMessageId);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const targetElement = document.getElementById(`message-${anchorMessageId}`);
              scrollElementIntoView(targetElement, {
                block: detail.align || 'start',
                behavior: detail.behavior || 'smooth',
              });
            });
          });
        });
        return;
      }

      hideScrollButton();
      requestAnimationFrame(() => {
        const targetElement = document.getElementById(
          `message-${getProcessedItemAnchorId(processedList[targetIndex])}`
        );
        scrollElementIntoView(targetElement, {
          block: detail.align || 'start',
          behavior: detail.behavior || 'smooth',
        });
      });
    };

    window.addEventListener(CHAT_MESSAGE_JUMP_EVENT, handleMessageJump);
    return () => {
      window.removeEventListener(CHAT_MESSAGE_JUMP_EVENT, handleMessageJump);
    };
  }, [
    conversationContext?.conversation_id,
    hideScrollButton,
    loadAnchorMessageWindow,
    processedList,
    scrollElementIntoView,
  ]);

  // Team sends project the right bubble without a local message event; an
  // explicit pin request keeps the list glued to the bottom (BUG-183).
  useEffect(() => {
    const handlePinBottom = (event: Event) => {
      const detail = (event as CustomEvent<ChatPinBottomDetail>).detail;
      const currentId = conversationContext?.conversation_id;
      if (detail?.conversation_id && currentId && detail.conversation_id !== currentId) return;
      scrollToBottom('auto');
      // One frame later catches the send box / processing bar height change.
      requestAnimationFrame(() => scrollToBottom('auto'));
    };
    window.addEventListener(CHAT_PIN_BOTTOM_EVENT, handlePinBottom);
    return () => {
      window.removeEventListener(CHAT_PIN_BOTTOM_EVENT, handlePinBottom);
    };
  }, [conversationContext?.conversation_id, scrollToBottom]);

  // Click scroll button
  const handleScrollButtonClick = () => {
    hideScrollButton();
    scrollToBottom('smooth');
  };

  const renderItem = (_index: number, item: (typeof processedList)[0]) => {
    const highlighted = matchesTargetMessage(item, highlightedMessageId);
    if ('type' in item && item.type === 'turn_todo') {
      const entries = normalizeTodoEntries(item.plan);
      if (entries.length === 0) return null;
      const turnId = item.plan.content.turn_id;
      const running = isProcessing && (turnId == null || turnId === activeTurnId);
      return (
        <div
          key={item.id}
          id={`message-${getProcessedItemAnchorId(item)}`}
          data-testid='turn-todo-item'
          data-turn-id={turnId ?? ''}
          className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px`}
          style={highlighted ? highlightStyle : undefined}
        >
          <TurnTodoView entries={entries} running={running} variant='card' uid={planKey(item.plan)} />
        </div>
      );
    }
    if ('type' in item && item.type === 'turn_activity') {
      return (
        <div
          key={item.id}
          id={`message-${getProcessedItemAnchorId(item)}`}
          data-testid='turn-activity-item'
          data-turn-id={item.activity.turn_id}
          className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px`}
          style={highlighted ? highlightStyle : undefined}
        >
          <TurnActivityView activity={item.activity} messages={list} conversationId={conversationId} />
        </div>
      );
    }
    if ('type' in item && item.type === 'turn_activity_tail') {
      const tailNotice = t('conversation.turnActivity.truncatedTail', {
        count: item.count,
        defaultValue: `${item.count} later steps were too long to include in the summary; showing the raw records below`,
      });
      return (
        <div
          key={item.id}
          data-testid='turn-activity-tail'
          data-turn-id={item.activity.turn_id}
          data-tail-count={item.count}
          className='turn-activity-tail min-w-0'
          role='group'
          aria-label={tailNotice}
        >
          {item.showNote && (
            <div className='turn-activity-tail-note' data-testid='turn-activity-tail-note'>
              <Info size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
              <span>{tailNotice}</span>
            </div>
          )}
          {item.items.map((child, childIndex) => (
            <React.Fragment key={getProcessedItemAnchorId(child) || childIndex}>
              {renderItem(childIndex, child)}
            </React.Fragment>
          ))}
        </div>
      );
    }
    if ('type' in item && item.type === 'artifact') {
      return (
        <div
          key={item.id}
          id={`message-${getProcessedItemAnchorId(item)}`}
          data-conversation-artifact-kind={item.artifact.kind}
          data-testid={`conversation-artifact-${item.artifact.kind}`}
          className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px`}
          style={highlighted ? highlightStyle : undefined}
        >
          {item.artifact.kind === 'cron_trigger' ? (
            <MessageCronTrigger artifact={item.artifact} />
          ) : (
            <MessageSkillSuggest artifact={item.artifact} />
          )}
        </div>
      );
    }
    if ('type' in item && item.type === 'file_changes') {
      return (
        <div
          key={item.id}
          id={`message-${getProcessedItemAnchorId(item)}`}
          data-testid='file-changes-item'
          className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px file_changes`}
          style={highlighted ? highlightStyle : undefined}
        >
          <FileChangeCard summary={item.summary} tool={item.tool} workspace={workspace} />
        </div>
      );
    }
    if ('type' in item && ['file_summary', 'tool_summary'].includes(item.type)) {
      return (
        <div
          key={item.id}
          id={`message-${getProcessedItemAnchorId(item)}`}
          className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px ${item.type}`}
          style={highlighted ? highlightStyle : undefined}
        >
          {item.type === 'file_summary' && <MessageFileChanges diffsChanges={item.diffs} />}
          {item.type === 'tool_summary' && <MessageToolGroupSummary messages={item.messages}></MessageToolGroupSummary>}
        </div>
      );
    }
    const message = item as TMessage;
    // User messages keep their own copy row; AI text only shows it at the turn end.
    const showCopyRow = message.position !== 'left' || message.type !== 'text' || aiCopyRowTextIds.has(message.id);
    return (
      <MessageItem
        message={message}
        key={message.id}
        highlighted={highlighted}
        rowWidthClass={rowWidthClass}
        showCopyRow={showCopyRow}
        isLastMessage={message.id === lastMessageId}
        hasForkAnchor={forkAnchoredIds.has(message.id)}
        turnTexts={aiTurnTextsById.get(message.id)}
        foldOpen={message.type === 'text' ? openTeammateIds[message.id] === true : undefined}
        onFoldToggle={message.type === 'text' ? toggleTeammateFold : undefined}
      ></MessageItem>
    );
  };

  const trailingSlotRow = trailingSlot ? (
    <div
      key='message-list-trailing-slot'
      data-testid='message-list-trailing-slot'
      data-message-position='left'
      className={`${rowWidthClass} min-w-0 flex items-start message-item [&>div]:max-w-full px-8px m-t-10px justify-start`}
    >
      {trailingSlot}
    </div>
  ) : null;

  if (processedList.length === 0 && isMessageListLoading) {
    return <MessageListSkeleton rowWidthClass={rowWidthClass} />;
  }

  if (processedList.length === 0 && emptySlot) {
    if (trailingSlot) {
      return (
        <div className='relative flex-1 h-full min-h-0 flex flex-col'>
          <div className='shrink-0 px-20px'>{trailingSlotRow}</div>
          <div className='flex flex-1 min-h-0 items-center justify-center'>{emptySlot}</div>
        </div>
      );
    }
    return <div className='relative flex-1 h-full flex items-center justify-center'>{emptySlot}</div>;
  }

  return (
    <div className='relative flex-1 h-full'>
      {/* Use PreviewGroup to wrap all messages for cross-message image preview */}
      <Image.PreviewGroup actionsLayout={['zoomIn', 'zoomOut', 'originalSize', 'rotateLeft', 'rotateRight']}>
        <PreviewImageIndexProvider>
          <ImagePreviewContext.Provider value={{ inPreviewGroup: true }}>
            <div
              ref={setScrollerRef}
              data-testid='message-list-scroller'
              // Break out of the parent's 20px horizontal padding so the scrollbar hugs the
              // window edge, while re-applying that padding inside to keep message content inset.
              className='flex-1 h-full overflow-y-auto pb-10px box-border -mx-20px px-20px'
              style={{ overflowAnchor: 'none' }}
              onPointerDown={handlePointerDown}
              onScroll={handleMessageListScroll}
              onWheel={handleWheel}
            >
              <TurnActivityOuterScrollContext.Provider value={outerActivityScroll}>
                <TurnActivityScrollAnchorContext.Provider value={beginScrollAnchor ?? null}>
                  <div
                    ref={setContentRef}
                    data-testid='message-list-content'
                    style={{
                      overflowAnchor: 'none',
                      fontFamily: 'var(--chat-font-family, inherit)',
                      fontWeight: 'var(--chat-font-weight, inherit)',
                    }}
                  >
                    <div className='h-10px' />
                    {processedList.map((item, index) => (
                      <React.Fragment key={getProcessedItemAnchorId(item) || index}>
                        {index === firstFoldableIndex && foldableTeammateIds.length >= 2 && (
                          <div className={`${rowWidthClass} min-w-0 message-item px-8px m-t-10px`}>
                            <TeammateFoldToolbar
                              bodyIds={foldableTeammateIds.map(teammateFoldBodyId)}
                              allOpen={foldAllOpen}
                              onToggleAll={setAllTeammateFold}
                            />
                          </div>
                        )}
                        {renderItem(index, item)}
                      </React.Fragment>
                    ))}
                    {trailingSlotRow}
                    <div className='h-20px' />
                  </div>
                </TurnActivityScrollAnchorContext.Provider>
              </TurnActivityOuterScrollContext.Provider>
            </div>
          </ImagePreviewContext.Provider>
        </PreviewImageIndexProvider>
      </Image.PreviewGroup>

      {showScrollButton && (
        <>
          {/* Gradient mask */}
          <div className='absolute bottom-0 start-0 end-0 h-100px pointer-events-none' />
          {/* Scroll button */}
          <div className='absolute bottom-20px left-50% transform -translate-x-50% z-100'>
            <div
              className='flex items-center justify-center w-40px h-40px rd-full bg-base shadow-lg cursor-pointer hover:bg-1 transition-all hover:scale-110 border-1px border-solid border-3'
              onClick={handleScrollButtonClick}
              title={t('messages.scrollToBottom')}
              style={{ lineHeight: 0 }}
            >
              <Down theme='filled' size='20' fill={iconColors.secondary} style={{ display: 'block' }} />
            </div>
          </div>
        </>
      )}

      <SelectionReplyButton messages={list} />

      <SubagentLiveAnnouncer />

      <MessageAnchorRail />
    </div>
  );
};

export default MessageList;
