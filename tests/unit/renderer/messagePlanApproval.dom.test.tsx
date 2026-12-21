/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessagePlanApproval } from '@/common/chat/chatLib';

const answerPlanApprovalMock = vi.fn();

vi.mock('@/common/adapter/ipcBridge', () => ({
  conversation: {
    answerPlanApproval: {
      invoke: (...args: unknown[]) => answerPlanApprovalMock(...args),
    },
  },
}));

vi.mock('@renderer/components/Markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <div data-testid='plan-markdown'>{children}</div>,
}));

vi.mock('@renderer/hooks/context/ConversationContext', () => ({
  useConversationContextSafe: () => ({ workspace: '/workspace' }),
}));

vi.mock('@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview', () => ({
  useOptionalLocalFilePreview: () => vi.fn(),
}));

const i18nState = vi.hoisted(() => ({
  locale: 'en-US',
  messages: {} as Record<string, Record<string, string>>,
  common: {} as Record<string, Record<string, string>>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const table = moduleName === 'common' ? i18nState.common : i18nState.messages;
      const current = table[i18nState.locale];
      const fallback = table['en-US'];
      return current?.[field] ?? fallback?.[field] ?? key;
    },
  }),
}));

import MessagePlanApproval from '@/renderer/pages/conversation/Messages/MessagePlanApproval';

const LOCALES = [
  'zh-CN',
  'en-US',
  'ja-JP',
  'zh-TW',
  'ko-KR',
  'tr-TR',
  'ru-RU',
  'uk-UA',
  'pt-BR',
  'de-DE',
  'es-ES',
  'fr-FR',
  'fa-IR',
];

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const readLocale = (locale: string, moduleName: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, `${moduleName}.json`), 'utf-8')) as Record<string, string>;

for (const locale of LOCALES) {
  i18nState.messages[locale] = readLocale(locale, 'messages');
  i18nState.common[locale] = readLocale(locale, 'common');
}

const SHORT_PLAN = '# Implementation plan\n\n1. Add the card\n2. Wire recovery';
const LONG_PLAN = Array.from({ length: 24 }, (_, index) => `- step ${index + 1}`).join('\n');

const makeMessage = (plan: string, extra: Partial<IMessagePlanApproval['content']> = {}): IMessagePlanApproval => ({
  id: 'msg-plan-1',
  conversation_id: 'conv-1',
  type: 'plan_approval',
  position: 'left',
  created_at: 1,
  content: {
    session_id: 'conv-1',
    request_id: 'plan-req-1',
    plan,
    ...extra,
  },
});

beforeEach(() => {
  answerPlanApprovalMock.mockReset();
  answerPlanApprovalMock.mockResolvedValue(undefined);
  i18nState.locale = 'en-US';
});

