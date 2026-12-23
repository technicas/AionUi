import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import ConversationGoalModal, {
  type ConversationGoalModalProps,
} from '@/renderer/pages/conversation/goal/ConversationGoalModal';

const budget = { max_turns: 50, max_wall_clock_hours: 4, max_no_progress: 3 };

const baseProps = (overrides: Partial<ConversationGoalModalProps> = {}): ConversationGoalModalProps => ({
  visible: true,
  mode: 'create',
  budget,
  submitting: false,
  error: null,
  onSubmit: vi.fn(),
  onRetry: vi.fn(),
  onClose: vi.fn(),
  onAfterClose: vi.fn(),
  ...overrides,
});

const textInput = () => screen.getByTestId('goal-text-input');
const criteriaInput = () => screen.getByTestId('goal-criteria-input');

describe('ConversationGoalModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('create mode renders fields, note, helper and focuses the goal field', async () => {
    render(<ConversationGoalModal {...baseProps()} />);
    expect(screen.getByTestId('goal-modal')).toBeInTheDocument();
    expect(screen.getByTestId('goal-modal')).toHaveTextContent(
      'conversation.goal.createNote(maxTurns=50,duration=4小时,maxNoProgress=3)'
    );
    expect(screen.getByTestId('goal-modal')).toHaveTextContent('conversation.goal.criteriaHelp');
    expect(screen.getByTestId('goal-submit')).toHaveTextContent('conversation.goal.submitCreate');
    await waitFor(() => expect(textInput()).toHaveFocus());
  });

  it('edit mode prefills the initial values and uses the edit title/button', async () => {
    render(
      <ConversationGoalModal
        {...baseProps({ mode: 'edit', initial: { text: 'Old goal', done_criteria: 'All green' } })}
      />
    );
    await waitFor(() => expect(textInput()).toHaveValue('Old goal'));
    expect(criteriaInput()).toHaveValue('All green');
    expect(screen.getByTestId('goal-modal')).toHaveTextContent('conversation.goal.editNote');
    expect(screen.getByTestId('goal-submit')).toHaveTextContent('conversation.goal.submitEdit');
  });

  it('requires a non-empty goal before submitting', async () => {
    const props = baseProps();
    render(<ConversationGoalModal {...props} />);
    fireEvent.click(screen.getByTestId('goal-submit'));
    const error = screen.getByTestId('goal-text-error');
    expect(error).toHaveTextContent('conversation.goal.errorTextRequired');
    expect(textInput()).toHaveAttribute('aria-invalid', 'true');
    expect(props.onSubmit).not.toHaveBeenCalled();
    await waitFor(() => expect(textInput()).toHaveFocus());

    fireEvent.change(textInput(), { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('goal-submit'));
    expect(props.onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('goal-text-error')).toHaveTextContent('conversation.goal.errorTextRequired');
  });

  it('submits trimmed text and criteria, omitting blank criteria', async () => {
    const props = baseProps();
    render(<ConversationGoalModal {...props} />);
    fireEvent.change(textInput(), { target: { value: '  Ship it  ' } });
    fireEvent.change(criteriaInput(), { target: { value: '  Tests pass  ' } });
    fireEvent.click(screen.getByTestId('goal-submit'));
    expect(props.onSubmit).toHaveBeenCalledWith({ text: 'Ship it', done_criteria: 'Tests pass' });

    fireEvent.change(criteriaInput(), { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('goal-submit'));
    expect(props.onSubmit).toHaveBeenLastCalledWith({ text: 'Ship it' });
  });

  it('submits with Ctrl/Cmd+Enter', () => {
    const props = baseProps();
    render(<ConversationGoalModal {...props} />);
    fireEvent.change(textInput(), { target: { value: 'Ship it' } });
    fireEvent.keyDown(textInput(), { key: 'Enter', ctrlKey: true });
    expect(props.onSubmit).toHaveBeenCalledWith({ text: 'Ship it' });
  });

  it('shows submitting state and blocks closing while submitting', () => {
    const props = baseProps({ submitting: true });
    render(<ConversationGoalModal {...props} />);
    const submit = screen.getByTestId('goal-submit');
    expect(submit).toHaveTextContent('messages.askSubmitting');
    expect(submit).toBeDisabled();
    expect(screen.getByTestId('goal-cancel')).toBeDisabled();
    fireEvent.click(screen.getByTestId('goal-cancel'));
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('calls onClose when cancelling while idle', () => {
    const props = baseProps();
    render(<ConversationGoalModal {...props} />);
    fireEvent.click(screen.getByTestId('goal-cancel'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('renders a server error bar with retry and focuses it', async () => {
    const props = baseProps({ error: 'generic' });
    render(<ConversationGoalModal {...props} />);
    const errorBar = screen.getByTestId('goal-modal-error');
    expect(errorBar).toHaveAttribute('role', 'alert');
    expect(errorBar).toHaveTextContent('conversation.goal.errorGeneric');
    await waitFor(() => expect(errorBar).toHaveFocus());
    fireEvent.click(screen.getByTestId('goal-modal-retry'));
    expect(props.onRetry).toHaveBeenCalledTimes(1);
  });

  it('gives the criteria error its own id and links aria-describedby to it', async () => {
    render(
      <ConversationGoalModal
        {...baseProps({ mode: 'edit', initial: { text: 'Ship it', done_criteria: 'x'.repeat(1001) } })}
      />
    );
    await waitFor(() => expect(textInput()).toHaveValue('Ship it'));
    fireEvent.click(screen.getByTestId('goal-submit'));
    await waitFor(() => expect(criteriaInput()).toHaveAttribute('aria-invalid', 'true'));
    const describedBy = criteriaInput().getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    const modal = screen.getByTestId('goal-modal');
    const criteriaErrorNode = [...modal.querySelectorAll('span[id]')].find((node) => node.id === describedBy);
    expect(criteriaErrorNode).toBeTruthy();
    expect(criteriaErrorNode).toHaveTextContent('conversation.goal.errorInvalidInput');
    expect(screen.queryByTestId('goal-text-error')).toBeNull();

    // Triggering the required-goal error too must keep the two error ids distinct.
    fireEvent.change(textInput(), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('goal-submit'));
    const textError = await screen.findByTestId('goal-text-error');
    expect(textError.id).not.toBe(describedBy);
    expect(criteriaInput().getAttribute('aria-describedby')).toBe(describedBy);
    expect([...modal.querySelectorAll('span[id]')].some((node) => node.id === describedBy)).toBe(true);
  });

  it('maps GOAL_INVALID_INPUT to the goal field error instead of the alert bar', async () => {
    render(<ConversationGoalModal {...baseProps({ error: 'invalid-input' })} />);
    expect(screen.queryByTestId('goal-modal-error')).toBeNull();
    expect(screen.getByTestId('goal-text-error')).toHaveTextContent('conversation.goal.errorInvalidInput');
    expect(textInput()).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(textInput()).toHaveFocus());
  });
});
