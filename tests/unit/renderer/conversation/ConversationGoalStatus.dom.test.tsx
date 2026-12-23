import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TChatConversation } from '@/common/config/storage';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { ConversationGoalDto, ConversationGoalStateResponse } from '@/common/types/conversation/goalTypes';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  remove: vi.fn(),
  stop: vi.fn(),
  resume: vi.fn(),
  handlers: {} as Record<string, (payload: unknown) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversationGoal: {
      get: { invoke: (...args: unknown[]) => mocks.get(...args) },
      put: { invoke: (...args: unknown[]) => mocks.put(...args) },
      remove: { invoke: (...args: unknown[]) => mocks.remove(...args) },
      stop: { invoke: (...args: unknown[]) => mocks.stop(...args) },
      resume: { invoke: (...args: unknown[]) => mocks.resume(...args) },
      stateChanged: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.stateChanged = cb;
          return vi.fn();
        },
      },
      continued: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.continued = cb;
          return vi.fn();
        },
      },
      stopped: {
        on: (cb: (payload: unknown) => void) => {
          mocks.handlers.stopped = cb;
          return vi.fn();
        },
      },
    },
    realtime: { reconnected: { on: () => vi.fn() } },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'conversation.goal.unitHour') return '小时';
      if (key === 'conversation.goal.unitMinute') return '分';
      return params
        ? `${key}(${Object.entries(params)
            .map(([k, v]) => `${k}=${String(v)}`)
            .join(',')})`
        : key;
    },
  }),
}));

import ConversationGoalStatus from '@/renderer/pages/conversation/goal/ConversationGoalStatus';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const conv = (overrides: Partial<TChatConversation> = {}): TChatConversation =>
  ({
    id: 'conv-1',
    user_id: 'user-1',
    name: 'Solo chat',
    type: 'acp',
    source: 'aionui',
    model: {},
    extra: {},
    status: 'finished',
    created_at: 1,
    modified_at: 1,
    pinned: false,
    ...overrides,
  }) as TChatConversation;

const makeGoal = (overrides: Partial<ConversationGoalDto> = {}): ConversationGoalDto => ({
  conversation_id: 'conv-1',
  text: 'Finish the migration',
  done_criteria: 'All tests pass',
  status: 'active',
  turns_used: 2,
  no_progress_count: 0,
  budget,
  epoch: 1,
  created_at: 1000,
  updated_at: 2000,
  ...overrides,
});

const response = (goal: ConversationGoalDto | null): ConversationGoalStateResponse => ({
  conversation_id: 'conv-1',
  goal,
});

let resizeCallback: ResizeObserverCallback | null = null;
let resolveGet: (value: ConversationGoalStateResponse) => void = () => {};
let resolveStop: (value: ConversationGoalStateResponse) => void = () => {};
let resizeTarget: Element | null = null;
class ResizeObserverMock {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback;
  }
  observe(target: Element) {
    resizeTarget = target;
  }
  unobserve() {}
  disconnect() {}
}

