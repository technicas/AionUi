import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Message } from '@arco-design/web-react';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import AionrsSendBox from '@/renderer/pages/conversation/platforms/aionrs/AionrsSendBox';
import type { AionrsModelSelection } from '@/renderer/pages/conversation/platforms/aionrs/useAionrsModelSelection';
import type { TeamSendBoxRuntime } from '@/renderer/pages/team/components/teamSendRuntime';

const {
  ensureConversationRuntimeMock,
  sendMessageInvokeMock,
  translateMock,
  useTeamPermissionMock,
  setSendBoxHandlerMock,
  markSendFailedMock,
  markSendStartedMock,
  markSendAcceptedMock,
  sendBoxPropsSpy,
  enqueueMock,
  clearFilesMock,
  draftMutateMock,
  draftContentRef,
  runtimeViewIsProcessingRef,
  runtimeSupportsMidturnRef,
  sendModeRef,
  usageRef,
  slashCatalogOptionsSpy,
} = vi.hoisted(() => ({
  ensureConversationRuntimeMock: vi.fn().mockResolvedValue({ recovered: false, config_options: [], runtime: null }),
  sendMessageInvokeMock: vi.fn().mockResolvedValue(undefined),
  translateMock: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  useTeamPermissionMock: vi.fn(),
  setSendBoxHandlerMock: vi.fn(),
  markSendFailedMock: vi.fn(),
  markSendStartedMock: vi.fn(),
  markSendAcceptedMock: vi.fn(),
  sendBoxPropsSpy: vi.fn(),
  enqueueMock: vi.fn(),
  clearFilesMock: vi.fn(),
  draftMutateMock: vi.fn(),
  draftContentRef: { current: '' },
  runtimeViewIsProcessingRef: { current: false },
  runtimeSupportsMidturnRef: { current: false },
  sendModeRef: { current: 'queue' as 'queue' | 'immediate' },
  usageRef: { current: null as null | { tokenUsage: { total_tokens: number }; context_limit: number } },
  slashCatalogOptionsSpy: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      sendMessage: {
        invoke: sendMessageInvokeMock,
      },
      stop: {
        invoke: vi.fn().mockResolvedValue(undefined),
      },
    },
  },
}));

vi.mock('@/renderer/components/chat/SendBox', () => ({
  default: ({
    onSend,
    onChange,
    active,
    onFocused,
    disabled,
    sendDisabled,
    rightTools,
    sendButtonPrefix,
    topRightOverlay,
    onAddToDraft,
    addToDraftDisabled,
    selectedSessions,
    onSelectedSessionsChange,
    crossSessionEnabled,
    isTeamConversation,
    teamMentionMembers,
  }: {
    onSend: (message: string) => Promise<void>;
    onChange?: (value: string) => void;
    active?: boolean;
    onFocused?: () => void;
    disabled?: boolean;
    sendDisabled?: boolean;
    rightTools?: React.ReactNode;
    sendButtonPrefix?: React.ReactNode;
    topRightOverlay?: React.ReactNode;
    onAddToDraft?: () => void;
    addToDraftDisabled?: boolean;
    selectedSessions?: Array<{ id: string }>;
    onSelectedSessionsChange?: (sessions: Array<{ id: string }>) => void;
    crossSessionEnabled?: boolean;
    isTeamConversation?: boolean;
    teamMentionMembers?: Array<{
      slot_id: string;
      conversation_id: string;
      name: string;
      role: string;
      backend?: string;
    }>;
  }) => {
    sendBoxPropsSpy({
      active,
      onFocused,
      disabled,
      sendDisabled,
      onAddToDraft,
      addToDraftDisabled,
      selectedSessions,
      onSelectedSessionsChange,
      crossSessionEnabled,
      isTeamConversation,
      teamMentionMembers,
    });
    return (
      <div>
        {rightTools}
        {sendButtonPrefix}
        {topRightOverlay}
        <button type='button' onClick={() => onChange?.('hello')}>
          change
        </button>
        <button
          type='button'
          onClick={() => {
            // Models the Enter-key submit path: in the real component Enter
            // reaches `onSend` regardless of the button's visual `sendDisabled`
            // state — the parent decides whether to block+toast.
            void onSend('Hello').catch(() => {});
          }}
        >
          send
        </button>
      </div>
    );
  },
}));

