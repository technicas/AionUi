import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (key === 'team.autonomy.unitHour') return '小时';
      if (key === 'team.autonomy.unitMinute') return '分';
      if (key === 'settings.teamAutoContinueUnitTurns') return '轮';
      if (key === 'settings.teamAutoContinueUnitTimes') return '次';
      if (params) return `${key}(${Object.values(params).join(',')})`;
      return key;
    },
  }),
}));

import MessageTeamLongRunConfirm, {
  type MessageTeamLongRunConfirmProps,
} from '@/renderer/pages/conversation/Messages/MessageTeamLongRunConfirm';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const baseProps = (overrides: Partial<MessageTeamLongRunConfirmProps> = {}): MessageTeamLongRunConfirmProps => ({
  requestId: 'req-1',
  reason: 'long task',
  requestedAt: 123,
  budget,
  status: 'pending',
  submitting: null,
  error: false,
  onDecision: vi.fn(),
  onRetry: vi.fn(),
  ...overrides,
});

afterEach(cleanup);

describe('MessageTeamLongRunConfirm', () => {
  it('pending: renders title, description, snapshot budget, notes and both actions', () => {
    const props = baseProps();
    render(<MessageTeamLongRunConfirm {...props} />);
    expect(screen.getByTestId('team-long-run-confirm')).toHaveAttribute('role', 'region');
    expect(screen.getByTestId('team-long-run-confirm-title')).toHaveTextContent('team.longRunConfirm.title');
    expect(screen.getByText('team.longRunConfirm.desc')).toBeInTheDocument();
    const budgetEl = screen.getByTestId('team-long-run-confirm-budget');
    expect(budgetEl).toHaveTextContent('settings.teamAutoContinueMaxTurns');
    expect(budgetEl).toHaveTextContent('50 轮');
    expect(budgetEl).toHaveTextContent('4小时');
    expect(budgetEl).toHaveTextContent('3 次');
    expect(screen.getByText(/team.longRunConfirm.noteStop/)).toBeInTheDocument();
    expect(screen.getByText(/team.longRunConfirm.noteNoNotification/)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('team-long-run-confirm-approve'));
    expect(props.onDecision).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByTestId('team-long-run-confirm-reject'));
    expect(props.onDecision).toHaveBeenCalledWith(false);
  });

  it('renders the budget snapshot passed in (not settings defaults)', () => {
    render(
      <MessageTeamLongRunConfirm
        {...baseProps({ budget: { max_turns: 12, max_wall_clock_hours: 72, max_no_progress: 20 } })}
      />
    );
    const budgetEl = screen.getByTestId('team-long-run-confirm-budget');
    expect(budgetEl).toHaveTextContent('12 轮');
    expect(budgetEl).toHaveTextContent('72小时');
    expect(budgetEl).toHaveTextContent('20 次');
  });

  it('submitting: disables both buttons, shows submitting text and aria-busy', () => {
    render(<MessageTeamLongRunConfirm {...baseProps({ submitting: 'approve' })} />);
    const approve = screen.getByTestId('team-long-run-confirm-approve');
    const reject = screen.getByTestId('team-long-run-confirm-reject');
    expect(approve).toBeDisabled();
    expect(reject).toBeDisabled();
    expect(approve).toHaveTextContent('messages.askSubmitting');
    expect(reject).toHaveTextContent('team.longRunConfirm.reject');
    expect(screen.getByTestId('team-long-run-confirm')).toHaveAttribute('aria-busy', 'true');
  });

  it('submitting reject swaps the reject label only', () => {
    render(<MessageTeamLongRunConfirm {...baseProps({ submitting: 'reject' })} />);
    expect(screen.getByTestId('team-long-run-confirm-approve')).toHaveTextContent('team.longRunConfirm.approve');
    expect(screen.getByTestId('team-long-run-confirm-reject')).toHaveTextContent('messages.askSubmitting');
  });

  it('approved: replaces actions with a focused status row', () => {
    render(<MessageTeamLongRunConfirm {...baseProps({ status: 'approved' })} />);
    const status = screen.getByTestId('team-long-run-confirm-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('team.longRunConfirm.approved');
    expect(status).toHaveFocus();
    expect(screen.queryByTestId('team-long-run-confirm-approve')).toBeNull();
    expect(screen.queryByTestId('team-long-run-confirm-reject')).toBeNull();
  });

  it('rejected: shows rejected feedback and focuses it', () => {
    render(<MessageTeamLongRunConfirm {...baseProps({ status: 'rejected' })} />);
    const status = screen.getByTestId('team-long-run-confirm-status');
    expect(status).toHaveTextContent('team.longRunConfirm.rejected');
    expect(status).toHaveFocus();
  });

  it('error: shows inline alert with retry, focuses it, no actions replaced', () => {
    const props = baseProps({ error: true });
    render(<MessageTeamLongRunConfirm {...props} />);
    const error = screen.getByTestId('team-long-run-confirm-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveAttribute('aria-live', 'assertive');
    expect(error).toHaveTextContent('messages.askSubmitError');
    expect(error).toHaveFocus();
    fireEvent.click(screen.getByTestId('team-long-run-confirm-retry'));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('team-long-run-confirm-approve')).toBeInTheDocument();
  });

  it('expired: shows expired text, no buttons and no error row', () => {
    render(<MessageTeamLongRunConfirm {...baseProps({ status: 'expired', error: true })} />);
    expect(screen.getByTestId('team-long-run-confirm-expired')).toHaveTextContent('team.longRunConfirm.expired');
    expect(screen.queryByTestId('team-long-run-confirm-approve')).toBeNull();
    expect(screen.queryByTestId('team-long-run-confirm-reject')).toBeNull();
    expect(screen.queryByTestId('team-long-run-confirm-error')).toBeNull();
  });
});