const emitWidth = (width: number, contentWidth = width - 32) => {
  act(() => {
    resizeCallback?.(
      [
        {
          contentRect: { width: contentWidth },
          borderBoxSize: [{ inlineSize: width, blockSize: 48 }],
          target: resizeTarget,
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver
    );
  });
};

const headerRect = (width: number): DOMRect =>
  ({ width, height: 48, top: 0, left: 0, right: width, bottom: 48, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;

const statusEl = () => screen.getByTestId('goal-status');
const triggerEl = () => screen.getByTestId('goal-trigger');

const renderGoal = async (
  options: {
    width?: number | null;
    conversation?: TChatConversation;
    initialGoal?: ConversationGoalDto | null;
    raw?: boolean;
  } = {}
) => {
  if (options.initialGoal !== undefined) mocks.get.mockResolvedValueOnce(response(options.initialGoal));
  const ui = <ConversationGoalStatus conversation={options.conversation ?? conv()} />;
  if (options.raw || options.width === null) return render(ui);
  const width = options.width ?? 1000;
  const headerRef: { current: HTMLDivElement | null } = { current: null };
  const result = render(
    <div
      className='chat-layout-header'
      ref={(el) => {
        headerRef.current = el;
      }}
    >
      {ui}
    </div>
  );
  // Deterministic initial measure: the first density effect reads getBoundingClientRect().width.
  if (headerRef.current) headerRef.current.getBoundingClientRect = () => headerRect(width);
  await screen.findByTestId('goal-status');
  // Only emit a ResizeObserver entry once the effect has actually registered the observer.
  await waitFor(() => expect(resizeCallback).not.toBeNull());
  emitWidth(width);
  return result;
};

const openPopover = () => {
  fireEvent.click(triggerEl());
  return screen.getByTestId('goal-popover');
};

describe('ConversationGoalStatus', () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.put.mockReset();
    mocks.remove.mockReset();
    mocks.stop.mockReset();
    mocks.resume.mockReset();
    mocks.handlers = {};
    resizeCallback = null;
    resizeTarget = null;
    global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('renders nothing for channel/legacy conversations and never calls GET', () => {
    const channel = conv({ source: 'lark', channel_chat_id: 'chat-1' });
    const { container } = render(<ConversationGoalStatus conversation={channel} />);
    expect(container).toBeEmptyDOMElement();
    cleanup();
    const legacy = conv({ type: 'gemini' });
    const second = render(<ConversationGoalStatus conversation={legacy} />);
    expect(second.container).toBeEmptyDOMElement();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('renders no Goal UI while the initial GET is pending, then shows the ghost entry for goal:null', async () => {
    resolveGet = () => {};
    mocks.get.mockImplementationOnce(
      () =>
        new Promise<ConversationGoalStateResponse>((resolve) => {
          resolveGet = resolve;
        })
    );
    const headerRef: { current: HTMLDivElement | null } = { current: null };
    render(
      <div
        className='chat-layout-header'
        ref={(el) => {
          headerRef.current = el;
        }}
      >
        <ConversationGoalStatus conversation={conv()} />
      </div>
    );
    if (headerRef.current) headerRef.current.getBoundingClientRect = () => headerRect(1000);
    expect(screen.queryByTestId('goal-status')).toBeNull();
    await act(async () => {
      resolveGet(response(null));
    });
    await screen.findByTestId('goal-status');
    await waitFor(() => expect(resizeCallback).not.toBeNull());
    expect(statusEl()).toHaveAttribute('data-kind', 'empty');
    const trigger = triggerEl();
    expect(trigger).toHaveTextContent('conversation.goal.entry');
    expect(trigger).toHaveAttribute('aria-label', 'conversation.goal.entry');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getAllByRole('status')).toHaveLength(1);

    fireEvent.click(trigger);
    expect(await screen.findByTestId('goal-modal')).toBeInTheDocument();
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it('hides the UI when the initial GET fails (no placeholder pill)', async () => {
    mocks.get.mockRejectedValueOnce(new Error('offline'));
    render(<ConversationGoalStatus conversation={conv()} />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('goal-status')).toBeNull();
  });

  it('active wide pill: label, inline stop, popover content, chips and actions', async () => {
    const goal = makeGoal({ wall_clock_started_at: Date.now() - 8 * 60_000, no_progress_count: 1 });
    await renderGoal({ width: 1000, initialGoal: goal });
    expect(statusEl()).toHaveAttribute('data-kind', 'active');
    expect(statusEl()).toHaveAttribute('data-density', 'wide');
    const trigger = triggerEl();
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-label', 'conversation.goal.pillActive(current=2,max=50)');
    expect(trigger).toHaveTextContent('conversation.goal.pillActive(current=2,max=50)');
    expect(trigger.getAttribute('title')).toContain(
      'conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByTestId('goal-live')).toHaveTextContent(
      'conversation.goal.pillActive(current=2,max=50) · conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );

    const stop = screen.getByTestId('goal-stop');
    expect(stop).toHaveAttribute('aria-label', 'conversation.goal.stop');
    expect(stop).toHaveAttribute('title', 'conversation.goal.stopTooltip');

    const popover = openPopover();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger.getAttribute('aria-controls')).toBe(popover.id);
    expect(popover).toHaveAttribute('role', 'dialog');
    expect(popover).toHaveAttribute('aria-modal', 'false');
    expect(popover).toHaveAttribute('data-state', 'active');
    expect(screen.getByTestId('goal-popover-title')).toHaveTextContent(
      'conversation.goal.pillActive(current=2,max=50)'
    );
    expect(screen.getByTestId('goal-popover-text')).toHaveTextContent('Finish the migration');
    expect(screen.getByTestId('goal-popover-criteria')).toHaveTextContent('All tests pass');
    expect(screen.getByTestId('goal-popover-hint')).toHaveTextContent('conversation.goal.activeHint');
    expect(screen.getByTestId('goal-budget-time')).toHaveTextContent('3小时 52分');
    expect(screen.getByTestId('goal-budget-time')).toHaveAttribute(
      'title',
      'conversation.goal.budgetTimeRemaining(time=3小时 52分,duration=4小时)'
    );
    expect(screen.getByTestId('goal-budget-no-progress')).toHaveTextContent('1/3');
    expect(screen.queryByTestId('goal-budget-turns')).toBeNull();
    expect(screen.getByTestId('goal-popover-edit')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-stop')).toHaveTextContent('conversation.goal.stop');
  });

  it('active: omits criteria without done_criteria and omits chips with no start/progress', async () => {
    await renderGoal({ initialGoal: makeGoal({ turns_used: 0, done_criteria: undefined, no_progress_count: 0 }) });
    expect(triggerEl()).toHaveTextContent('conversation.goal.pillActiveIdle');
    openPopover();
    expect(screen.queryByTestId('goal-popover-criteria')).toBeNull();
    expect(screen.queryByTestId('goal-budget-time')).toBeNull();
    expect(screen.queryByTestId('goal-budget-no-progress')).toBeNull();
  });

  it('paused: pill, inline resume, detail and three chips', async () => {
    mocks.resume.mockResolvedValueOnce(response(makeGoal({ status: 'active', epoch: 2 })));
    const goal = makeGoal({
      status: 'paused',
      pause_reason: 'user_stop',
      turns_used: 4,
      wall_clock_started_at: Date.now() - 30_000,
      no_progress_count: 2,
    });
    await renderGoal({ initialGoal: goal });
    expect(triggerEl()).toHaveTextContent('conversation.goal.paused');
    expect(triggerEl()).toHaveAttribute(
      'aria-label',
      'conversation.goal.paused · conversation.goal.pausedReasonUserStop · conversation.goal.pausedHint'
    );
    const resume = screen.getByTestId('goal-resume');
    expect(resume).toHaveAttribute('aria-label', 'conversation.goal.resume');
    expect(resume).toHaveAttribute('title', 'conversation.goal.resume');
    expect(screen.getByTestId('goal-live')).toHaveTextContent(
      'conversation.goal.paused · conversation.goal.pausedReasonUserStop · conversation.goal.pausedHint'
    );

    openPopover();
    expect(screen.getByTestId('goal-popover-detail')).toHaveTextContent(
      'conversation.goal.pausedReasonUserStop · conversation.goal.pausedHint'
    );
    expect(screen.getByTestId('goal-budget-turns')).toHaveTextContent('4/50');
    expect(screen.getByTestId('goal-budget-time')).toHaveTextContent('4小时');
    expect(screen.getByTestId('goal-budget-no-progress')).toHaveTextContent('2/3');
    expect(screen.getByTestId('goal-popover-resume')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-edit')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(resume);
    });
    expect(mocks.resume).toHaveBeenCalledWith({ conversation_id: 'conv-1' });
    await waitFor(() => expect(statusEl()).toHaveAttribute('data-kind', 'active'));
  });

  it('paused: user_cancel and missing reason details', async () => {
    const { rerender } = await renderGoal({
      width: 1000,
      initialGoal: makeGoal({ status: 'paused', pause_reason: 'user_cancel' }),
    });
    openPopover();
    expect(screen.getByTestId('goal-popover-detail')).toHaveTextContent(
      'conversation.goal.pausedReasonUserCancel · conversation.goal.pausedHint'
    );
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'paused', pause_reason: undefined })));
    rerender(
      <div className='chat-layout-header'>
        <ConversationGoalStatus conversation={conv({ id: 'conv-1' })} />
      </div>
    );
    // The same conversation keeps its state; simulate a fresh protocol update instead.
    act(() => {
      mocks.handlers.stateChanged?.({
        conversation_id: 'conv-1',
        goal: makeGoal({ status: 'paused', pause_reason: undefined }),
      });
    });
    expect(screen.getByTestId('goal-popover-detail')).toHaveTextContent('conversation.goal.pausedHint');
  });

  it('completed: success pill, collapse action, popover actions only delete/new', async () => {
    await renderGoal({ initialGoal: makeGoal({ status: 'completed', turns_used: 7, no_progress_count: 1 }) });
    expect(statusEl()).toHaveAttribute('data-kind', 'completed');
    expect(triggerEl()).toHaveTextContent('conversation.goal.completed');
    const collapse = screen.getByTestId('goal-collapse');
    expect(collapse).toHaveAttribute('aria-label', 'conversation.goal.collapse');
    expect(collapse).toHaveAttribute('title', 'conversation.goal.collapse');

    openPopover();
    expect(screen.getByTestId('goal-popover-title')).toHaveTextContent('conversation.goal.completed');
    expect(screen.queryByTestId('goal-popover-edit')).toBeNull();
    expect(screen.queryByTestId('goal-popover-stop')).toBeNull();
    expect(screen.getByTestId('goal-budget-turns')).toHaveTextContent('7/50');
    expect(screen.getByTestId('goal-budget-no-progress')).toHaveTextContent('1/3');
    expect(screen.queryByTestId('goal-budget-time')).toBeNull();
    expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-new')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('goal-popover-new'));
    expect(await screen.findByTestId('goal-modal')).toBeInTheDocument();
    expect(screen.queryByTestId('goal-popover')).toBeNull();
  });

  it.each([
    ['max_turns', 'conversation.goal.stoppedMaxTurns(max=50)'],
    ['max_wall_clock', 'conversation.goal.stoppedMaxDuration(duration=4小时)'],
    ['no_progress', 'conversation.goal.stoppedNoProgress(max=3)'],
    ['error_terminal', 'conversation.goal.stoppedError'],
  ] as const)(
    'stopped (%s): fixed pill label, reason in title/popover and edit/delete/resume actions',
    async (reason, expectedTitle) => {
      await renderGoal({ initialGoal: makeGoal({ status: 'stopped', last_stop_reason: reason }) });
      expect(statusEl()).toHaveAttribute('data-kind', 'stopped');
      const trigger = triggerEl();
      expect(trigger).toHaveTextContent('conversation.goal.stoppedGeneric');
      expect(trigger.getAttribute('title')).toBe(
        'conversation.goal.stoppedGeneric · conversation.goal.budgetSummary(maxTurns=50,duration=4小时,maxNoProgress=3)'
      );
      expect(trigger).toHaveAttribute('aria-label', 'conversation.goal.stoppedGeneric');
      expect(screen.getByTestId('goal-collapse')).toBeInTheDocument();

      openPopover();
      expect(screen.getByTestId('goal-popover-title')).toHaveTextContent(expectedTitle);
      expect(screen.getByTestId('goal-popover-edit')).toBeInTheDocument();
      expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();
      expect(screen.getByTestId('goal-popover-resume')).toBeInTheDocument();
    }
  );

  it('density tiers and border-box RO thresholds control inline actions and labels', async () => {
    await renderGoal({ width: 1000, initialGoal: makeGoal() });
    expect(statusEl()).toHaveAttribute('data-density', 'wide');
    expect(screen.getByTestId('goal-stop')).toBeInTheDocument();

    emitWidth(920, 888);
    expect(statusEl()).toHaveAttribute('data-density', 'wide');
    emitWidth(919, 887);
    expect(statusEl()).toHaveAttribute('data-density', 'compact');
    expect(screen.getByTestId('goal-stop')).toBeInTheDocument();
    expect(triggerEl()).toHaveTextContent('conversation.goal.pillActive(current=2,max=50)');

    emitWidth(760, 728);
    expect(statusEl()).toHaveAttribute('data-density', 'compact');
    emitWidth(759, 727);
    expect(statusEl()).toHaveAttribute('data-density', 'icon');
    expect(screen.queryByTestId('goal-stop')).toBeNull();
    expect(triggerEl().textContent).toBe('');
    expect(triggerEl()).toHaveAttribute('aria-label', 'conversation.goal.pillActive(current=2,max=50)');

    openPopover();
    expect(screen.getByTestId('goal-popover-stop')).toBeInTheDocument();
  });

  it('mobile portal (no header ancestor) always uses icon density', async () => {
    mocks.get.mockResolvedValueOnce(response(makeGoal({ status: 'paused' })));
    render(<ConversationGoalStatus conversation={conv()} />);
    const status = await screen.findByTestId('goal-status');
    expect(status).toHaveAttribute('data-density', 'icon');
    expect(triggerEl().textContent).toBe('');
    expect(screen.queryByTestId('goal-resume')).toBeNull();
  });

  it('collapses a terminal goal into the neutral entry; clicking it opens the terminal popover; new epoch re-expands', async () => {
    await renderGoal({ initialGoal: makeGoal({ status: 'completed' }) });
    fireEvent.click(screen.getByTestId('goal-collapse'));
    expect(statusEl()).toHaveAttribute('data-kind', 'collapsed');
    const trigger = triggerEl();
    expect(trigger).toHaveTextContent('conversation.goal.entryExisting');
    expect(trigger).toHaveAttribute('aria-label', 'conversation.goal.viewGoal');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

    const popover = openPopover();
    expect(popover).toHaveAttribute('data-state', 'completed');
    expect(screen.getByTestId('goal-popover-title')).toHaveTextContent('conversation.goal.completed');
    expect(screen.getByTestId('goal-popover-new')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();

    act(() => {
      mocks.handlers.stateChanged?.({
        conversation_id: 'conv-1',
        goal: makeGoal({ status: 'completed', epoch: 2 }),
      });
    });
    expect(statusEl()).toHaveAttribute('data-kind', 'completed');
    expect(triggerEl()).toHaveTextContent('conversation.goal.completed');
  });

  it('stopped collapsed entry keeps edit/delete/resume actions in the popover', async () => {
    await renderGoal({ initialGoal: makeGoal({ status: 'stopped', last_stop_reason: 'no_progress' }) });
    fireEvent.click(screen.getByTestId('goal-collapse'));
    expect(statusEl()).toHaveAttribute('data-kind', 'collapsed');
    openPopover();
    expect(screen.getByTestId('goal-popover-title')).toHaveTextContent('conversation.goal.stoppedNoProgress(max=3)');
    expect(screen.getByTestId('goal-popover-edit')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();
    expect(screen.getByTestId('goal-popover-resume')).toBeInTheDocument();
  });

  it('stop action: single-flight loading, applies paused state and keeps the popover open', async () => {
    resolveStop = () => {};
    mocks.stop.mockImplementationOnce(
      () =>
        new Promise<ConversationGoalStateResponse>((resolve) => {
          resolveStop = resolve;
        })
    );
    await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });
    const popover = openPopover();
    const stop = screen.getByTestId('goal-popover-stop');
    fireEvent.click(stop);
    fireEvent.click(stop);
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(statusEl()).toHaveAttribute('aria-busy', 'true');
    expect(stop).toBeDisabled();

    await act(async () => {
      resolveStop(response(makeGoal({ status: 'paused', pause_reason: 'user_stop' })));
    });
    expect(statusEl()).toHaveAttribute('data-kind', 'paused');
    expect(screen.getByTestId('goal-popover')).toBe(popover);
    expect(screen.getByTestId('goal-popover')).toHaveAttribute('data-state', 'paused');
    expect(screen.getByTestId('goal-popover-resume')).toBeInTheDocument();
  });

  it('stop failure: inline alert with focus + retry, state stays active', async () => {
    mocks.stop.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(response(makeGoal({ status: 'paused' })));
    await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });
    openPopover();
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-popover-stop'));
    });
    const error = screen.getByTestId('goal-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent('conversation.goal.stopFailed');
    expect(statusEl()).toHaveAttribute('data-kind', 'active');
    await waitFor(() => expect(error).toHaveFocus());

    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-retry'));
    });
    expect(mocks.stop).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(statusEl()).toHaveAttribute('data-kind', 'paused'));
  });

  it('delete is a two-step confirm: cancel/Esc returns to actions, confirm calls remove', async () => {
    mocks.remove.mockResolvedValueOnce({ deleted: true });
    await renderGoal({ initialGoal: makeGoal({ status: 'completed' }) });
    openPopover();
    fireEvent.click(screen.getByTestId('goal-popover-delete'));
    const confirm = screen.getByTestId('goal-popover-delete-confirm');
    expect(confirm).toHaveAttribute('role', 'group');
    expect(confirm).toHaveAttribute('aria-label', 'conversation.goal.deleteConfirmTitle');
    expect(confirm).toHaveTextContent('conversation.goal.deleteConfirmHint');
    await waitFor(() => expect(screen.getByTestId('goal-popover-delete-cancel')).toHaveFocus());

    fireEvent.click(screen.getByTestId('goal-popover-delete-cancel'));
    expect(screen.queryByTestId('goal-popover-delete-confirm')).toBeNull();
    expect(screen.getByTestId('goal-popover-delete')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('goal-popover-delete'));
    fireEvent.keyDown(screen.getByTestId('goal-popover'), { key: 'Escape' });
    expect(screen.queryByTestId('goal-popover-delete-confirm')).toBeNull();
    expect(screen.getByTestId('goal-popover')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('goal-popover-delete'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-popover-delete-ok'));
    });
    expect(mocks.remove).toHaveBeenCalledWith({ conversation_id: 'conv-1' });
    await waitFor(() => expect(statusEl()).toHaveAttribute('data-kind', 'empty'));
    expect(screen.queryByTestId('goal-popover')).toBeNull();
  });

  it('delete failure returns to normal actions with a retryable error row', async () => {
    mocks.remove.mockRejectedValueOnce(new Error('nope')).mockResolvedValueOnce({ deleted: true });
    await renderGoal({ initialGoal: makeGoal({ status: 'paused' }) });
    openPopover();
    fireEvent.click(screen.getByTestId('goal-popover-delete'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-popover-delete-ok'));
    });
    expect(screen.queryByTestId('goal-popover-delete-confirm')).toBeNull();
    expect(screen.getByTestId('goal-error')).toHaveTextContent('conversation.goal.deleteFailed');
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-retry'));
    });
    expect(mocks.remove).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(statusEl()).toHaveAttribute('data-kind', 'empty'));
  });

  it('goal.stateChanged(goal:null) closes popover/modal and returns to the ghost entry', async () => {
    await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });
    openPopover();
    expect(screen.getByTestId('goal-popover')).toBeInTheDocument();
    act(() => {
      mocks.handlers.stateChanged?.({ conversation_id: 'conv-1', goal: null });
    });
    expect(screen.queryByTestId('goal-popover')).toBeNull();
    expect(statusEl()).toHaveAttribute('data-kind', 'empty');
    expect(triggerEl()).toHaveTextContent('conversation.goal.entry');
  });

  it('active to completed keeps the popover open and resets a pending delete confirm', async () => {
    await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });
    openPopover();
    fireEvent.click(screen.getByTestId('goal-popover-delete'));
    expect(screen.getByTestId('goal-popover-delete-confirm')).toBeInTheDocument();
    act(() => {
      mocks.handlers.stateChanged?.({
        conversation_id: 'conv-1',
        goal: makeGoal({ status: 'completed', last_stop_reason: 'goal_complete' }),
      });
    });
    expect(screen.getByTestId('goal-popover')).toHaveAttribute('data-state', 'completed');
    expect(screen.queryByTestId('goal-popover-delete-confirm')).toBeNull();
    expect(screen.getByTestId('goal-popover-new')).toBeInTheDocument();
  });

  it('mutation GOAL_UNSUPPORTED_CONVERSATION shows errorUnsupported inline without unmounting the UI', async () => {
    const unsupported = new BackendHttpError({
      method: 'POST',
      path: '/api/conversations/conv-1/goal/stop',
      status: 409,
      body: { code: 'GOAL_UNSUPPORTED_CONVERSATION', error: 'unsupported' },
    });
    mocks.stop.mockRejectedValueOnce(unsupported);
    mocks.put.mockRejectedValueOnce(unsupported);
    await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });

    openPopover();
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-popover-stop'));
    });
    expect(screen.getByTestId('goal-error')).toHaveTextContent('conversation.goal.errorUnsupported');
    expect(statusEl()).toHaveAttribute('data-kind', 'active');
    expect(screen.getByTestId('goal-popover')).toBeInTheDocument();

    // Close the popover and attempt an edit through the modal: the modal stays open with the inline error.
    fireEvent.keyDown(screen.getByTestId('goal-popover'), { key: 'Escape' });
    openPopover();
    fireEvent.click(screen.getByTestId('goal-popover-edit'));
    const modal = await screen.findByTestId('goal-modal');
    await waitFor(() => expect(screen.getByTestId('goal-text-input')).toHaveValue('Finish the migration'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-submit'));
    });
    expect(await screen.findByTestId('goal-modal-error')).toHaveTextContent('conversation.goal.errorUnsupported');
    expect(modal).toBeInTheDocument();
    expect(statusEl()).toHaveAttribute('data-kind', 'active');
  });

  it('goal.continued bumps the pill turn count optimistically', async () => {
    await renderGoal({ initialGoal: makeGoal({ turns_used: 2 }) });
    expect(triggerEl()).toHaveTextContent('conversation.goal.pillActive(current=2,max=50)');
    act(() => {
      mocks.handlers.continued?.({
        conversation_id: 'conv-1',
        turns_used: 3,
        max_turns: 50,
        origin: 'auto_continue',
        continued_at: 3000,
      });
    });
    expect(triggerEl()).toHaveTextContent('conversation.goal.pillActive(current=3,max=50)');
  });

  it('empty ghost opens the create modal and PUT success switches to the active pill', async () => {
    mocks.put.mockResolvedValueOnce(response(makeGoal({ text: 'New goal', turns_used: 0 })));
    await renderGoal({ initialGoal: null });
    fireEvent.click(triggerEl());
    const modal = await screen.findByTestId('goal-modal');
    expect(modal).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('goal-text-input'), { target: { value: '  New goal  ' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-submit'));
    });
    expect(mocks.put).toHaveBeenCalledWith({ conversation_id: 'conv-1', text: 'New goal' });
    await waitFor(() => expect(statusEl()).toHaveAttribute('data-kind', 'active'));
    expect(triggerEl()).toHaveTextContent('conversation.goal.pillActiveIdle');
  });

  it('edit opens a prefilled modal, submits PUT and shows server errors inline', async () => {
    mocks.put.mockRejectedValueOnce(new Error('fail')).mockResolvedValueOnce(response(makeGoal({ text: 'Updated' })));
    await renderGoal({ initialGoal: makeGoal({ text: 'Old', done_criteria: 'Old criteria' }) });
    openPopover();
    fireEvent.click(screen.getByTestId('goal-popover-edit'));
    expect(screen.queryByTestId('goal-popover')).toBeNull();
    const modal = await screen.findByTestId('goal-modal');
    expect(modal).toHaveTextContent('conversation.goal.editNote');
    await waitFor(() => expect(screen.getByTestId('goal-text-input')).toHaveValue('Old'));
    fireEvent.change(screen.getByTestId('goal-text-input'), { target: { value: 'Updated' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-submit'));
    });
    expect(await screen.findByTestId('goal-modal-error')).toHaveTextContent('conversation.goal.errorGeneric');
    await act(async () => {
      fireEvent.click(screen.getByTestId('goal-modal-retry'));
    });
    expect(mocks.put).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(triggerEl()).toHaveTextContent('conversation.goal.pillActive(current=2,max=50)'));
  });

  it('popover opens focused, anchors on open, recomputes on resize, closes on Esc/outside/button', async () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
    try {
      await renderGoal({ initialGoal: makeGoal({ status: 'active' }) });
      const trigger = triggerEl();
      trigger.getBoundingClientRect = () =>
        ({
          left: 700,
          top: 10,
          right: 860,
          bottom: 36,
          width: 160,
          height: 26,
          x: 700,
          y: 10,
          toJSON: () => ({}),
        }) as DOMRect;
      const popover = openPopover();
      expect(popover.style.left).toBe('676px');
      expect(popover.style.top).toBe('42px');
      await waitFor(() => expect(popover).toHaveFocus());

      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 });
      trigger.getBoundingClientRect = () =>
        ({
          left: 1000,
          top: 500,
          right: 1160,
          bottom: 526,
          width: 160,
          height: 26,
          x: 1000,
          y: 500,
          toJSON: () => ({}),
        }) as DOMRect;
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(popover.style.left).toBe('1000px');
      expect(popover.style.top).toBe('54px');

      fireEvent.keyDown(popover, { key: 'Escape' });
      expect(screen.queryByTestId('goal-popover')).toBeNull();
      expect(trigger).toHaveFocus();

      openPopover();
      act(() => {
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      });
      expect(screen.queryByTestId('goal-popover')).toBeNull();

      openPopover();
      fireEvent.click(screen.getByTestId('goal-popover-close'));
      expect(screen.queryByTestId('goal-popover')).toBeNull();
      expect(trigger).toHaveFocus();
      expect(statusEl()).toBeInTheDocument();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight });
    }
  });

  it('refreshes the remaining chip every 30s without re-announcing the live region', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    mocks.get.mockResolvedValueOnce(
      response(
        makeGoal({
          status: 'active',
          turns_used: 1,
          wall_clock_started_at: Date.now(),
          no_progress_count: 0,
        })
      )
    );
    const headerRef: { current: HTMLDivElement | null } = { current: null };
    render(
      <div
        className='chat-layout-header'
        ref={(el) => {
          headerRef.current = el;
        }}
      >
        <ConversationGoalStatus conversation={conv()} />
      </div>
    );
    if (headerRef.current) headerRef.current.getBoundingClientRect = () => headerRect(1000);
    await act(async () => {
      await Promise.resolve();
    });
    const status = screen.getByTestId('goal-status');
    expect(status).toHaveAttribute('data-density', 'wide');
    fireEvent.click(triggerEl());
    expect(screen.getByTestId('goal-budget-time')).toHaveTextContent('4小时');
    const liveText = screen.getByTestId('goal-live').textContent;

    await act(async () => {
      vi.advanceTimersByTime(29_000);
    });
    expect(screen.getByTestId('goal-budget-time')).toHaveTextContent('4小时');
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByTestId('goal-budget-time')).toHaveTextContent('3小时 59分');
    expect(screen.getByTestId('goal-live').textContent).toBe(liveText);
  });
});