vi.mock('@/renderer/components/agent/AgentModeSelector', () => ({ default: () => null }));
vi.mock('@/renderer/components/agent/ContextUsageIndicator', () => ({
  default: ({ tokenUsage, context_limit }: { tokenUsage: { total_tokens: number }; context_limit: number }) => (
    <div data-testid='context-usage-indicator' data-total={tokenUsage.total_tokens} data-limit={context_limit} />
  ),
}));
vi.mock('@/renderer/components/chat/CommandQueuePanel', () => ({ default: () => null }));
vi.mock('@/renderer/components/chat/MobileActionSheet', () => ({
  default: () => null,
  useAttachEntry: () => ({ entries: [], hiddenFileInput: null }),
}));
vi.mock('@/renderer/components/chat/ThoughtDisplay', () => ({
  default: ({ onRetryStart }: { onRetryStart?: () => void }) =>
    onRetryStart ? (
      <button type='button' data-testid='retry-start' onClick={onRetryStart}>
        retry
      </button>
    ) : null,
}));
vi.mock('@/renderer/components/media/FileAttachButton', () => ({ default: () => null }));
vi.mock('@/renderer/components/media/FilePreview', () => ({ default: () => null }));
vi.mock('@/renderer/components/media/HorizontalFileList', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/renderer/hooks/agent/useAcpConfigOptions', () => ({
  classifyConfigSetError: () => 'unknown',
  useAcpConfigOptions: () => ({
    setStatus: { state: 'idle' },
    mode: null,
    model: null,
    thoughtLevel: null,
    reload: vi.fn(),
    setConfigOption: vi.fn(),
  }),
}));
vi.mock('@/renderer/hooks/context/ConversationContext', () => ({
  useConversationContextSafe: () => ({
    loadedSkills: [],
    loadedMcpStatuses: [],
  }),
}));
vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => ({ isMobile: false }),
}));
vi.mock('@/renderer/hooks/chat/useAutoTitle', () => ({
  useAutoTitle: () => ({
    checkAndUpdateTitle: vi.fn(),
  }),
}));
vi.mock('@/renderer/hooks/chat/useSendBoxDraft', () => ({
  getSendBoxDraftHook: () => () => ({
    data: {
      atPath: [],
      uploadFile: [],
      content: draftContentRef.current,
    },
    mutate: draftMutateMock,
  }),
}));
vi.mock('@/renderer/hooks/chat/useSendBoxFiles', () => ({
  useSendBoxFiles: () => ({
    handleFilesAdded: vi.fn(),
    clearFiles: clearFilesMock,
  }),
  createSetUploadFile: () => vi.fn(),
}));
vi.mock('@/renderer/hooks/chat/useSlashCommands', () => ({
  useSlashCommandCatalog: (_conversationId: string, options: unknown) => {
    slashCatalogOptionsSpy(options);
    return { commands: [], loading: false };
  },
}));
vi.mock('@/renderer/hooks/file/useOpenFileSelector', () => ({
  useOpenFileSelector: () => ({
    openFileSelector: vi.fn(),
    onSlashBuiltinCommand: vi.fn(),
  }),
}));
vi.mock('@/renderer/hooks/ui/useLatestRef', () => ({
  useLatestRef: <T,>(value: T) => ({ current: value }),
}));
vi.mock('@/renderer/pages/conversation/platforms/useConversationCommandQueue', () => ({
  useConversationCommandQueue: () => ({
    items: [],
    isPaused: false,
    isInteractionLocked: false,
    hasPendingCommands: false,
    enqueue: enqueueMock,
    remove: vi.fn(),
    clear: vi.fn(),
    reorder: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    lockInteraction: vi.fn(),
    unlockInteraction: vi.fn(),
    resetActiveExecution: vi.fn(),
  }),
}));
vi.mock('@/renderer/pages/conversation/runtime/useConversationRuntimeView', () => ({
  useConversationRuntimeView: () => ({
    hydrated: true,
    canSendMessage: true,
    get isProcessing() {
      return runtimeViewIsProcessingRef.current;
    },
    get supportsMidturnDelivery() {
      return runtimeSupportsMidturnRef.current;
    },
    state: 'idle',
    markSendStarted: markSendStartedMock,
    markSendAccepted: markSendAcceptedMock,
    markSendFailed: markSendFailedMock,
  }),
}));
vi.mock('@/renderer/hooks/chat/useChatSendMode', () => ({
  useChatSendMode: () => [sendModeRef.current, vi.fn()],
}));

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn().mockResolvedValue({
    extra: {
      workspace: '/tmp/workspace',
    },
  }),
}));
vi.mock('@/renderer/pages/conversation/utils/conversationCreateError', () => ({
  getConversationRuntimeWorkspaceErrorMessage: () => 'workspace failed',
}));
vi.mock('@/renderer/pages/conversation/utils/ensureConversationRuntime', () => ({
  ensureConversationRuntime: ensureConversationRuntimeMock,
}));
vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({
    setSendBoxHandler: setSendBoxHandlerMock,
  }),
}));
vi.mock('@/renderer/pages/team/hooks/TeamPermissionContext', () => ({
  useTeamPermission: useTeamPermissionMock,
}));
vi.mock('@/renderer/services/FileService', () => ({
  allSupportedExts: [],
}));
vi.mock('@/renderer/utils/emitter', () => ({
  emitter: {
    emit: vi.fn(),
  },
  useAddEventListener: vi.fn(),
}));
vi.mock('@/renderer/utils/file/fileSelection', () => ({
  mergeFileSelectionItems: vi.fn((items: unknown[]) => items),
}));
vi.mock('@/renderer/utils/file/messageFiles', () => ({
  collectChatFileRefs: () => [],
  splitChatFileRefs: () => ({ uploadFiles: [], atPath: [] }),
}));
vi.mock('@arco-design/web-react', () => ({
  Message: {
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
  },
  Tag: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type='button' onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));
vi.mock('@icon-park/react', () => ({
  Brain: () => null,
  MagicHat: () => null,
  Shield: () => null,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: translateMock }),
}));
vi.mock('@/renderer/pages/conversation/platforms/aionrs/useAionrsMessage', () => ({
  useAionrsMessage: () => ({
    thought: { subject: '', description: '' },
    running: false,
    tokenUsage: usageRef.current?.tokenUsage ?? null,
    context_limit: usageRef.current?.context_limit ?? 0,
    setActiveMsgId: vi.fn(),
    setWaitingResponse: vi.fn(),
    resetState: vi.fn(),
  }),
}));

