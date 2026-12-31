import { Button, Dropdown, Menu, Message, Modal, Spin, Tooltip } from '@arco-design/web-react';
import { FullScreen, Left, MoreOne, OffScreen, Peoples, Right } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR, { useSWRConfig } from 'swr';
import { useAuth } from '@renderer/hooks/context/AuthContext';
import { useLayoutContext } from '@/renderer/hooks/context/LayoutContext';
import { ipcBridge } from '@/common';
import type {
  ITeamSlotWork,
  TeamAssistant,
  TeamContextResetAvailability,
  TeamMentionMember,
  TTeam,
} from '@/common/types/team/teamTypes';
import type { IProvider, TChatConversation, TProviderWithModel } from '@/common/config/storage';
import {
  classifyConfigSetError,
  revalidateAcpConfigOptions,
  useAcpConfigOptions,
} from '@/renderer/hooks/agent/useAcpConfigOptions';
import ChatLayout from '@/renderer/pages/conversation/components/ChatLayout';
import ChatSlider from '@renderer/pages/conversation/components/ChatSlider.tsx';
import { useTeamPendingPermissions } from './hooks/useTeamPendingPermissions';
import { useTeamAssistantRulesStatus } from './hooks/useTeamAssistantRulesStatus';
import { buildTeamRetryStartHandler } from './components/teamSendRuntime';
import AcpModelSelector, { type AcpWarmupStatus } from '@/renderer/components/agent/AcpModelSelector';
import AcpRuntimeRestartButton, { useAcpRuntimeRestart } from '@/renderer/components/agent/AcpRuntimeRestartButton';
import AionrsModelSelector from '@/renderer/pages/conversation/platforms/aionrs/AionrsModelSelector';
import { useAionrsModelSelection } from '@/renderer/pages/conversation/platforms/aionrs/useAionrsModelSelection';
import { CronJobManager } from '@/renderer/pages/cron';
import { resolveCronJobId } from '@/renderer/pages/cron/cronUtils';
import TeamTabs from './components/TeamTabs';
import MemberRulesModal from './components/MemberRulesModal';
import TeamChatView from './components/TeamChatView';
import TeamAgentIdentity from './components/TeamAgentIdentity';
import TeamViewToggle from './components/TeamViewToggle';
import ContentWidthFrame from '@/renderer/components/layout/ContentWidthFrame';
import TeamActivityView from './activity/TeamActivityView';
import type { ActivityIdentityResolver } from './activity/MessageCard';
import MemberSkillsChip from './skills/MemberSkillsChip';
import MemberSkillAssignModal from './skills/MemberSkillAssignModal';
import SkillRequestsButton from './skills/SkillRequestsButton';
import SkillRequestsPanel from './skills/SkillRequestsPanel';
import { useTeamMemberSkills, useTeamSkillCatalogState, useTeamSkillRequests } from './skills/useTeamSkills';
import TeamWarmupOverlay from './components/TeamWarmupOverlay';
import TeamAutonomyStatus from './components/TeamAutonomyStatus';
import MessageTeamLongRunConfirm from '@/renderer/pages/conversation/Messages/MessageTeamLongRunConfirm';
import { useTeamAutonomy } from './hooks/useTeamAutonomy';
import { useTeamLongRunConfirm } from './hooks/useTeamLongRunConfirm';
import { deriveTeamAutonomyBarState, deriveTeamAutonomyView } from './hooks/teamAutonomyView';
import { useTeamViewMode } from './hooks/useTeamViewMode';
import { teamColumnStyle, useTeamParallelColumns } from './hooks/useTeamParallelColumns';
import { useContentWidth, type ContentWidth } from '@/renderer/hooks/config/useContentWidth';
import { computeColumnScrollDelta } from './utils/teamViewScroll';
import { useMemberRulesModal } from './utils/memberRules';
import { useTeamWarmup, type TeamWarmupMemberState, type TeamWarmupPhase } from './hooks/useTeamWarmup';
import { TeamTabsProvider, useTeamTabs } from './hooks/TeamTabsContext';
import { TeamIdentityProvider } from './identity/TeamIdentityContext';
import { TeamPermissionProvider, useTeamPermission } from './hooks/TeamPermissionContext';
import { useTeamSession } from './hooks/useTeamSession';
import { useTeamRunView, type TeamRunViewState } from './hooks/useTeamRunView';
import { useRuntimeStartingConversationIds } from './utils/teamRuntimeStarting';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';
import { useActiveLease } from '@/renderer/pages/conversation/hooks/useActiveLease';
import { resolveTeamWorkspaceView } from './utils/teamWorkspaceView';
import { usePreviewContext } from '@/renderer/pages/conversation/Preview';
import { previewScopeKey } from '@/renderer/pages/conversation/Preview/context/previewScope';
import { setCurrentProject } from '@/renderer/pages/conversation/explorer/currentProjectStore';
import { setCurrentConversation } from '@/renderer/pages/conversation/explorer/currentConversationStore';
import { getSnapshotConversationProjectId } from '@/renderer/pages/conversation/GroupedHistory/hooks/useConversationListSync';
import { isBackendHttpError } from '@/common/adapter/httpBridge';
import { classifyLeaderSwapError } from './hooks/teamLeaderErrors';

type Props = {
  team: TTeam;
};

const NON_ACP_BACKENDS = new Set(['aionrs', 'openclaw-gateway', 'nanobot', 'remote']);

function isAcpLikeBackend(backend: string | undefined): boolean {
  if (!backend) return false;
  return !NON_ACP_BACKENDS.has(backend);
}

type TeamPageContentProps = {
  team: TTeam;
  onRenameTeam: (new_name: string) => Promise<boolean>;
  warmupPhase: TeamWarmupPhase;
  warmupRuntimeStatus: Map<string, TeamWarmupMemberState>;
  onRetryWarmup: () => void;
  /** Re-fetch the team (member skills refresh after approve/remove). */
  mutateTeam: () => Promise<unknown>;
  /** P5-1572: open the member-rules editor for a slot. */
  onEditRules: (slot_id: string) => void;
};

const configErrorMessageKey = (error: unknown) => {
  const errorKind = classifyConfigSetError(error);
  if (errorKind === 'command_ack') return 'agent.config.commandAck';
  if (errorKind === 'confirmation_timeout') return 'agent.config.timeout';
  if (errorKind === 'config_update_in_progress') return 'agent.config.busy';
  return 'agent.config.failed';
};

/** Compact aionrs model selector for the agent header */
const AionrsHeaderModelSelector: React.FC<{ conversation_id: string; initialModel?: TProviderWithModel }> = ({
  conversation_id,
  initialModel,
}) => {
  const { t } = useTranslation();
  const teamPermission = useTeamPermission();
  const onSelectModel = useCallback(
    async (_provider: IProvider, modelName: string) => {
      const selected = { ..._provider, use_model: modelName } as TProviderWithModel;
      const ok = await ipcBridge.conversation.update.invoke({ id: conversation_id, updates: { model: selected } });
      return Boolean(ok);
    },
    [conversation_id]
  );
  const modelSelection = useAionrsModelSelection({ initialModel, onSelectModel });
  const runtimeConfig = useAcpConfigOptions({
    conversation_id,
    prepareSetRuntime: teamPermission?.warmupSession,
    configOptionsPort: teamPermission?.configOptionsPort,
    enabled: Boolean(conversation_id),
  });
  const handleThoughtLevelSetOption = useCallback(
    async (optionId: string, value: string) => {
      try {
        const result = await runtimeConfig.setConfigOption(optionId, value);
        Message.success(t('agent.thoughtLevel.switchSuccess'));
        return result;
      } catch (error) {
        Message.error(t(configErrorMessageKey(error)));
        throw error;
      }
    },
    [runtimeConfig, t]
  );
  return (
    <AionrsModelSelector
      selection={modelSelection}
      disabled={runtimeConfig.isConfigOptionBlocked?.('model') ?? false}
      thoughtLevel={runtimeConfig.thoughtLevel}
      setStatus={runtimeConfig.setStatus}
      onSetThoughtLevel={handleThoughtLevelSetOption}
    />
  );
};

