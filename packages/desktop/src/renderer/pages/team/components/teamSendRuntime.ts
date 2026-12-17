import { ipcBridge } from '@/common';
import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type { ConversationCommandQueueRuntimeGate } from '@/renderer/pages/conversation/platforms/useConversationCommandQueue';
import type { ITeamSlotWork, TeamMessageEnqueueStatus, TeamSlotBlockedReason } from '@/common/types/team/teamTypes';
import type { ChatFileRef } from '@/common/types/chatFile';
import type { TeamRunReconcileResult, TeamRunViewState } from '../hooks/useTeamRunView';

export type TeamSendBoxRuntime = {
  runtimeGate: ConversationCommandQueueRuntimeGate;
  loading: boolean;
  queuedCount: number;
  statusText?: string;
  startedAtMs: number | null;
  onStop?: () => Promise<void>;
  onInterruptSend?: (payload: { input: string; files: ChatFileRef[] }) => Promise<void>;
  /**
   * Present only when the slot is in `runtime_failed`; triggers a directed
   * per-member attach retry (NOT warmupSession/ensure_session).
   */
  onRetryStart?: () => Promise<void>;
  /**
   * True when this slot's runtime attach failed (`blocked_reason === 'runtime_failed'`).
   * Send boxes use it to suppress automatic warmup/attach; only the explicit
   * retry-start button may retry.
   */
  runtimeFailed?: boolean;
  /** True when this slot is the team's active/selected tab; drives sendbox focus. */
  isActive?: boolean;
  /** Called when this slot's sendbox gains focus, to sync tab selection. */
  onFocus?: () => void;
};

/**
 * Build the send-box "retry start" handler. Calls the directed per-member
 * attach route so a single failed teammate runtime is retried in place,
 * without re-running the whole-team ensure/warmup.
 */
export const buildTeamRetryStartHandler =
  ({ team_id, slot_id }: { team_id: string; slot_id: string }): (() => Promise<void>) =>
  async () => {
    await ipcBridge.team.attachAgent.invoke({ team_id, slot_id });
  };

type BuildTeamSendRuntimeOptions = {
  slot_id: string;
  runView: TeamRunViewState;
  statusText?: string;
  onStop?: () => Promise<void>;
  /**
   * True when the team session was idle-reclaimed (see
   * `TeamRunViewState.sessionStopped`). Stopped is recoverable-and-sendable: the
   * next send triggers lazy recovery, so the gate stays open and no spinner is
   * shown, regardless of any stale `session_stopped` slot work.
   */
  sessionStopped?: boolean;
};

type PauseSlotWorkParams = {
  team_id: string;
  team_run_id: string;
  slot_id: string;
  reason: 'user_stop';
};

type BuildTeamStopHandlerOptions = {
  team_id: string;
  slot_id: string;
  runView: TeamRunViewState;
  pauseSlotWork: (params: PauseSlotWorkParams) => Promise<void>;
  onStopSucceeded?: () => void;
  onStopFailed?: () => void;
  onRunStateStale?: () => Promise<TeamRunReconcileResult>;
};

// `session_stopped` is intentionally NOT fatal: an idle-reclaimed session is
// recoverable and must stay sendable so the lazy-recovery send path can fire.
// A stale `session_stopped` slot still shows the stopped status text (see
// `buildTeamWorkStatusText`) but no longer blocks sending.
const FATAL_BLOCK_REASONS = new Set<TeamSlotBlockedReason>(['runtime_failed', 'removing']);

type TeamWorkStatusTextFormatters = {
  processing: () => string;
  processingWithQueued: (count: number) => string;
  runtimeStarting: () => string;
  runtimeFailed: () => string;
  removing: () => string;
  sessionStopped: () => string;
};

export const getTeamWorkQueuedCount = (work?: ITeamSlotWork): number =>
  (work?.queued_foreground_count ?? 0) + (work?.queued_background_count ?? 0);

/**
 * BUG-046: a send ack with `enqueue_status === 'steered'` means the message was
 * folded into the target's already-running turn — show "inserted" instead of
 * leaving the user with the queued/processing hint. Unknown statuses (and
 * `queued` / `accepted` / `blocked_runtime_starting`) need no ack toast.
 */
export const getTeamSendAckHintKey = (status: TeamMessageEnqueueStatus | undefined): string | null =>
  status === 'steered' ? 'team.work.steeredInserted' : null;

const isTeamWorkProcessing = (work?: ITeamSlotWork): boolean => {
  if (work?.state === 'starting' || work?.state === 'running') return true;
  return work?.state === 'queued' && getTeamWorkQueuedCount(work) > 0;
};