const modelSelection = {
  current_model: {
    provider_id: 'openai',
    model: 'gpt-4.1',
    use_model: 'openai/gpt-4.1',
  },
} as AionrsModelSelection;

describe('AionrsSendBox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runtimeViewIsProcessingRef.current = false;
    runtimeSupportsMidturnRef.current = false;
    sendModeRef.current = 'queue';
    ensureConversationRuntimeMock.mockResolvedValue({ recovered: false, config_options: [], runtime: null });
    useTeamPermissionMock.mockReturnValue(null);
    draftContentRef.current = '';
    runtimeViewIsProcessingRef.current = false;
    usageRef.current = null;
  });

  it('mounts the context usage indicator when the hook reports token usage', () => {
    usageRef.current = { tokenUsage: { total_tokens: 1234 }, context_limit: 0 };

    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);

    const indicator = screen.getByTestId('context-usage-indicator');
    expect(indicator.getAttribute('data-total')).toBe('1234');
    // No window reported → context_limit stays 0 (hollow ring, no percentage).
    expect(indicator.getAttribute('data-limit')).toBe('0');
  });

  it('renders no indicator before any usage is reported', () => {
    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);

    expect(screen.queryByTestId('context-usage-indicator')).toBeNull();
  });

  it('does not warm up team session when draft content changes', async () => {
    const warmupSession = vi.fn().mockResolvedValue(undefined);
    useTeamPermissionMock.mockReturnValue({
      isTeamMode: true,
      isLeaderAgent: true,
      leaderConversationId: 'conv-1',
      allConversationIds: ['conv-1'],
      propagateMode: vi.fn(),
      warmupSession,
    });

    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
    await waitFor(() => {
      expect(warmupSession).toHaveBeenCalled();
    });
    warmupSession.mockClear();

    await act(async () => {
      screen.getByRole('button', { name: 'change' }).click();
    });

    expect(warmupSession).not.toHaveBeenCalled();
  });

  it('still warms up team session before sending', async () => {
    const warmupSession = vi.fn().mockResolvedValue(undefined);
    useTeamPermissionMock.mockReturnValue({
      isTeamMode: true,
      isLeaderAgent: true,
      leaderConversationId: 'conv-1',
      allConversationIds: ['conv-1'],
      propagateMode: vi.fn(),
      warmupSession,
    });

    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
    await waitFor(() => {
      expect(warmupSession).toHaveBeenCalled();
    });
    warmupSession.mockClear();

    await act(async () => {
      screen.getByRole('button', { name: 'send' }).click();
    });

    await waitFor(() => {
      expect(warmupSession).toHaveBeenCalledTimes(1);
    });
  });

  it('does not start standalone runtime while preparing a team conversation', async () => {
    const warmupSession = vi.fn().mockResolvedValue(undefined);
    useTeamPermissionMock.mockReturnValue({
      isTeamMode: true,
      isLeaderAgent: true,
      leaderConversationId: 'conv-1',
      allConversationIds: ['conv-1'],
      propagateMode: vi.fn(),
      warmupSession,
    });

    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);

    await waitFor(() => {
      expect(warmupSession).toHaveBeenCalled();
    });
    expect(ensureConversationRuntimeMock).not.toHaveBeenCalled();
  });

  it('uses runtime ensure instead of legacy warmup for standalone runtime preparation', async () => {
    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);

    await waitFor(() => {
      expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1');
    });
  });

  it('suppresses visible error and preserves runtime gate for active-turn busy conflicts', async () => {
    sendMessageInvokeMock.mockRejectedValue(
      new BackendHttpError({
        method: 'POST',
        path: '/api/conversations/conv-1/messages',
        status: 409,
        body: { success: false, code: 'CONFLICT', error: 'conversation conv-1 is already running' },
      })
    );

    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
    await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

    await act(async () => {
      screen.getByRole('button', { name: 'send' }).click();
    });

    await waitFor(() => {
      expect(sendMessageInvokeMock).toHaveBeenCalledTimes(1);
    });
    expect(markSendFailedMock).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'busy_conflict', busyKind: 'active_turn' })
    );
    expect(Message.error).not.toHaveBeenCalled();
  });

  it('passes teamRuntime.isActive and onFocus down to SendBox as active/onFocused', () => {
    const onFocus = vi.fn();
    render(
      <AionrsSendBox
        conversation_id='conv-1'
        modelSelection={modelSelection}
        teamRuntime={{ loading: false, startedAtMs: null, isActive: true, onFocus } as unknown as TeamSendBoxRuntime}
      />
    );
    const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as { active?: boolean; onFocused?: () => void };
    expect(props.active).toBe(true);
    props.onFocused?.();
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  describe('mid-turn interjection controls', () => {
    it('queues the draft while replying instead of rejecting it', async () => {
      runtimeViewIsProcessingRef.current = true;
      draftContentRef.current = 'hello world';
      enqueueMock.mockReturnValue({ id: 'q-busy', input: 'Hello', files: [], created_at: 0 });

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as { sendDisabled?: boolean };
      expect(props.sendDisabled).toBe(true);

      await act(async () => {
        screen.getByRole('button', { name: 'send' }).click();
      });

      expect(sendMessageInvokeMock).not.toHaveBeenCalled();
      expect(enqueueMock).toHaveBeenCalledWith({ input: 'Hello', files: [] });
      expect(clearFilesMock).toHaveBeenCalled();
      expect(Message.warning).not.toHaveBeenCalled();
    });

    it('falls back to the queue with a notice when immediate mode is unsupported', async () => {
      runtimeViewIsProcessingRef.current = true;
      runtimeSupportsMidturnRef.current = false;
      sendModeRef.current = 'immediate';
      enqueueMock.mockReturnValue({ id: 'q-immediate', input: 'Hello', files: [], created_at: 0 });

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      await act(async () => {
        screen.getByRole('button', { name: 'send' }).click();
      });

      expect(sendMessageInvokeMock).not.toHaveBeenCalled();
      expect(enqueueMock).toHaveBeenCalledWith({ input: 'Hello', files: [] });
      expect(Message.warning).toHaveBeenCalledWith('This agent cannot accept an immediate insert; queued instead.');
    });

    it('delivers mid-turn when immediate mode is selected and the runtime supports it', async () => {
      runtimeViewIsProcessingRef.current = true;
      runtimeSupportsMidturnRef.current = true;
      sendModeRef.current = 'immediate';
      sendMessageInvokeMock.mockResolvedValue({ turn_id: 'turn-1', runtime: null, msg_id: 'msg-1' });

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      await act(async () => {
        screen.getByRole('button', { name: 'send' }).click();
      });

      await waitFor(() => expect(sendMessageInvokeMock).toHaveBeenCalledTimes(1));
      expect(enqueueMock).not.toHaveBeenCalled();
      expect(Message.warning).not.toHaveBeenCalled();
    });

    it('sends normally while idle', async () => {
      runtimeViewIsProcessingRef.current = false;

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as { sendDisabled?: boolean };
      expect(props.sendDisabled).toBe(false);

      await act(async () => {
        screen.getByRole('button', { name: 'send' }).click();
      });

      await waitFor(() => {
        expect(sendMessageInvokeMock).toHaveBeenCalledTimes(1);
      });
      expect(enqueueMock).not.toHaveBeenCalled();
      expect(Message.warning).not.toHaveBeenCalled();
    });

    it('shows the add-to-draft-box entry with a non-empty draft while replying, and clicking it enqueues without executing', async () => {
      runtimeViewIsProcessingRef.current = true;
      draftContentRef.current = 'hello world';

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as { onAddToDraft?: () => void };
      expect(props.onAddToDraft).toBeDefined();
      await act(async () => {
        props.onAddToDraft?.();
      });

      expect(enqueueMock).toHaveBeenCalledWith({ input: 'hello world', files: [], sessions: undefined });
      expect(sendMessageInvokeMock).not.toHaveBeenCalled();
      expect(clearFilesMock).toHaveBeenCalled();
      const updater = draftMutateMock.mock.calls.at(-1)?.[0] as (prev: { content: string }) => { content: string };
      expect(updater({ content: 'hello world' })).toEqual(expect.objectContaining({ content: '' }));
    });

    it('carries `@@` session references into the draft box and clears them from the send box', async () => {
      // The draft box is where the references are most likely to be lost:
      // enqueue rebuilds the item, and a message that reaches the agent without
      // its session block fails silently on both sides.
      runtimeViewIsProcessingRef.current = true;
      draftContentRef.current = 'hello world';

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      type SessionProps = {
        onAddToDraft?: () => void;
        onSelectedSessionsChange?: (sessions: Array<{ id: string }>) => void;
        selectedSessions?: Array<{ id: string }>;
      };
      const latestProps = (): SessionProps => sendBoxPropsSpy.mock.calls.at(-1)?.[0] as SessionProps;

      await act(async () => {
        latestProps().onSelectedSessionsChange?.([{ id: 'conv_target' }]);
      });
      // Re-read: picking a session re-renders, so the previous props snapshot
      // holds a stale `onAddToDraft` closure over the empty selection.
      await act(async () => {
        latestProps().onAddToDraft?.();
      });

      expect(enqueueMock).toHaveBeenCalledWith(expect.objectContaining({ sessions: [{ id: 'conv_target' }] }));
      expect(latestProps().selectedSessions).toEqual([]);
    });

    it('shows the add-to-draft-box option while idle, as long as the draft is non-empty', async () => {
      // Visibility is keyed only to the draft, not to the agent's busy state —
      // clicking while idle is semantically fine (the queue's own mode governs).
      runtimeViewIsProcessingRef.current = false;
      draftContentRef.current = 'hello world';

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as { onAddToDraft?: () => void };
      expect(props.onAddToDraft).toBeDefined();
    });

    it('disables the Draft box action with an empty draft, even while replying', async () => {
      runtimeViewIsProcessingRef.current = true;
      draftContentRef.current = '';

      render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
      await waitFor(() => expect(ensureConversationRuntimeMock).toHaveBeenCalledWith('conv-1'));

      const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as {
        onAddToDraft?: () => void;
        addToDraftDisabled?: boolean;
      };
      expect(props.onAddToDraft).toBeDefined();
      expect(props.addToDraftDisabled).toBe(true);
    });
  });
});