const contextResetAvailabilityMessageKey = (availability: TeamContextResetAvailability) => {
  switch (availability) {
    case 'initializing':
      return 'team.agentActions.disabled.initializing' as const;
    case 'busy':
      return 'team.agentActions.disabled.busy' as const;
    case 'dormant':
      return 'team.agentActions.disabled.dormant' as const;
    case 'failed':
      return 'team.agentActions.disabled.failed' as const;
    case 'removing':
      return 'team.agentActions.disabled.removing' as const;
    case 'session_stopped':
      return 'team.agentActions.disabled.sessionStopped' as const;
    case 'unsupported':
      return 'team.agentActions.disabled.unsupported' as const;
    case 'leader_not_targetable':
      return 'team.agentActions.disabled.leaderNotTargetable' as const;
    case 'ready':
      return 'team.agentActions.label' as const;
  }
};

const resolveRuntimeActionAvailability = ({
  warmupStatus,
  warmupDisabled,
  slotWork,
  sessionStopped,
  fallbackAvailability,
}: {
  warmupStatus?: AcpWarmupStatus;
  warmupDisabled: boolean;
  slotWork?: ITeamSlotWork;
  sessionStopped: boolean;
  fallbackAvailability: TeamContextResetAvailability;
}): TeamContextResetAvailability => {
  if (sessionStopped || slotWork?.blocked_reason === 'session_stopped') return 'session_stopped';
  if (slotWork?.blocked_reason === 'removing') return 'removing';
  if (warmupDisabled || warmupStatus === 'pending' || slotWork?.blocked_reason === 'runtime_starting') {
    return 'initializing';
  }
  if (warmupStatus === 'dormant') return 'dormant';
  if (warmupStatus === 'failed' || slotWork?.blocked_reason === 'runtime_failed') return 'failed';
  if (
    slotWork?.active_turn_id ||
    (slotWork?.queued_foreground_count ?? 0) > 0 ||
    (slotWork?.queued_background_count ?? 0) > 0
  ) {
    return 'busy';
  }
  if (warmupStatus === 'ready') return 'ready';
  return fallbackAvailability;
};

const runtimeAvailabilityToWarmupStatus = (availability: TeamContextResetAvailability): AcpWarmupStatus => {
  switch (availability) {
    case 'ready':
    case 'busy':
      return 'ready';
    case 'initializing':
      return 'pending';
    case 'failed':
      return 'failed';
    default:
      return 'dormant';
  }
};

const teamWarmupPhaseAvailability = (phase: TeamWarmupPhase): TeamContextResetAvailability => {
  switch (phase) {
    case 'ready':
      return 'ready';
    case 'error':
      return 'failed';
    case 'warming':
      return 'initializing';
  }
};

const contextResetErrorMessageKey = (error: unknown) => {
  if (!isBackendHttpError(error)) return 'team.agentActions.contextReset.failed' as const;
  switch (error.code) {
    case 'TEAM_MEMBER_BUSY':
      return 'team.agentActions.disabled.busy' as const;
    case 'TEAM_MEMBER_RUNTIME_STARTING':
      return 'team.agentActions.disabled.initializing' as const;
    case 'TEAM_MEMBER_DORMANT':
      return 'team.agentActions.disabled.dormant' as const;
    case 'TEAM_MEMBER_RUNTIME_FAILED':
      return 'team.agentActions.disabled.failed' as const;
    case 'TEAM_MEMBER_REMOVING':
      return 'team.agentActions.disabled.removing' as const;
    case 'TEAM_SESSION_STOPPED':
      return 'team.agentActions.disabled.sessionStopped' as const;
    case 'TEAM_MEMBER_UNSUPPORTED':
      return 'team.agentActions.disabled.unsupported' as const;
    case 'TEAM_CONTEXT_RESET_LEADER_NOT_TARGETABLE':
      return 'team.agentActions.disabled.leaderNotTargetable' as const;
    default:
      return 'team.agentActions.contextReset.failed' as const;
  }
};

const TeamAgentActions: React.FC<{
  assistant: TeamAssistant;
  team_id: string;
  runtimeAvailability: TeamContextResetAvailability;
  contextResetAvailability: TeamContextResetAvailability;
  onRuntimeChanged: () => Promise<void>;
}> = ({ assistant, team_id, runtimeAvailability, contextResetAvailability, onRuntimeChanged }) => {
  const { t } = useTranslation();
  const teamTarget = useMemo(() => ({ team_id, slot_id: assistant.slot_id }), [assistant.slot_id, team_id]);
  const { restart, restarting } = useAcpRuntimeRestart({
    conversation_id: assistant.conversation_id,
    team: teamTarget,
  });
  const [resetting, setResetting] = useState(false);
  const reconnectDisabled = runtimeAvailability !== 'ready';
  const reconnectDisabledReason = reconnectDisabled
    ? t(contextResetAvailabilityMessageKey(runtimeAvailability))
    : undefined;
  const contextResetDisabled = contextResetAvailability !== 'ready';
  const contextResetDisabledReason = contextResetDisabled
    ? t(contextResetAvailabilityMessageKey(contextResetAvailability))
    : undefined;

  const confirmReconnect = useCallback(() => {
    if (reconnectDisabled || restarting || resetting) return;
    Modal.confirm({
      title: t('agent.runtimeRestart.tooltip'),
      content: t('agent.runtimeRestart.confirmContent'),
      okText: t('common.confirm'),
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await restart();
          await onRuntimeChanged();
        } catch {
          // The shared restart action already presents the localized failure.
        }
      },
    });
  }, [onRuntimeChanged, reconnectDisabled, restart, restarting, resetting, t]);

  const confirmContextReset = useCallback(() => {
    if (contextResetDisabled || restarting || resetting) return;
    Modal.confirm({
      title: t('team.agentActions.contextReset.confirmTitle', { memberName: assistant.assistant_name }),
      content: t('team.agentActions.contextReset.confirmContent'),
      okText: t('team.agentActions.contextReset.confirm'),
      cancelText: t('common.cancel'),
      okButtonProps: { status: 'danger' },
      onOk: async () => {
        setResetting(true);
        try {
          const outcome = await ipcBridge.team.resetAgentContext.invoke(teamTarget);
          if (outcome.reset_status === 'completed' && outcome.runtime_status === 'ready') {
            Message.success(t('team.agentActions.contextReset.success', { memberName: assistant.assistant_name }));
          } else if (outcome.reset_status === 'completed') {
            Message.warning(
              t('team.agentActions.contextReset.partialSuccess', { memberName: assistant.assistant_name })
            );
          } else {
            Message.error(t('team.agentActions.contextReset.notApplied'));
          }
          await Promise.all([revalidateAcpConfigOptions(assistant.conversation_id), onRuntimeChanged()]);
        } catch (error) {
          Message.error(t(contextResetErrorMessageKey(error)));
        } finally {
          setResetting(false);
        }
      },
    });
  }, [
    assistant.assistant_name,
    assistant.conversation_id,
    contextResetDisabled,
    onRuntimeChanged,
    restarting,
    resetting,
    t,
    teamTarget,
  ]);

  const actionContent = (title: string, description: string, reason?: string) => (
    <Tooltip content={reason} disabled={!reason} position='right'>
      <div className='flex min-w-220px flex-col py-2px'>
        <span className='text-13px'>{title}</span>
        <span className='text-12px text-t-secondary whitespace-normal'>{reason ?? description}</span>
      </div>
    </Tooltip>
  );
  const menu = (
    <Menu
      onClickMenuItem={(key) => {
        if (key === 'reconnect') confirmReconnect();
        if (key === 'context-reset') confirmContextReset();
      }}
    >
      <Menu.Item key='reconnect' disabled={reconnectDisabled || restarting || resetting}>
        {actionContent(
          t('agent.runtimeRestart.tooltip'),
          t('team.agentActions.reconnectDescription'),
          reconnectDisabledReason
        )}
      </Menu.Item>
      <Menu.Item
        key='context-reset'
        disabled={contextResetDisabled || restarting || resetting}
        style={{ color: 'rgb(var(--danger-6))' }}
      >
        {actionContent(
          t('team.agentActions.contextReset.title'),
          t('team.agentActions.contextReset.description'),
          contextResetDisabledReason
        )}
      </Menu.Item>
    </Menu>
  );

  return (
    <Dropdown trigger='click' droplist={menu} position='br' disabled={restarting || resetting}>
      <Tooltip content={t('team.agentActions.label')}>
        <Button
          type='text'
          size='mini'
          className='h-28px w-28px'
          loading={restarting || resetting}
          icon={<MoreOne theme='outline' size='14' fill='currentColor' />}
          aria-label={t('team.agentActions.label')}
        />
      </Tooltip>
    </Dropdown>
  );
};

