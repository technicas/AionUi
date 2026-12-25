/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

import MemberRulesModal from '@/renderer/pages/team/components/MemberRulesModal';

afterEach(() => {
  cleanup();
});

describe('MemberRulesModal (P5-1572)', () => {
  it('prefills the textarea with the current rules and saves the edited text', async () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='Existing rules' onSave={onSave} onCancel={onCancel} />);

    const textarea = screen.getByTestId('member-rules-input') as HTMLTextAreaElement;
    expect(textarea.value).toBe('Existing rules');
    expect(screen.getByText(/same injection channel/i)).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'Only review pull requests' } });
    fireEvent.click(screen.getByTestId('member-rules-save'));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith('Only review pull requests'));
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('saves an empty string when the rules are cleared', async () => {
    const onSave = vi.fn();
    render(<MemberRulesModal open initialRules='Old rules' onSave={onSave} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByTestId('member-rules-input'), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('member-rules-save'));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(''));
  });

  it('cancels without saving', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='Keep me' onSave={onSave} onCancel={onCancel} />);

    fireEvent.change(screen.getByTestId('member-rules-input'), { target: { value: 'Changed' } });
    fireEvent.click(screen.getByTestId('member-rules-cancel'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('prefills the latest initialRules each time it opens', () => {
    const { rerender } = render(<MemberRulesModal open initialRules='Old text' onSave={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByTestId('member-rules-input') as HTMLTextAreaElement).value).toBe('Old text');

    rerender(<MemberRulesModal open={false} initialRules='Old text' onSave={vi.fn()} onCancel={vi.fn()} />);
    rerender(<MemberRulesModal open initialRules='Updated by the Leader' onSave={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByTestId('member-rules-input') as HTMLTextAreaElement).value).toBe('Updated by the Leader');
  });

  it('shows the disabled reason and blocks saving when provided', () => {
    const onSave = vi.fn();
    render(
      <MemberRulesModal
        open
        initialRules=''
        disabledReason='This member has no assistant bound, so its rules cannot be edited.'
        onSave={onSave}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('This member has no assistant bound, so its rules cannot be edited.')).toBeInTheDocument();
    const save = screen.getByTestId('member-rules-save');
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });
});