describe('AionrsSendBox team runtime failure handling (BUG-158)', () => {
  const teamPermission = (warmupSession: ReturnType<typeof vi.fn>) => ({
    isTeamMode: true as const,
    isLeaderAgent: false,
    leaderConversationId: 'leader-conv',
    allConversationIds: ['conv-1', 'leader-conv'],
    propagateMode: vi.fn(),
    warmupSession,
    configOptionsPort: {} as never,
  });

  const failedRuntime = (onRetryStart?: () => Promise<void>): TeamSendBoxRuntime => ({
    loading: false,
    queuedCount: 0,
    startedAtMs: null,
    runtimeGate: { hydrated: true, canSendMessage: false, isProcessing: false },
    runtimeFailed: true,
    onRetryStart,
  });

  const healthyRuntime = (): TeamSendBoxRuntime => ({
    loading: false,
    queuedCount: 0,
    startedAtMs: null,
    runtimeGate: { hydrated: true, canSendMessage: true, isProcessing: false },
    runtimeFailed: false,
  });

  it('skips automatic warmup for a failed member and survives slotWork identity churn (BUG-158)', async () => {
    const warmupSession = vi.fn().mockResolvedValue(undefined);
    const onRetryStart = vi.fn().mockResolvedValue(undefined);
    useTeamPermissionMock.mockReturnValue(teamPermission(warmupSession));

    const { rerender } = render(
      <AionrsSendBox
        conversation_id='conv-1'
        modelSelection={modelSelection}
        teamRuntime={failedRuntime(onRetryStart)}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(warmupSession).not.toHaveBeenCalled();

    // Simulate the attach-failed broadcast storm: each event creates a new
    // context object and a new teamRuntime object.
    for (let i = 0; i < 10; i++) {
      useTeamPermissionMock.mockReturnValue(teamPermission(warmupSession));
      rerender(
        <AionrsSendBox
          conversation_id='conv-1'
          modelSelection={modelSelection}
          teamRuntime={failedRuntime(onRetryStart)}
        />
      );
    }
    await act(async () => {
      await Promise.resolve();
    });
    expect(warmupSession).not.toHaveBeenCalled();
    const lastSlashOptions = slashCatalogOptionsSpy.mock.calls.at(-1)?.[0] as {
      agentStatus?: string | null;
      prepareRuntime?: unknown;
    };
    expect(lastSlashOptions.agentStatus).toBeNull();
    expect(lastSlashOptions.prepareRuntime).toBeUndefined();

    // Manual retry is still available and fires once (debounced on double click).
    const retryButton = screen.getByTestId('retry-start');
    await act(async () => {
      retryButton.click();
      retryButton.click();
    });
    expect(onRetryStart).toHaveBeenCalledTimes(1);
    expect(warmupSession).not.toHaveBeenCalled();
  });

  it('warms up once for a healthy member and does not repeat when slotWork broadcasts re-render it (BUG-158)', async () => {
    const warmupSession = vi.fn().mockResolvedValue(undefined);
    useTeamPermissionMock.mockReturnValue(teamPermission(warmupSession));

    const { rerender } = render(
      <AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} teamRuntime={healthyRuntime()} />
    );
    await waitFor(() => expect(warmupSession).toHaveBeenCalledTimes(1));
    warmupSession.mockClear();

    // 10 broadcast churns, then the member reports runtime_failed.
    for (let i = 0; i < 10; i++) {
      useTeamPermissionMock.mockReturnValue(teamPermission(warmupSession));
      rerender(
        <AionrsSendBox
          conversation_id='conv-1'
          modelSelection={modelSelection}
          teamRuntime={i === 9 ? failedRuntime(vi.fn().mockResolvedValue(undefined)) : healthyRuntime()}
        />
      );
    }
    await act(async () => {
      await Promise.resolve();
    });
    expect(warmupSession).not.toHaveBeenCalled();
  });
});