/** Fetches conversation for a single assistant and renders TeamChatView */
const AssistantChatSlot: React.FC<{
  assistant: TeamAssistant;
  team_id: string;
  isLeader: boolean;
  /** 成员身份色（列头彩色名字）。 */
  color: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  teamRunView: TeamRunViewState;
  onTeamRunAck: ReturnType<typeof useTeamRunView>['applyAck'];
  onTeamSlotPaused: ReturnType<typeof useTeamRunView>['applyLocalPause'];
  onRunStateStale: ReturnType<typeof useTeamRunView>['reconcile'];
  /** Teammate runtime status observed after subscribing to warmup events. */
  warmupStatus?: AcpWarmupStatus;
  /** Server-derived fallback used when the renderer subscribed after the runtime event. */
  fallbackAvailability: TeamContextResetAvailability;
  /** 整队 warming 期间为 true —— 此时不下发手动触发器。 */
  warmupDisabled?: boolean;
  /** REQ-055: long-running mode confirmation card, rendered in the Leader slot only. */
  longRunConfirm?: React.ReactNode;
}> = ({
  assistant,
  team_id,
  isLeader,
  color,
  isFullscreen = false,
  onToggleFullscreen,
  teamRunView,
  onTeamRunAck,
  onTeamSlotPaused,
  onRunStateStale,
  warmupStatus,
  fallbackAvailability,
  warmupDisabled,
  longRunConfirm,
}) => {
  const { t } = useTranslation();
  const layout = useLayoutContext();
  const teamPermission = useTeamPermission();
  const isMobile = layout?.isMobile ?? false;
  const { data: conversation, mutate: mutateConversation } = useSWR(
    assistant.conversation_id ? ['team-conversation', assistant.conversation_id] : null,
    () => getConversationOrNull(assistant.conversation_id)
  );

  const isAionrs = conversation?.type === 'aionrs';
  const initialModelId = (conversation?.extra as { current_model_id?: string })?.current_model_id;
  const isAcpLike = conversation?.type === 'acp' || isAcpLikeBackend(assistant.assistant_backend);
  const cronJobId = resolveCronJobId(conversation?.extra);
  // No model-change handler here on purpose: the team config-option request that
  // switches the runtime also persists the selection onto the roster, so there is
  // no second call to chain. Chaining one used to mean a failure after a
  // successful switch reported the switch itself as failed.
  // Reuse the existing single-teammate attach/warmup path; withhold the trigger
  // while the whole team is warming so manual wake is gated by phase.
  const warmup = useMemo<{ status: AcpWarmupStatus; trigger?: () => Promise<void> }>(
    () => ({
      status: warmupStatus ?? (warmupDisabled ? 'dormant' : runtimeAvailabilityToWarmupStatus(fallbackAvailability)),
      trigger: warmupDisabled ? undefined : buildTeamRetryStartHandler({ team_id, slot_id: assistant.slot_id }),
    }),
    [warmupStatus, fallbackAvailability, warmupDisabled, team_id, assistant.slot_id]
  );
  const runtimeActionAvailability = resolveRuntimeActionAvailability({
    warmupStatus,
    warmupDisabled: Boolean(warmupDisabled),
    slotWork: teamRunView.slotWorkBySlot[assistant.slot_id],
    sessionStopped: teamRunView.sessionStopped,
    fallbackAvailability,
  });
  const restartDisabled = runtimeActionAvailability !== 'ready';
  const contextResetAvailability =
    assistant.role === 'leader'
      ? 'leader_not_targetable'
      : assistant.context_reset.supported
        ? runtimeActionAvailability
        : assistant.context_reset.availability;
  const handleRuntimeChanged = useCallback(async () => {
    await Promise.all([mutateConversation(), onRunStateStale('context-reset.result')]);
  }, [mutateConversation, onRunStateStale]);
  // 抬头与列身都不叠身份色底：列身与外围/列头同用 bg-1（避免不同混底 token 造成接缝）；
  // 成员身份由抬头里的彩色名字/头像/胶囊与并行时的列间 border-e 承担。
  return (
    <div className='flex flex-col h-full bg-1'>
      <div className='flex items-center justify-between gap-8px px-12px h-40px shrink-0 border-b border-solid border-[color:var(--border-base)] relative z-10 bg-1'>
        <TeamAgentIdentity
          assistant_name={assistant.assistant_name}
          assistant_backend={assistant.assistant_backend}
          icon={assistant.icon}
          conversation_id={assistant.conversation_id}
          isLeader={isLeader}
          className='min-w-0'
          nameClassName='text-13px font-600'
          nameStyle={{ color }}
        />
        <div className='flex items-center gap-8px shrink-0'>
          {conversation && <CronJobManager conversation_id={conversation.id} cron_job_id={cronJobId} />}
          {!isMobile && assistant.conversation_id && !isAionrs && isAcpLike && (
            <div className='min-w-0 max-w-140px [&_button]:max-w-full [&_button_span]:truncate'>
              <AcpModelSelector
                key={assistant.conversation_id}
                conversation_id={assistant.conversation_id}
                backend={assistant.assistant_backend}
                initialModelId={initialModelId}
                prepareSetRuntime={teamPermission?.warmupSession}
                configOptionsPort={teamPermission?.configOptionsPort}
                warmup={warmup}
              />
            </div>
          )}
          {assistant.conversation_id && !isAionrs && isAcpLike && isLeader && (
            <div className='shrink-0'>
              <AcpRuntimeRestartButton
                conversation_id={assistant.conversation_id}
                team={{ team_id, slot_id: assistant.slot_id }}
                availability={restartDisabled ? 'initializing' : 'ready'}
                disabled={restartDisabled}
                disabledReason={
                  restartDisabled ? t(contextResetAvailabilityMessageKey(runtimeActionAvailability)) : undefined
                }
              />
            </div>
          )}
          {assistant.conversation_id && !isAionrs && isAcpLike && !isLeader && (
            <div className='shrink-0'>
              <TeamAgentActions
                assistant={assistant}
                team_id={team_id}
                runtimeAvailability={runtimeActionAvailability}
                contextResetAvailability={contextResetAvailability}
                onRuntimeChanged={handleRuntimeChanged}
              />
            </div>
          )}
          {!isMobile && isAionrs && assistant.conversation_id && (
            <div className='min-w-0 max-w-140px [&_button]:max-w-full [&_button_span]:truncate'>
              <AionrsHeaderModelSelector
                key={assistant.conversation_id}
                conversation_id={assistant.conversation_id}
                initialModel={conversation?.model as TProviderWithModel | undefined}
              />
            </div>
          )}
          {/* 移除入口统一到顶部胶囊（team-tab-remove-*），抬头这里不再重复放 X。 */}
          <div
            className='shrink-0 flex items-center justify-center leading-none cursor-pointer hover:bg-[var(--fill-3)] p-4px rd-4px text-[color:var(--color-text-3)] hover:text-[color:var(--color-text-1)] transition-colors'
            onClick={() => onToggleFullscreen?.()}
          >
            {isFullscreen ? <OffScreen size='16' fill='currentColor' /> : <FullScreen size='16' fill='currentColor' />}
          </div>
        </div>
      </div>
      <div className='relative flex flex-col flex-1 min-h-0'>
        {conversation ? (
          <TeamChatView
            conversation={conversation as TChatConversation}
            team_id={team_id}
            slot_id={assistant.slot_id}
            assistant_name={assistant.assistant_name}
            assistant_backend={assistant.assistant_backend}
            agent_icon={assistant.icon}
            isLeader={isLeader}
            teamRunView={teamRunView}
            onTeamRunAck={onTeamRunAck}
            onTeamSlotPaused={onTeamSlotPaused}
            onRunStateStale={() => onRunStateStale('pause.result')}
            longRunConfirm={longRunConfirm}
          />
        ) : (
          <div className='flex flex-1 items-center justify-center'>
            <Spin loading />
          </div>
        )}
      </div>
    </div>
  );
};