/**
 * BUG-088: slot work bound to a run the view no longer tracks is residual state
 * from a superseded run (its terminal slot event was missed). It must not keep
 * the spinner, the queued hint or the elapsed timer alive; the next run-state
 * reconcile drops it from the source of truth.
 */
const isResidualWorkFromSupersededRun = (work: ITeamSlotWork | undefined, runView: TeamRunViewState): boolean => {
  const activeRunId = runView.activeRun?.team_run_id;
  const workRunId = work?.team_run_id;
  return Boolean(activeRunId && workRunId && activeRunId !== workRunId);
};

export const buildTeamWorkStatusText = (
  work: ITeamSlotWork | undefined,
  format: TeamWorkStatusTextFormatters
): string | undefined => {
  switch (work?.blocked_reason) {
    case 'runtime_starting':
      return format.runtimeStarting();
    case 'runtime_failed':
      return format.runtimeFailed();
    case 'removing':
      return format.removing();
    case 'session_stopped':
      return format.sessionStopped();
    default:
      break;
  }

  if (work?.state === 'paused') return undefined;

  const queuedCount = getTeamWorkQueuedCount(work);
  if (work?.state === 'starting' || work?.state === 'running') {
    return queuedCount > 0 ? format.processingWithQueued(queuedCount) : undefined;
  }

  if (queuedCount > 0) {
    return format.processing();
  }

  return undefined;
};

export const isStaleTeamRunPauseError = (error: unknown): boolean => {
  return (
    isBackendHttpError(error) &&
    error.status === 400 &&
    error.code === 'BAD_REQUEST' &&
    (error.backendMessage.includes('no active team run to pause') || error.backendMessage.includes('is not active'))
  );
};

export const buildTeamStopHandler = ({
  team_id,
  slot_id,
  runView,
  pauseSlotWork,
  onStopSucceeded,
  onStopFailed,
  onRunStateStale,
}: BuildTeamStopHandlerOptions): (() => Promise<void>) => {
  return async () => {
    const activeRun = runView.activeRun;
    if (!activeRun) return;

    const work = runView.slotWorkBySlot[slot_id];
    const hasSlotWork =
      Boolean(work?.active_turn_id) ||
      (work?.queued_foreground_count ?? 0) > 0 ||
      (work?.queued_background_count ?? 0) > 0 ||
      work?.state === 'starting' ||
      work?.state === 'running' ||
      work?.state === 'paused';
    if (!hasSlotWork) return;

    try {
      await pauseSlotWork({
        team_id,
        team_run_id: activeRun.team_run_id,
        slot_id,
        reason: 'user_stop',
      });
      onStopSucceeded?.();
      void onRunStateStale?.();
    } catch (error) {
      console.warn('[TeamChatView] pause slot work failed', error);
      if (isStaleTeamRunPauseError(error)) {
        const reconciled = await onRunStateStale?.();
        if (!reconciled || reconciled === 'failed') onStopFailed?.();
        return;
      }
      onStopFailed?.();
    }
  };
};

export const buildTeamSendRuntime = ({
  slot_id,
  runView,
  statusText,
  onStop,
  sessionStopped,
}: BuildTeamSendRuntimeOptions): TeamSendBoxRuntime => {
  const work = runView.slotWorkBySlot[slot_id];
  const queuedCount = getTeamWorkQueuedCount(work);
  const residualWork = isResidualWorkFromSupersededRun(work, runView);
  const fatalBlock = work?.blocked_reason ? FATAL_BLOCK_REASONS.has(work.blocked_reason) : false;
  // Stopped session: force the recoverable-stopped shape — keep the gate open
  // and suppress the spinner, overriding any residual fatal block or active work.
  const effectiveFatalBlock = sessionStopped ? false : fatalBlock;
  const loading = sessionStopped ? false : !fatalBlock && !residualWork && isTeamWorkProcessing(work);
  return {
    loading,
    runtimeFailed: Boolean(!sessionStopped && work?.blocked_reason === 'runtime_failed'),
    // Residual state from a superseded run is not worth showing: the queued
    // hint and the elapsed clock would describe a turn that already ended.
    queuedCount: residualWork && !sessionStopped ? 0 : queuedCount,
    statusText: residualWork && !sessionStopped ? undefined : statusText,
    startedAtMs: residualWork ? null : (work?.active_turn_started_at_ms ?? null),
    runtimeGate: {
      hydrated: true,
      canSendMessage: !effectiveFatalBlock,
      isProcessing: false,
    },
    onStop,
  };
};