describe('AionrsSendBox team member mentions (REQ-027 A)', () => {
  // This describe sits outside the main `AionrsSendBox` describe, so it resets
  // the shared refs/mocks the same way that describe's beforeEach does.
  beforeEach(() => {
    vi.clearAllMocks();
    runtimeViewIsProcessingRef.current = false;
    runtimeSupportsMidturnRef.current = false;
    sendModeRef.current = 'queue';
    draftContentRef.current = '';
    usageRef.current = null;
    useTeamPermissionMock.mockReturnValue(null);
  });

  const ROSTER = [
    { slot_id: 'slot-a', conversation_id: 'conv-1', name: 'Member A', role: 'teammate' as const, backend: 'aionrs' },
    { slot_id: 'slot-b', conversation_id: 'conv-b', name: 'Member B', role: 'teammate' as const, backend: 'codex' },
    { slot_id: 'slot-lead', conversation_id: 'conv-lead', name: 'Lead', role: 'leader' as const, backend: 'claude' },
  ];

  const teamPermission = (members = ROSTER) => ({
    isTeamMode: true as const,
    isLeaderAgent: false,
    leaderConversationId: 'conv-lead',
    allConversationIds: ['conv-1', 'conv-b', 'conv-lead'],
    propagateMode: vi.fn(),
    warmupSession: vi.fn().mockResolvedValue(undefined),
    mentionMembers: members,
  });

  type MentionProps = {
    teamMentionMembers?: unknown[];
    isTeamConversation?: boolean;
    selectedSessions?: Array<{ id: string }>;
    onSelectedSessionsChange?: (sessions: Array<{ id: string }>) => void;
  };

  it('passes the roster to SendBox and sends selected member slots as mentions', async () => {
    useTeamPermissionMock.mockReturnValue(teamPermission());
    const teamSendMessage = vi.fn().mockResolvedValue(undefined);
    draftContentRef.current = 'hello team';

    render(
      <AionrsSendBox
        conversation_id='conv-1'
        modelSelection={modelSelection}
        teamRuntime={{ loading: false, startedAtMs: null } as unknown as TeamSendBoxRuntime}
        teamSendMessage={teamSendMessage}
      />
    );

    const latest = (): MentionProps => sendBoxPropsSpy.mock.calls.at(-1)?.[0] as MentionProps;
    expect(latest().isTeamConversation).toBe(true);
    expect(latest().teamMentionMembers).toEqual(ROSTER);

    await act(async () => {
      latest().onSelectedSessionsChange?.([{ id: 'slot-a' }]);
    });
    await act(async () => {
      screen.getByRole('button', { name: 'send' }).click();
    });

    await waitFor(() => expect(teamSendMessage).toHaveBeenCalledTimes(1));
    expect(teamSendMessage).toHaveBeenCalledWith({ input: 'Hello', files: [], mentions: ['slot-a'] });
    expect(sendMessageInvokeMock).not.toHaveBeenCalled();
    expect(latest().selectedSessions).toEqual([]);
  });

  it('filters out member slots that are no longer in the roster and omits mentions when none remain', async () => {
    useTeamPermissionMock.mockReturnValue(teamPermission());
    const teamSendMessage = vi.fn().mockResolvedValue(undefined);
    draftContentRef.current = 'hello team';

    const first = render(
      <AionrsSendBox
        conversation_id='conv-1'
        modelSelection={modelSelection}
        teamRuntime={{ loading: false, startedAtMs: null } as unknown as TeamSendBoxRuntime}
        teamSendMessage={teamSendMessage}
      />
    );

    const latest = (): MentionProps => sendBoxPropsSpy.mock.calls.at(-1)?.[0] as MentionProps;
    await act(async () => {
      latest().onSelectedSessionsChange?.([{ id: 'slot-a' }, { id: 'slot-removed' }]);
    });
    await act(async () => {
      screen.getByRole('button', { name: 'send' }).click();
    });
    await waitFor(() => expect(teamSendMessage).toHaveBeenCalledTimes(1));
    expect(teamSendMessage).toHaveBeenLastCalledWith({ input: 'Hello', files: [], mentions: ['slot-a'] });
    first.unmount();

    render(
      <AionrsSendBox
        conversation_id='conv-1'
        modelSelection={modelSelection}
        teamRuntime={{ loading: false, startedAtMs: null } as unknown as TeamSendBoxRuntime}
        teamSendMessage={teamSendMessage}
      />
    );
    await act(async () => {
      latest().onSelectedSessionsChange?.([{ id: 'slot-removed' }]);
    });
    await act(async () => {
      screen.getByRole('button', { name: 'send' }).click();
    });
    await waitFor(() => expect(teamSendMessage).toHaveBeenCalledTimes(2));
    const lastPayload = teamSendMessage.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(lastPayload).toMatchObject({ input: 'Hello', files: [] });
    expect(lastPayload).not.toHaveProperty('mentions');
  });

  it('does not offer team mentions in a standalone conversation', () => {
    useTeamPermissionMock.mockReturnValue(null);
    render(<AionrsSendBox conversation_id='conv-1' modelSelection={modelSelection} />);
    const props = sendBoxPropsSpy.mock.calls.at(-1)?.[0] as MentionProps;
    expect(props.isTeamConversation).toBe(false);
    expect(props.teamMentionMembers).toEqual([]);
  });
});