/** Inner component that reads active tab from context and renders the chat layout */
const TeamPageContent: React.FC<TeamPageContentProps> = ({
  team,
  onRenameTeam,
  warmupPhase,
  warmupRuntimeStatus,
  onRetryWarmup,
  mutateTeam,
  onEditRules,
}) => {
  const { t } = useTranslation();
  useActiveLease({ type: 'team', id: team.id });
  const layout = useLayoutContext();
  const isMobile = layout?.isMobile ?? false;
  const { assistants, activeSlotId, switchTab, colorOf, colorOfConversation } = useTeamTabs();
  // REQ-027 A: the roster the team-conversation `@@` picker lists; stable per
  // tab-roster snapshot so the permission context value only moves with it.
  const mentionMembers = useMemo<TeamMentionMember[]>(
    () =>
      assistants.map((assistant) => ({
        slot_id: assistant.slot_id,
        conversation_id: assistant.conversation_id,
        name: assistant.assistant_name,
        role: assistant.role,
        backend: assistant.assistant_backend,
      })),
    [assistants]
  );
  const [, messageContext] = Message.useMessage({ maxCount: 1 });

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const assistantRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);
  // 视图模式（并行/单聊），按团队记忆。单聊 = 全屏当前选中成员。
  const [viewMode, setViewMode] = useTeamViewMode(team.id);
  const isSingleView = viewMode === 'single';
  // 「一屏显示 N 个角色」：全局设置，桌面并行视图按视口均分；移动端保持原布局。
  const [parallelColumns] = useTeamParallelColumns();
  // Global client preference for the middle content max width; mobile stays full width.
  const [contentWidthPref] = useContentWidth();
  const contentWidth: ContentWidth = isMobile ? 'full' : contentWidthPref;
  // Real scroller width, measured rather than assumed. Needed because a
  // percentage basis was resolving against whatever width the nested flex chain
  // settled on, which could make N columns fill a clipped container instead of
  // overflowing the scroller.
  const [scrollViewportWidth, setScrollViewportWidth] = useState(0);
  const parallelColumnStyle = teamColumnStyle({
    columns: parallelColumns,
    memberCount: assistants.length,
    viewportWidth: scrollViewportWidth,
    isMobile,
  });

  const activeAssistant = assistants.find((assistant) => assistant.slot_id === activeSlotId);
  const leadAssistant = assistants.find((assistant) => assistant.role === 'leader');
  const teamRun = useTeamRunView(team.id);
  // REQ-055: team auto-continue snapshot + events; UI state is derived purely.
  const autonomy = useTeamAutonomy(team.id);
  const autonomyView = useMemo(
    () => deriveTeamAutonomyView(autonomy.state, { sessionStopped: teamRun.state.sessionStopped }),
    [autonomy.state, teamRun.state.sessionStopped]
  );
  const longRunConfirm = useTeamLongRunConfirm({
    team_id: team.id,
    state: autonomy.state,
    sessionStopped: teamRun.state.sessionStopped,
    decide: autonomy.decide,
  });
  // BUG-198: the in-conversation card only exists while pending; once resolved
  // it unmounts and the title bar pill carries the receipt. Hand focus to the
  // status root so it never drops to <body> when the focused card button goes.
  const longRunConfirmNode =
    longRunConfirm.card?.status === 'pending' ? (
      <MessageTeamLongRunConfirm
        requestId={longRunConfirm.card.requestId}
        budget={longRunConfirm.card.budget}
        submitting={longRunConfirm.card.submitting}
        error={longRunConfirm.card.error}
        onDecision={longRunConfirm.onDecision}
        onRetry={longRunConfirm.onRetry}
      />
    ) : undefined;
  const prevConfirmStatusRef = useRef<string | null>(longRunConfirm.card?.status ?? null);
  useEffect(() => {
    const status = longRunConfirm.card?.status ?? null;
    const previous = prevConfirmStatusRef.current;
    prevConfirmStatusRef.current = status;
    if (previous !== 'pending' || status === null || status === 'pending') return;
    let cancelled = false;
    let frame = 0;
    const focusStatus = (attempt: number) => {
      if (cancelled) return;
      const root = document.querySelector<HTMLElement>('[data-testid="team-autonomy-status"]');
      if (root) {
        root.focus();
        return;
      }
      if (attempt < 1) frame = requestAnimationFrame(() => focusStatus(attempt + 1));
    };
    frame = requestAnimationFrame(() => focusStatus(0));
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [longRunConfirm.card?.status]);
  const autonomyBarState = useMemo(
    () => deriveTeamAutonomyBarState(autonomyView, longRunConfirm.card),
    [autonomyView, longRunConfirm.card]
  );

  // REQ-036: skill requests (approval), optional catalog, and member skills snapshot.
  const skillRequests = useTeamSkillRequests(team.id, () => {
    void mutateTeam();
  });
  // P5-1802 (F1): `useTeamSkillCatalogState` exposes the SWR retry so a stale list refresh can
  // revalidate `team-skills/{teamId}` alongside the team list (both share the same SWR key).
  const { skills: skillCatalog, retry: retrySkillCatalog } = useTeamSkillCatalogState(team.id);
  const refreshSkillLists = useCallback(() => {
    void mutateTeam();
    void retrySkillCatalog();
  }, [mutateTeam, retrySkillCatalog]);
  const { skillsBySlot, setSlotSkills } = useTeamMemberSkills(team.id, assistants);
  // REQ-036 Phase 2 (P5-1761): the member whose skill-assignment modal is open.
  const [assignTarget, setAssignTarget] = useState<TeamAssistant | null>(null);
  const [skillPanelOpen, setSkillPanelOpen] = useState(false);
  const skillPanelAnchorRef = useRef<HTMLElement | null>(null);
  const skillRequestsBtnRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    setSkillPanelOpen(false);
  }, [team.id]);

  // 进团队 warmup：以团队会话整体就绪为闸门（ensureSession resolve = 全员成功）。遮罩覆盖对话区。
  // runtimeStatus 是各成员逐个的真实唤醒信号，用于遮罩头像的「唤醒中→点亮」及失败态定位。
  // 仅在「唤醒进行中」禁用改成员；失败态（error/timeout）要放开，让用户能移除失败成员来自救。
  const isWarmingUp = warmupPhase === 'warming';

  const leaderConversationId = leadAssistant?.conversation_id ?? '';
  const isLeaderAssistant = activeAssistant?.role === 'leader';
  const allConversationIds = useMemo(
    () => assistants.map((assistant) => assistant.conversation_id).filter(Boolean),
    [assistants]
  );
  const runtimeStartingConversationIds = useRuntimeStartingConversationIds(assistants, teamRun.state.slotWorkBySlot);

  // Fetch leader assistant's conversation for the workspace sider. Its
  // project_id (populated by the shared mapper) is the team's project.
  const { data: dispatchConversation, mutate: mutateDispatchConversation } = useSWR(
    leadAssistant?.conversation_id ? ['team-conversation', leadAssistant.conversation_id] : null,
    () => getConversationOrNull(leadAssistant!.conversation_id)
  );
  const leaderConversationIdForProject = leadAssistant?.conversation_id;
  // Prefer the synchronous list-snapshot project id for the leader conversation
  // so switching teams publishes the project immediately. `dispatchConversation`
  // is an async SWR fetch that previously lagged the switch, leaving the prior
  // team's Explorer tree painted until it resolved. Snapshot miss (cold start /
  // row not yet loaded) falls back to the fetched conversation's project_id.
  const snapshotTeamProjectId = leaderConversationIdForProject
    ? getSnapshotConversationProjectId(leaderConversationIdForProject)
    : undefined;
  const teamProjectId =
    snapshotTeamProjectId !== undefined ? snapshotTeamProjectId : (dispatchConversation?.project_id ?? null);

  // Publish the team's project so the Layout-level Explorer host renders it —
  // mirrors conversation/index.tsx (project-scoped, persistent across agent-tab
  // switches; the Explorer host does not remount within the same team/project).
  useEffect(() => {
    setCurrentProject(teamProjectId);
  }, [teamProjectId]);

  // Publish the active member column's conversation id so the Explorer's "add to
  // chat" targets the focused column's send box (activeSlotId defaults to the
  // leader; every column is a real agent conversation). Only meaningful once the
  // team is project-bound (host visible).
  useEffect(() => {
    setCurrentConversation(teamProjectId ? (activeAssistant?.conversation_id ?? null) : null);
  }, [teamProjectId, activeAssistant?.conversation_id]);

  // Backfill catch-up: the leader conversation lazily backfills its project_id on
  // resume and the backend emits one `conversation.listChanged` when it lands;
  // refetch the leader conversation so the populated project_id flows through.
  // (Same responsive path as conversation/index.tsx — no polling.)
  useEffect(() => {
    if (!leaderConversationIdForProject) return;
    return ipcBridge.conversation.listChanged.on((event) => {
      if (event.conversation_id !== leaderConversationIdForProject) return;
      if (event.action !== 'updated' && event.action !== 'created') return;
      void mutateDispatchConversation();
    });
  }, [leaderConversationIdForProject, mutateDispatchConversation]);

  // Use team workspace if specified, otherwise fall back to leader assistant's conversation workspace (temp workspace)
  const teamWorkspaceView = resolveTeamWorkspaceView(
    team.workspace,
    (dispatchConversation?.extra as { workspace?: string } | undefined)?.workspace
  );
  const effectiveWorkspace = teamWorkspaceView.workspacePath;
  // For project teams the file panel is the Layout-level Explorer host (gated on
  // project_id), so ChatLayout's own workspace sider is disabled — mirrors
  // ChatConversation's `workspaceEnabled && !project_id`.
  const workspaceEnabled = teamWorkspaceView.workspaceEnabled && !teamProjectId;
  // Team is "user-picked" only when team.workspace was explicitly set at team
  // creation. Falling back to a leader assistant's auto-temp workspace counts as
  // temporary, mirroring single-chat behavior.
  const isTeamWorkspaceTemporary = teamWorkspaceView.isTemporaryWorkspace;

  // Mirror conversation/index.tsx: close preview only when the isolation scope
  // changes, keep it open when switching between teams that share the same scope.
  // Scope is project (falling back to workspace until the leader conversation's
  // project_id is populated).
  const { closePreviewIfScopeChanged } = usePreviewContext();
  useEffect(() => {
    closePreviewIfScopeChanged(previewScopeKey(teamProjectId, effectiveWorkspace ?? null));
  }, [teamProjectId, effectiveWorkspace, closePreviewIfScopeChanged]);

  const siderTitle = useMemo(
    () => (
      <div className='flex items-center justify-between'>
        <span className='text-16px font-bold text-t-primary'>{t('conversation.workspace.title')}</span>
      </div>
    ),
    [t]
  );

  const sider = useMemo(() => {
    if (!workspaceEnabled || !dispatchConversation) return <div />;
    return <ChatSlider conversation={dispatchConversation} />;
  }, [workspaceEnabled, dispatchConversation]);

  // Keep the measured viewport width in sync with the actual scroller box.
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const updateWidth = () => setScrollViewportWidth(container.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, [viewMode, isMobile]);

  const updateScrollArrows = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const hasOverflow = container.scrollWidth > container.clientWidth + 1;
    setShowLeftArrow(hasOverflow && container.scrollLeft > 10);
    setShowRightArrow(hasOverflow && container.scrollLeft + container.clientWidth < container.scrollWidth - 10);
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.addEventListener('scroll', updateScrollArrows, { passive: true });
    window.addEventListener('resize', updateScrollArrows);
    const observer = new ResizeObserver(updateScrollArrows);
    observer.observe(container);
    // The container's border box does not change when the column count does,
    // and a hidden scrollbar means there may be no scroll event either — so
    // recompute after any layout input changes, once the browser has laid out.
    const raf = requestAnimationFrame(updateScrollArrows);
    return () => {
      cancelAnimationFrame(raf);
      container.removeEventListener('scroll', updateScrollArrows);
      window.removeEventListener('resize', updateScrollArrows);
      observer.disconnect();
    };
  }, [updateScrollArrows, parallelColumns, assistants.length, viewMode, isMobile, scrollViewportWidth]);

  // Single direction-aware scroll used by every entry point: click, mount and
  // programmatic active-slot changes. Using scrollIntoView(inline:'start') on
  // the active-slot effect overwrote the click handler and animated right on a
  // left switch, so all paths share this minimal-delta helper instead.
  const scrollColumnIntoView = useCallback((slot_id: string) => {
    const el = assistantRefs.current[slot_id];
    const container = scrollContainerRef.current;
    if (!el || !container) return;
    const elRect = el.getBoundingClientRect();
    const viewRect = container.getBoundingClientRect();
    const delta = computeColumnScrollDelta({
      elementLeft: elRect.left,
      elementRight: elRect.right,
      viewLeft: viewRect.left,
      viewRight: viewRect.right,
    });
    if (delta !== 0) container.scrollBy({ left: delta, behavior: 'smooth' });
  }, []);

  const handleTabClick = useCallback(
    (slot_id: string) => {
      switchTab(slot_id);
      // 单聊视图只显示选中成员，无需滚动定位；并行视图平滑滚动到对应列。
      // No opacity flash here: switching tabs/arrows must read as pure scrolling.
      if (isSingleView) return;
      requestAnimationFrame(() => scrollColumnIntoView(slot_id));
    },
    [switchTab, isSingleView, scrollColumnIntoView]
  );

  // Pending-permission badge escape hatch (#4357): the parallel column may not
  // paint the live card, so jumping to the member's single chat forces the
  // remount that recovers pending confirmations. switchTab also makes it the
  // active member when the user comes back to the grid.
  const handlePendingClick = useCallback(
    (slot_id: string) => {
      switchTab(slot_id);
      setViewMode('single');
    },
    [switchTab, setViewMode]
  );

  // REQ-055 §3.4 / BUG-198: the popover's "Review" closes itself, switches to
  // the Leader column and focuses the in-conversation confirmation card's
  // approve button once it is rendered.
  const handleViewLongRunConfirm = useCallback(() => {
    const leaderSlotId = leadAssistant?.slot_id;
    if (!leaderSlotId) return;
    switchTab(leaderSlotId);
    if (viewMode === 'board') setViewMode('single');
    const deadline = performance.now() + 1500;
    const focusApprove = () => {
      const button = document.querySelector<HTMLElement>('[data-testid="team-long-run-confirm-approve"]');
      if (button) {
        const reducedMotion =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        button.scrollIntoView?.({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
        button.focus?.({ preventScroll: true });
        return;
      }
      if (performance.now() < deadline) requestAnimationFrame(focusApprove);
    };
    requestAnimationFrame(focusApprove);
  }, [leadAssistant?.slot_id, switchTab, viewMode, setViewMode]);

  const closeSkillPanel = useCallback((restoreFocus: boolean) => {
    setSkillPanelOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        const el = skillRequestsBtnRef.current ?? skillPanelAnchorRef.current;
        el?.focus?.();
      });
    }
  }, []);

  const toggleSkillRequestsPanel = useCallback(() => {
    if (skillPanelOpen) {
      closeSkillPanel(true);
      return;
    }
    skillPanelAnchorRef.current = skillRequestsBtnRef.current;
    setSkillPanelOpen(true);
  }, [closeSkillPanel, skillPanelOpen]);

  const openSkillRequestsFromPanel = useCallback((anchor: HTMLButtonElement | null) => {
    skillPanelAnchorRef.current = anchor;
    setSkillPanelOpen(true);
  }, []);

  const handleRemoveMemberSkill = useCallback(
    async (assistant: TeamAssistant, skill: string) => {
      const api = ipcBridge.team?.setAgentSkills;
      if (!api || typeof api.invoke !== 'function') throw new Error('skill management unavailable');
      const updated = await api.invoke({ team_id: team.id, slot_id: assistant.slot_id, remove: [skill] });
      if (Array.isArray(updated)) setSlotSkills(assistant.slot_id, updated);
      void mutateTeam();
    },
    [mutateTeam, setSlotSkills, team.id]
  );

  const handleAssignMemberSkills = useCallback(
    async (assistant: TeamAssistant, names: string[]) => {
      const api = ipcBridge.team?.setAgentSkills;
      if (!api || typeof api.invoke !== 'function') throw new Error('skill management unavailable');
      const updated = await api.invoke({ team_id: team.id, slot_id: assistant.slot_id, add: names });
      if (Array.isArray(updated)) setSlotSkills(assistant.slot_id, updated);
      void mutateTeam();
    },
    [mutateTeam, setSlotSkills, team.id]
  );

  const closeAssignModal = useCallback(() => {
    setAssignTarget(null);
    // Hand focus back to the skills chip that owns the popover/entry point.
    requestAnimationFrame(() => {
      const chip = document.querySelector('[data-testid="member-skills-chip"]');
      if (chip instanceof HTMLElement) chip.focus?.();
    });
  }, []);

  const handleRemoveTaskSkill = useCallback(
    async (taskId: string, skill: string) => {
      const api = ipcBridge.team?.removeTaskSkill;
      if (!api || typeof api.invoke !== 'function') throw new Error('task skill removal unavailable');
      await api.invoke({ team_id: team.id, task_id: taskId, skill });
    },
    [team.id]
  );

  const skillIdentity = useMemo<ActivityIdentityResolver>(
    () => ({
      nameOf: (slotId) =>
        slotId ? (assistants.find((assistant) => assistant.slot_id === slotId)?.assistant_name ?? slotId) : '',
      colorOf: (slotId) => colorOf(slotId),
    }),
    [assistants, colorOf]
  );

  // Arrow buttons pan the strip; they do not switch the active member. The old
  // "advance active by one column" semantics produced a dead first click when
  // that column was already visible (delta 0). A viewport-sized pan always moves.
  const scrollByPage = useCallback((direction: -1 | 1) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const step = Math.max(240, Math.round(container.clientWidth * 0.9));
    container.scrollBy({ left: direction * step, behavior: 'smooth' });
  }, []);

  const scrollToPrev = useCallback(() => scrollByPage(-1), [scrollByPage]);
  const scrollToNext = useCallback(() => scrollByPage(1), [scrollByPage]);

  // Every time the page mounts, position the active column silently (no flash).
  useEffect(() => {
    if (activeSlotId && assistants.length > 0) {
      const timer = setTimeout(() => {
        scrollColumnIntoView(activeSlotId);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []); // empty deps = only on mount

  // 并行视图下：当 activeSlotId 因程序化切换而变化（如「告诉 Leader」切到 Leader），
  // 或内容宽度档位变化时，把对应列滚动到可视区（若已可见则 delta=0 不动作），
  // 避免选中的成员列不在画面中。
  useEffect(() => {
    if (isSingleView || !activeSlotId) return;
    const raf = requestAnimationFrame(() => scrollColumnIntoView(activeSlotId));
    return () => cancelAnimationFrame(raf);
  }, [activeSlotId, isSingleView, scrollColumnIntoView, contentWidth]);

  // Track pending permission confirmation counts per assistant (requirements 5, 6, 7, 8)
  const { pendingCounts } = useTeamPendingPermissions(team.id, allConversationIds);
  const rulesStatusBySlot = useTeamAssistantRulesStatus(team.id, assistants);

  // Build slot_id → pendingCount map for tab badge display
  const slotPendingCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const assistant of assistants) {
      if (assistant.conversation_id) {
        map.set(assistant.slot_id, pendingCounts[assistant.conversation_id] ?? 0);
      }
    }
    return map;
  }, [assistants, pendingCounts]);

  // warmup 失败的成员 slot 集合：胶囊头像标红。仅在失败态计算（进行中/就绪都无需标红）。
  const warmupFailedSlotIds = useMemo(() => {
    if (warmupPhase !== 'error') return undefined;
    const ids = new Set<string>();
    warmupRuntimeStatus.forEach((state, slot_id) => {
      if (state.status === 'failed') ids.add(slot_id);
    });
    return ids.size > 0 ? ids : undefined;
  }, [warmupPhase, warmupRuntimeStatus]);

  const tabsSlot = useMemo(
    () => (
      <TeamTabs
        onTabClick={handleTabClick}
        onPendingClick={handlePendingClick}
        pendingCounts={slotPendingCounts}
        rulesStatusBySlot={rulesStatusBySlot}
        skillsBySlot={skillsBySlot}
        pendingSkillRequests={skillRequests.pendingCount}
        skillRequestsSupported={skillRequests.supported}
        onOpenSkillRequests={openSkillRequestsFromPanel}
        warmingUp={isWarmingUp}
        failedSlotIds={warmupFailedSlotIds}
        // P5-1593: only the single-chat view aligns its tab row to the content cap;
        // parallel and board views span the full width.
        contentWidth={isSingleView ? contentWidth : undefined}
        onEditRules={onEditRules}
      />
    ),
    [
      handleTabClick,
      handlePendingClick,
      slotPendingCounts,
      rulesStatusBySlot,
      skillsBySlot,
      skillRequests.pendingCount,
      skillRequests.supported,
      openSkillRequestsFromPanel,
      isWarmingUp,
      warmupFailedSlotIds,
      isSingleView,
      contentWidth,
      onEditRules,
    ]
  );

  return (
    <TeamPermissionProvider
      team_id={team.id}
      isLeaderAgent={isLeaderAssistant}
      leaderConversationId={leaderConversationId}
      allConversationIds={allConversationIds}
      runtimeStartingConversationIds={runtimeStartingConversationIds}
      mentionMembers={mentionMembers}
    >
      <TeamIdentityProvider colorOfConversation={colorOfConversation}>
        {messageContext}
        {assignTarget ? (
          <MemberSkillAssignModal
            teamId={team.id}
            member={{ slot_id: assignTarget.slot_id, assistant_name: assignTarget.assistant_name }}
            memberSkills={skillsBySlot.get(assignTarget.slot_id)}
            onAssigned={(names) => handleAssignMemberSkills(assignTarget, names)}
            onListUpdated={refreshSkillLists}
            onClose={closeAssignModal}
          />
        ) : null}
        <ChatLayout
          title={team.name}
          siderTitle={siderTitle}
          sider={sider}
          workspaceEnabled={workspaceEnabled}
          previewHosted={Boolean(teamProjectId)}
          tabsSlot={tabsSlot}
          conversation_id={activeAssistant?.conversation_id}
          agent_name={undefined}
          workspacePath={effectiveWorkspace}
          isTemporaryWorkspace={isTeamWorkspaceTemporary}
          workspacePreferenceKey={team.id}
          onRenameTitle={onRenameTeam}
          headerExtra={
            autonomyBarState.kind !== 'hidden' ||
            assistants.length > 1 ||
            skillRequests.pendingCount > 0 ||
            (activeAssistant ? skillsBySlot.get(activeAssistant.slot_id) !== undefined : false) ? (
              <div className='flex items-center gap-8px'>
                <TeamAutonomyStatus
                  view={autonomyView}
                  confirm={longRunConfirm}
                  onStop={autonomy.stop}
                  onResume={autonomy.resume}
                  onEnable={autonomy.enable}
                  onViewConfirm={handleViewLongRunConfirm}
                />
                {activeAssistant && skillsBySlot.get(activeAssistant.slot_id) !== undefined && (
                  <MemberSkillsChip
                    memberName={activeAssistant.assistant_name}
                    skills={skillsBySlot.get(activeAssistant.slot_id)}
                    canManage
                    onRemoveSkill={(skill) => handleRemoveMemberSkill(activeAssistant, skill)}
                    onListUpdated={refreshSkillLists}
                    catalog={skillCatalog}
                    onAddSkill={ipcBridge.team?.setAgentSkills ? () => setAssignTarget(activeAssistant) : undefined}
                  />
                )}
                <SkillRequestsButton
                  pendingCount={skillRequests.pendingCount}
                  open={skillPanelOpen}
                  buttonRef={skillRequestsBtnRef}
                  onClick={toggleSkillRequestsPanel}
                />
                {assistants.length > 1 && <TeamViewToggle value={viewMode} onChange={setViewMode} />}
              </div>
            ) : undefined
          }
          headerLeading={
            <span className='inline-flex w-16px h-16px items-center justify-center shrink-0 leading-none text-t-primary'>
              <Peoples theme='outline' size='16' fill='currentColor' style={{ lineHeight: 0 }} />
            </span>
          }
        >
          <div className='relative flex h-full w-full min-w-0 flex-col'>
            <TeamWarmupOverlay
              phase={warmupPhase}
              assistants={assistants}
              runtimeStatus={warmupRuntimeStatus}
              colorOf={colorOf}
              onRetry={onRetryWarmup}
            />
            <div
              className='relative flex flex-1 min-h-0 min-w-0'
              data-testid='team-content-stage'
              // P5-1593: the stored tier only applies to the single-chat view; the
              // parallel and board views always render full width.
              data-width-mode={isSingleView ? contentWidth : 'full'}
            >
              {viewMode === 'board' ? (
                // 看板视图：只读展现全队 mailbox 与 task-board（P5-1593：满宽，不包内容宽度框）。
                <TeamActivityView
                  team={team}
                  canManageSkills
                  onRemoveTaskSkill={handleRemoveTaskSkill}
                  skillCatalog={skillCatalog}
                />
              ) : isSingleView ? (
                // 单聊视图：全屏显示当前选中成员（activeSlotId），找不到时回退到 Leader。
                (() => {
                  const assistant =
                    assistants.find((candidate) => candidate.slot_id === activeSlotId) ??
                    leadAssistant ??
                    assistants[0];
                  if (!assistant) return null;
                  const isLeaderSlot = assistant.slot_id === leadAssistant?.slot_id;
                  return (
                    <ContentWidthFrame width={contentWidth} testId='team-content-measure'>
                      <div className='flex-1 h-full'>
                        <AssistantChatSlot
                          assistant={assistant}
                          team_id={team.id}
                          isLeader={isLeaderSlot}
                          color={colorOf(assistant.slot_id)}
                          isFullscreen
                          onToggleFullscreen={() => setViewMode('parallel')}
                          teamRunView={teamRun.state}
                          onTeamRunAck={teamRun.applyAck}
                          onTeamSlotPaused={teamRun.applyLocalPause}
                          onRunStateStale={teamRun.reconcile}
                          warmupStatus={warmupRuntimeStatus.get(assistant.slot_id)?.status}
                          fallbackAvailability={
                            isLeaderSlot
                              ? teamWarmupPhaseAvailability(warmupPhase)
                              : assistant.context_reset.availability
                          }
                          warmupDisabled={isWarmingUp}
                          longRunConfirm={isLeaderSlot ? longRunConfirmNode : undefined}
                        />
                      </div>
                    </ContentWidthFrame>
                  );
                })()
              ) : (
                // 并行视图：P5-1593 满宽（不再包内容宽度框），列容器直接占满 stage。
                <div className='relative flex flex-col flex-1 h-full min-h-0 min-w-0 w-full'>
                  {showLeftArrow && (
                    <div
                      className='absolute start-0 top-0 bottom-0 w-48px z-20 flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 transition-opacity'
                      style={{ background: 'linear-gradient(90deg, var(--color-bg-1) 40%, transparent)' }}
                      onClick={scrollToPrev}
                    >
                      <div
                        className='w-32px h-32px rd-full flex items-center justify-center'
                        style={{ background: 'rgba(0,0,0,0.5)', lineHeight: 0 }}
                      >
                        <Left size='24' fill='#fff' />
                      </div>
                    </div>
                  )}
                  <div
                    ref={scrollContainerRef}
                    className='flex h-full w-full min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:none]'
                    style={{ scrollSnapType: 'x proximity' }}
                  >
                    {assistants.map((assistant, index) => {
                      const isSingle = assistants.length <= 2;
                      const isLeaderSlot = assistant.slot_id === leadAssistant?.slot_id;
                      const isLastColumn = index === assistants.length - 1;
                      return (
                        <div
                          key={assistant.slot_id}
                          ref={(el) => {
                            assistantRefs.current[assistant.slot_id] = el;
                          }}
                          data-slot-id={assistant.slot_id}
                          data-role={isLeaderSlot ? 'leader' : 'member'}
                          // 列间灰色隔离线：除最后一列外，右侧加一条分隔线，避免多列浅底粘连看不清边界。
                          className={`relative h-full ${isLastColumn ? '' : 'border-e border-solid border-[color:var(--border-base)]'}`}
                          style={
                            parallelColumnStyle ?? {
                              // 移动端/未启用设置时保留原自适应行为。
                              flex: '1 1 400px',
                              minWidth: isSingle ? '240px' : '400px',
                              scrollSnapAlign: 'start',
                            }
                          }
                        >
                          <AssistantChatSlot
                            assistant={assistant}
                            team_id={team.id}
                            isLeader={isLeaderSlot}
                            color={colorOf(assistant.slot_id)}
                            onToggleFullscreen={() => {
                              switchTab(assistant.slot_id);
                              setViewMode('single');
                            }}
                            teamRunView={teamRun.state}
                            onTeamRunAck={teamRun.applyAck}
                            onTeamSlotPaused={teamRun.applyLocalPause}
                            onRunStateStale={teamRun.reconcile}
                            warmupStatus={warmupRuntimeStatus.get(assistant.slot_id)?.status}
                            fallbackAvailability={
                              isLeaderSlot
                                ? teamWarmupPhaseAvailability(warmupPhase)
                                : assistant.context_reset.availability
                            }
                            warmupDisabled={isWarmingUp}
                            longRunConfirm={isLeaderSlot ? longRunConfirmNode : undefined}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {showRightArrow && (
                    <div
                      className='absolute end-0 top-0 bottom-0 w-48px z-20 flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 transition-opacity'
                      style={{ background: 'linear-gradient(270deg, var(--color-bg-1) 40%, transparent)' }}
                      onClick={scrollToNext}
                    >
                      <div
                        className='w-32px h-32px rd-full flex items-center justify-center'
                        style={{ background: 'rgba(0,0,0,0.5)', lineHeight: 0 }}
                      >
                        <Right size='24' fill='#fff' />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </ChatLayout>
        {skillPanelOpen && skillRequests.supported && (
          <SkillRequestsPanel
            anchorRef={skillPanelAnchorRef}
            requests={skillRequests}
            identity={skillIdentity}
            catalog={skillCatalog}
            onClose={closeSkillPanel}
          />
        )}
      </TeamIdentityProvider>
    </TeamPermissionProvider>
  );
};

const TeamPage: React.FC<Props> = ({ team }) => {
  const { t } = useTranslation();
  const { phase: warmupPhase, runtimeStatus: warmupRuntimeStatus, retry: retryWarmup } = useTeamWarmup(team.id);
  const {
    statusMap,
    membershipMutationBusy,
    addAssistant,
    renameAssistant,
    removeAssistant,
    updateAssistantRules,
    setLeader,
    mutateTeam,
  } = useTeamSession(team, warmupPhase);
  const { user } = useAuth();
  const { mutate: globalMutate } = useSWRConfig();
  const defaultSlotId = team.assistants[0]?.slot_id ?? '';

  const handleRemoveAssistantWithConfirm = useCallback(
    (slot_id: string) => {
      if (membershipMutationBusy) return;

      const doRemoveAssistant = async () => {
        try {
          await removeAssistant(slot_id);
          Message.success(t('common.deleteSuccess'));
        } catch (error) {
          Message.error(String(error));
        }
      };
      // 移除成员一律二次确认；成员正在工作中时用更强的措辞提示会打断其工作。
      const status = statusMap.get(slot_id)?.status;
      const isActive = status === 'active';
      Modal.confirm({
        title: t('team.removeAgent.confirmTitle', { defaultValue: 'Remove team member' }),
        content: isActive
          ? t('team.removeAgent.confirmContentActive', {
              defaultValue: 'This member is working. Remove it anyway? Its current work will be interrupted.',
            })
          : t('team.removeAgent.confirmContent', { defaultValue: 'Remove this member from the team?' }),
        okButtonProps: { status: 'danger' },
        onOk: doRemoveAssistant,
      });
    },
    [membershipMutationBusy, statusMap, removeAssistant, t]
  );

  /**
   * 换 Leader（#4269）。不做乐观更新：成功后用 mutateTeam 拉回权威 role；409 表示团队
   * 正在跑，明确提示且保持原 Leader。
   *
   * Swap the leader (#4269). No optimistic update — mutateTeam refetches the authoritative
   * role after success; a 409 means an active run and leaves the current leader untouched.
   */
  const handleSetLeader = useCallback(
    async (slot_id: string) => {
      try {
        await setLeader(slot_id);
        Message.success(t('team.setLeaderSuccess', { defaultValue: 'Leader changed' }));
      } catch (error) {
        const kind = classifyLeaderSwapError(error);
        Message.error(
          kind === 'alreadyLeader'
            ? t('team.setLeaderAlreadyLeader', { defaultValue: 'This member is already the leader' })
            : kind === 'busy'
              ? t('team.setLeaderBusy', { defaultValue: 'Team is running; try again when it is idle' })
              : t('team.setLeaderFailed', { defaultValue: 'Failed to change the leader' })
        );
      }
    },
    [setLeader, t]
  );

  const handleRenameTeam = useCallback(
    async (new_name: string): Promise<boolean> => {
      try {
        await ipcBridge.team.renameTeam.invoke({ id: team.id, name: new_name });
        await mutateTeam();
        await globalMutate(`teams/${user?.id ?? 'system_default_user'}`);
        return true;
      } catch (error) {
        console.error('Failed to rename team:', error);
        return false;
      }
    },
    [team.id, mutateTeam, globalMutate, user]
  );

  // P5-1586: slot existence, single-flight save and error surfacing live in the hook.
  const {
    open: rulesModalOpen,
    initialRules: rulesModalInitialRules,
    memberName: rulesModalMemberName,
    disabledReason: rulesModalDisabledReason,
    saving: rulesModalSaving,
    openForSlot: handleEditRules,
    cancel: closeRulesModal,
    save: handleSaveMemberRules,
  } = useMemberRulesModal({ assistants: team.assistants, updateAssistantRules });

  return (
    <TeamTabsProvider
      assistants={team.assistants}
      statusMap={statusMap}
      defaultActiveSlotId={defaultSlotId}
      team_id={team.id}
      addAssistant={addAssistant}
      renameAssistant={renameAssistant}
      removeAssistant={handleRemoveAssistantWithConfirm}
      setLeader={handleSetLeader}
      membershipMutationBusy={membershipMutationBusy}
    >
      <TeamPageContent
        team={team}
        onRenameTeam={handleRenameTeam}
        warmupPhase={warmupPhase}
        warmupRuntimeStatus={warmupRuntimeStatus}
        onRetryWarmup={retryWarmup}
        mutateTeam={mutateTeam}
        onEditRules={handleEditRules}
      />
      <MemberRulesModal
        open={rulesModalOpen}
        initialRules={rulesModalInitialRules}
        memberName={rulesModalMemberName}
        disabledReason={rulesModalDisabledReason}
        submitting={rulesModalSaving}
        onCancel={closeRulesModal}
        onSave={(rules) => void handleSaveMemberRules(rules)}
      />
    </TeamTabsProvider>
  );
};

export default TeamPage;