describe('MessagePlanApproval rendering and accessibility', () => {
  it('renders the plan via MarkdownView with title, path and approve/reject controls', () => {
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN, { plan_path: '.aionrs/plans/s1.md' })} />);

    const region = screen.getByTestId('plan-approval-region');
    expect(region).toHaveAttribute('role', 'region');
    expect(region).toHaveAttribute('aria-busy', 'false');
    const title = screen.getByTestId('plan-approval-title');
    expect(title.textContent).toBe('Plan approval');
    expect(region).toHaveAttribute('aria-labelledby', title.id);
    expect(screen.getByTestId('plan-approval-path').textContent).toBe('.aionrs/plans/s1.md');
    const markdown = screen.getByTestId('plan-markdown');
    expect(markdown.textContent).toBe(SHORT_PLAN);
    expect(screen.getByTestId('plan-approval-body').getAttribute('data-collapsed')).toBe('false');
    expect(screen.queryByTestId('plan-approval-toggle')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-approval-approve').textContent).toBe('Approve');
    expect(screen.getByTestId('plan-approval-reject').textContent).toBe('Reject');
  });

  it('renders nothing for a blank plan', () => {
    const { container } = render(<MessagePlanApproval message={makeMessage('   \n  ')} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('collapses long plans by default and toggles expand/collapse with aria-expanded', () => {
    render(<MessagePlanApproval message={makeMessage(LONG_PLAN)} />);
    const body = screen.getByTestId('plan-approval-body');
    expect(body.getAttribute('data-collapsed')).toBe('true');
    expect(screen.getByTestId('plan-markdown').textContent).toBe(LONG_PLAN);
    const toggle = screen.getByTestId('plan-approval-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle.textContent).toBe('Show full plan');

    fireEvent.click(toggle);
    expect(body.getAttribute('data-collapsed')).toBe('false');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle.textContent).toBe('Collapse plan');

    fireEvent.click(toggle);
    expect(body.getAttribute('data-collapsed')).toBe('true');
    expect(toggle.textContent).toBe('Show full plan');
  });
});

describe('MessagePlanApproval decisions', () => {
  it('approves with approved:true and no feedback', async () => {
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-approve'));

    await waitFor(() => expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1));
    expect(answerPlanApprovalMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'plan-req-1',
      approved: true,
    });
    expect(answerPlanApprovalMock.mock.calls[0][0]).not.toHaveProperty('feedback');
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Approved'));
    expect(screen.getByTestId('plan-approval-status')).toHaveAttribute('role', 'status');
    expect(screen.getByTestId('plan-approval-status')).toHaveFocus();
    expect(screen.queryByTestId('plan-approval-approve')).not.toBeInTheDocument();
  });

  it('rejects with trimmed feedback in two steps and focuses the feedback input', async () => {
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-reject'));

    const feedback = screen.getByTestId('plan-approval-feedback');
    expect(feedback).toHaveAttribute('aria-label', 'Add revision feedback (optional)');
    await waitFor(() => expect(feedback).toHaveFocus());
    fireEvent.change(feedback, { target: { value: '  Add rollback steps  ' } });
    fireEvent.click(screen.getByTestId('plan-approval-reject-confirm'));

    await waitFor(() => expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1));
    expect(answerPlanApprovalMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'plan-req-1',
      approved: false,
      feedback: 'Add rollback steps',
    });
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Rejected'));
    expect(screen.getByTestId('plan-approval-status')).toHaveFocus();
  });

  it('rejects without feedback key when the feedback box is empty or whitespace', async () => {
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-reject'));
    fireEvent.change(screen.getByTestId('plan-approval-feedback'), { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('plan-approval-reject-confirm'));

    await waitFor(() => expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1));
    expect(answerPlanApprovalMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'plan-req-1',
      approved: false,
    });
    expect(answerPlanApprovalMock.mock.calls[0][0]).not.toHaveProperty('feedback');
  });

  it('cancels the reject step without invoking the endpoint', () => {
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-reject'));
    expect(screen.getByTestId('plan-approval-feedback')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('plan-approval-reject-cancel'));

    expect(screen.queryByTestId('plan-approval-feedback')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-approval-approve')).toBeEnabled();
    expect(screen.getByTestId('plan-approval-reject')).toBeEnabled();
    expect(answerPlanApprovalMock).not.toHaveBeenCalled();
  });
});

