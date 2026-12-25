/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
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

  it('locks save, cancel and the textarea while a save is in flight (P5-1586)', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='Rules' onSave={onSave} onCancel={onCancel} submitting />);

    const save = screen.getByTestId('member-rules-save');
    const cancel = screen.getByTestId('member-rules-cancel');
    const textarea = screen.getByTestId('member-rules-input');
    expect(save).toBeDisabled();
    expect(save).toHaveClass('arco-btn-loading');
    expect(cancel).toBeDisabled();
    expect(textarea).toBeDisabled();

    fireEvent.click(save);
    fireEvent.click(cancel);
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('counts trimmed characters and blocks saving above 32000 with a local error (P5-1586)', () => {
    const onSave = vi.fn();
    render(<MemberRulesModal open initialRules='' onSave={onSave} onCancel={vi.fn()} />);

    const textarea = screen.getByTestId('member-rules-input');
    const save = screen.getByTestId('member-rules-save');
    expect(screen.getByTestId('member-rules-count')).toHaveTextContent('0 / 32000');

    // Leading/trailing whitespace is trimmed before measuring, matching the backend.
    fireEvent.change(textarea, { target: { value: `  ${'a'.repeat(32000)}  ` } });
    expect(screen.getByTestId('member-rules-count')).toHaveTextContent('32000 / 32000');
    expect(screen.queryByTestId('member-rules-too-long')).not.toBeInTheDocument();
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.change(textarea, { target: { value: 'a'.repeat(32001) } });
    expect(screen.getByTestId('member-rules-count')).toHaveTextContent('32001 / 32000');
    const error = screen.getByTestId('member-rules-too-long');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent('32000');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.change(textarea, { target: { value: 'a'.repeat(31999) } });
    expect(screen.queryByTestId('member-rules-too-long')).not.toBeInTheDocument();
    expect(save).not.toBeDisabled();
  });

  it('caps the modal width to the viewport so narrow viewports do not overflow (P5-1586)', () => {
    render(<MemberRulesModal open initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />);

    const modal = document.querySelector('.arco-modal') as HTMLElement | null;
    expect(modal).not.toBeNull();
    expect(modal?.style.maxWidth).toBe('calc(100vw - 32px)');
  });

  it('shows the member name in the title and the textarea label when memberName is provided (P5-1609)', () => {
    render(<MemberRulesModal open memberName='Alice' initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByText('Member rules · Alice')).toBeInTheDocument();
    expect(screen.getByTestId('member-rules-input')).toHaveAttribute('aria-label', 'Member rules · Alice');
  });

  it('falls back to the plain title when memberName is missing or blank (P5-1609)', () => {
    const { rerender } = render(
      <MemberRulesModal open memberName='   ' initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getByText('Member rules')).toBeInTheDocument();
    expect(screen.getByTestId('member-rules-input')).toHaveAttribute('aria-label', 'Member rules');

    rerender(<MemberRulesModal open initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Member rules')).toBeInTheDocument();
    expect(screen.queryByText(/Member rules ·/)).not.toBeInTheDocument();
  });

  it('focuses the textarea after the modal opens (P5-1609)', async () => {
    const props = { initialRules: '', onSave: vi.fn(), onCancel: vi.fn() };
    const { rerender } = render(<MemberRulesModal open={false} {...props} />);
    rerender(<MemberRulesModal open {...props} />);

    const textarea = screen.getByTestId('member-rules-input');
    await waitFor(() => expect(textarea).toHaveFocus());
  });

  it('closes without saving when the trimmed rules are unchanged (P5-1609)', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='Existing rules' onSave={onSave} onCancel={onCancel} />);

    fireEvent.click(screen.getByTestId('member-rules-save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('treats whitespace-only edits as unchanged and closes without saving (P5-1609)', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='Existing rules' onSave={onSave} onCancel={onCancel} />);

    fireEvent.change(screen.getByTestId('member-rules-input'), { target: { value: '  Existing rules  ' } });
    fireEvent.click(screen.getByTestId('member-rules-save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('treats an empty draft over empty stored rules as unchanged (P5-1609)', () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(<MemberRulesModal open initialRules='' onSave={onSave} onCancel={onCancel} />);

    fireEvent.click(screen.getByTestId('member-rules-save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('uses the bracket-free placeholder and the polished clear hint (P5-1609)', () => {
    render(<MemberRulesModal open initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByTestId('member-rules-input')).toHaveAttribute('placeholder', 'Rules specific to this member');
    expect(screen.getByText('Save an empty field to clear the member rules.')).toBeInTheDocument();
  });

  it('keeps a long member name title on one line with an ellipsis style and a full-text tooltip (P5-1613)', () => {
    const longName = 'A very long member name that would otherwise wrap across multiple lines '.repeat(2).trim();
    render(<MemberRulesModal open memberName={longName} initialRules='' onSave={vi.fn()} onCancel={vi.fn()} />);
    const fullTitle = `Member rules · ${longName}`;

    const title = screen.getByTestId('member-rules-title');
    expect(title).toHaveTextContent(fullTitle);
    expect(title).toHaveAttribute('title', fullTitle);
    expect(title.closest('.arco-modal-title')).not.toBeNull();
    expect(screen.getByTestId('member-rules-input')).toHaveAttribute('aria-label', fullTitle);

    // jsdom does not apply CSS modules; assert the single-line ellipsis contract in the module file.
    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'packages/desktop/src/renderer/pages/team/components/MemberRulesModal.module.css'),
      'utf-8'
    );
    expect(css).toMatch(/\.title\s*\{[^}]*max-width:\s*100%/);
    expect(css).toMatch(/\.title\s*\{[^}]*overflow:\s*hidden/);
    expect(css).toMatch(/\.title\s*\{[^}]*text-overflow:\s*ellipsis/);
    expect(css).toMatch(/\.title\s*\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/:global\(\.arco-modal-title\)\s*\{[^}]*min-width:\s*0/);
  });
});