describe('MessagePlanApproval submitting and error retry', () => {
  it('disables controls and ignores duplicate approve clicks while in flight', async () => {
    let resolveInvoke: (() => void) | undefined;
    answerPlanApprovalMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveInvoke = resolve;
        })
    );
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    const approve = screen.getByTestId('plan-approval-approve');
    const reject = screen.getByTestId('plan-approval-reject');

    fireEvent.click(approve);
    await waitFor(() => expect(approve.textContent).toBe('Submitting…'));
    expect(approve).toBeDisabled();
    expect(reject).toBeDisabled();
    expect(screen.getByTestId('plan-approval-region')).toHaveAttribute('aria-busy', 'true');

    fireEvent.click(approve);
    fireEvent.click(reject);
    expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1);

    resolveInvoke?.();
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Approved'));
    expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1);
  });

  it('locks feedback, confirm and cancel while a reject decision is in flight', async () => {
    let resolveInvoke: (() => void) | undefined;
    answerPlanApprovalMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveInvoke = resolve;
        })
    );
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-reject'));
    fireEvent.change(screen.getByTestId('plan-approval-feedback'), { target: { value: 'needs work' } });
    const confirm = screen.getByTestId('plan-approval-reject-confirm');
    const cancel = screen.getByTestId('plan-approval-reject-cancel');

    fireEvent.click(confirm);
    await waitFor(() => expect(confirm.textContent).toBe('Submitting…'));
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(screen.getByTestId('plan-approval-feedback')).toBeDisabled();

    fireEvent.click(confirm);
    expect(answerPlanApprovalMock).toHaveBeenCalledTimes(1);
    resolveInvoke?.();
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Rejected'));
  });

  it('shows an alert on approve failure, focuses it and retries the same decision', async () => {
    answerPlanApprovalMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-approve'));

    const alert = await screen.findByTestId('plan-approval-error');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert.textContent).toContain('Failed to submit. Please try again.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByTestId('plan-approval-approve')).toBeEnabled();

    fireEvent.click(screen.getByTestId('plan-approval-retry'));
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Approved'));
    expect(answerPlanApprovalMock).toHaveBeenCalledTimes(2);
    expect(answerPlanApprovalMock.mock.calls[1][0]).toEqual({
      conversation_id: 'conv-1',
      request_id: 'plan-req-1',
      approved: true,
    });
    expect(screen.queryByTestId('plan-approval-error')).not.toBeInTheDocument();
  });

  it('retries a failed reject with the same feedback', async () => {
    answerPlanApprovalMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    render(<MessagePlanApproval message={makeMessage(SHORT_PLAN)} />);
    fireEvent.click(screen.getByTestId('plan-approval-reject'));
    fireEvent.change(screen.getByTestId('plan-approval-feedback'), { target: { value: 'Split into phases' } });
    fireEvent.click(screen.getByTestId('plan-approval-reject-confirm'));
    await screen.findByTestId('plan-approval-error');

    fireEvent.click(screen.getByTestId('plan-approval-retry'));
    await waitFor(() => expect(screen.getByTestId('plan-approval-status').textContent).toBe('Rejected'));
    expect(answerPlanApprovalMock).toHaveBeenCalledTimes(2);
    expect(answerPlanApprovalMock.mock.calls[1][0]).toEqual({
      conversation_id: 'conv-1',
      request_id: 'plan-req-1',
      approved: false,
      feedback: 'Split into phases',
    });
  });
});

describe('MessagePlanApproval 13-locale coverage', () => {
  const NEW_KEYS = [
    'planApprovalTitle',
    'planApprove',
    'planReject',
    'planRejectConfirm',
    'planFeedbackPlaceholder',
    'planApproved',
    'planRejected',
    'planExpand',
    'planCollapse',
  ] as const;

  it('ships all new keys in all 13 locales with non-empty, locale-specific values', () => {
    for (const locale of LOCALES) {
      const messages = i18nState.messages[locale];
      for (const key of NEW_KEYS) {
        expect(messages[key], `${locale}.${key}`).toBeTruthy();
        expect(messages[key].trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(messages[key], `${locale}.${key}`).not.toBe(key);
      }
    }
    for (const key of NEW_KEYS) {
      const unique = new Set(LOCALES.map((locale) => i18nState.messages[locale][key]));
      expect(unique.size, key).toBeGreaterThan(5);
    }
  });

  it('renders each locale with its own title, actions, feedback and toggle strings', () => {
    for (const locale of LOCALES) {
      i18nState.locale = locale;
      const messages = i18nState.messages[locale];
      const common = i18nState.common[locale];
      const { unmount } = render(<MessagePlanApproval message={makeMessage(LONG_PLAN)} />);
      expect(screen.getByTestId('plan-approval-title').textContent).toBe(messages.planApprovalTitle);
      expect(screen.getByTestId('plan-approval-approve').textContent).toBe(messages.planApprove);
      expect(screen.getByTestId('plan-approval-reject').textContent).toBe(messages.planReject);
      expect(screen.getByTestId('plan-approval-toggle').textContent).toBe(messages.planExpand);
      fireEvent.click(screen.getByTestId('plan-approval-toggle'));
      expect(screen.getByTestId('plan-approval-toggle').textContent).toBe(messages.planCollapse);
      fireEvent.click(screen.getByTestId('plan-approval-reject'));
      expect(screen.getByTestId('plan-approval-feedback')).toHaveAttribute(
        'aria-label',
        messages.planFeedbackPlaceholder
      );
      expect(screen.getByTestId('plan-approval-reject-confirm').textContent).toBe(messages.planRejectConfirm);
      expect(screen.getByTestId('plan-approval-reject-cancel').textContent).toBe(common.cancel);
      unmount();
    }
    i18nState.locale = 'en-US';
  });
});
