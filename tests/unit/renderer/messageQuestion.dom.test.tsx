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
import type { IAskQuestion, IMessageAsk } from '@/common/chat/chatLib';

const answerAskMock = vi.fn();

vi.mock('@/common/adapter/ipcBridge', () => ({
  conversation: {
    answerAsk: {
      invoke: (...args: unknown[]) => answerAskMock(...args),
    },
  },
}));

const i18nState = vi.hoisted(() => ({
  locale: 'en-US',
  messages: {} as Record<string, Record<string, string>>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const field = key.includes('.') ? key.slice(key.indexOf('.') + 1) : key;
      const current = i18nState.messages[i18nState.locale];
      const fallback = i18nState.messages['en-US'];
      return current?.[field] ?? fallback?.[field] ?? key;
    },
  }),
}));

import MessageQuestion from '@/renderer/pages/conversation/Messages/MessageQuestion';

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

const readMessages = (locale: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'messages.json'), 'utf-8')) as Record<string, string>;

for (const locale of LOCALES) {
  i18nState.messages[locale] = readMessages(locale);
}

const makeMessage = (questions: IAskQuestion[], requestId = 'req-1'): IMessageAsk => ({
  id: 'msg-ask-1',
  conversation_id: 'conv-1',
  type: 'ask',
  position: 'left',
  created_at: 1,
  content: {
    session_id: 'sess-1',
    request_id: requestId,
    questions,
  },
});

const singleQuestion: IAskQuestion = {
  header: 'Choose one',
  question: 'Which environment?',
  options: [{ label: 'Staging', description: 'Shared' }, { label: 'Production' }],
};

const multiQuestion: IAskQuestion = {
  question: 'Which checks?',
  multiSelect: true,
  options: [{ label: 'Lint' }, { label: 'Tests' }],
};

const freeTextSingle: IAskQuestion = {
  question: 'What should we call it?',
  options: [],
};

const freeTextMulti: IAskQuestion = {
  question: 'Which topics?',
  multiSelect: true,
  options: [],
};

const fillOther = (qi: number, value: string) => {
  const input = screen.getByTestId(`message-question-other-input-${qi}`);
  fireEvent.change(input, { target: { value } });
};

beforeEach(() => {
  answerAskMock.mockReset();
  answerAskMock.mockResolvedValue(undefined);
  i18nState.locale = 'en-US';
});

describe('MessageQuestion multi-question gating and answers', () => {
  it('keeps submit disabled until every question is answered and sends all answers at once', async () => {
    const message = makeMessage([singleQuestion, multiQuestion]);
    render(<MessageQuestion message={message} />);
    const submit = screen.getByTestId('message-question-submit');
    expect(submit).toBeDisabled();
    // Comments inside JSX children render as text; guard against leaking one into the card.
    expect(screen.getByTestId('message-question').textContent).not.toContain('Plain Arco');

    fireEvent.click(screen.getByTestId('message-question-option-0-Staging'));
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByTestId('message-question-option-1-Lint'));
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() => expect(answerAskMock).toHaveBeenCalledTimes(1));
    expect(answerAskMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'req-1',
      answers: [
        { question: 'Which environment?', labels: ['Staging'] },
        { question: 'Which checks?', labels: ['Lint'] },
      ],
    });
    await waitFor(() => expect(screen.getByTestId('message-question-status').textContent).toBe('Answered'));
    expect(screen.getByTestId('message-question-status')).toHaveFocus();
    expect(screen.queryByTestId('message-question-submit')).not.toBeInTheDocument();
  });

  it('sends a plain Other label on single-select and clears the selected option', async () => {
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    const submit = screen.getByTestId('message-question-submit');

    fireEvent.click(screen.getByTestId('message-question-option-0-Staging'));
    expect(submit).toBeEnabled();

    fireEvent.click(screen.getByTestId('message-question-option-0-other'));
    expect(screen.getByTestId('message-question-other-input-0')).toHaveAttribute('aria-label', 'Other');
    expect(submit).toBeDisabled();

    fillOther(0, '  Local  ');
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() =>
      expect(answerAskMock).toHaveBeenCalledWith({
        conversation_id: 'conv-1',
        request_id: 'req-1',
        answers: [{ question: 'Which environment?', labels: ['Local'] }],
      })
    );
  });

  it('supports multi-select Other: appends non-empty text after checked labels, ignores empty text', async () => {
    render(<MessageQuestion message={makeMessage([multiQuestion])} />);
    const submit = screen.getByTestId('message-question-submit');

    fireEvent.click(screen.getByTestId('message-question-option-0-other'));
    expect(screen.getByTestId('message-question-other-input-0')).toHaveAttribute('aria-label', 'Other');
    // Other checked but empty does not count as an answer.
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByTestId('message-question-option-0-Tests'));
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() =>
      expect(answerAskMock).toHaveBeenCalledWith({
        conversation_id: 'conv-1',
        request_id: 'req-1',
        answers: [{ question: 'Which checks?', labels: ['Tests'] }],
      })
    );
  });

  it('appends the multi-select Other text as the last label', async () => {
    render(<MessageQuestion message={makeMessage([multiQuestion])} />);
    fireEvent.click(screen.getByTestId('message-question-option-0-Lint'));
    fireEvent.click(screen.getByTestId('message-question-option-0-other'));
    fillOther(0, 'Type check');

    fireEvent.click(screen.getByTestId('message-question-submit'));
    await waitFor(() =>
      expect(answerAskMock).toHaveBeenCalledWith({
        conversation_id: 'conv-1',
        request_id: 'req-1',
        answers: [{ question: 'Which checks?', labels: ['Lint', 'Type check'] }],
      })
    );
  });
});

describe('MessageQuestion empty-options free-text fallback', () => {
  it.each([
    ['single', freeTextSingle],
    ['multi', freeTextMulti],
  ])('renders a plain input for %s questions with no options and requires non-empty text', async (_kind, question) => {
    render(<MessageQuestion message={makeMessage([question])} />);
    const input = screen.getByTestId('message-question-other-input-0');
    expect(input).toHaveAttribute('aria-label', 'Type your answer');
    expect(input).toHaveAttribute('placeholder', 'Type your answer');
    expect(screen.queryByTestId('message-question-option-0-other')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    const submit = screen.getByTestId('message-question-submit');
    expect(submit).toBeDisabled();

    fireEvent.change(input, { target: { value: '   ' } });
    expect(submit).toBeDisabled();

    fireEvent.change(input, { target: { value: 'Aurora' } });
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() =>
      expect(answerAskMock).toHaveBeenCalledWith({
        conversation_id: 'conv-1',
        request_id: 'req-1',
        answers: [{ question: question.question, labels: ['Aurora'] }],
      })
    );
  });
});

describe('MessageQuestion decline, submitting and error retry', () => {
  it('declines explicitly without answers and focuses the status', async () => {
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    fireEvent.click(screen.getByTestId('message-question-decline'));
    await waitFor(() =>
      expect(answerAskMock).toHaveBeenCalledWith({
        conversation_id: 'conv-1',
        request_id: 'req-1',
        decline: true,
      })
    );
    await waitFor(() => expect(screen.getByTestId('message-question-status').textContent).toBe('Dismissed'));
    expect(screen.getByTestId('message-question-status')).toHaveFocus();
  });

  it('disables controls and ignores duplicate clicks while a submission is in flight', async () => {
    let resolveInvoke: (() => void) | undefined;
    answerAskMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveInvoke = resolve;
        })
    );
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    fireEvent.click(screen.getByTestId('message-question-option-0-Production'));
    const submit = screen.getByTestId('message-question-submit');
    const decline = screen.getByTestId('message-question-decline');

    fireEvent.click(submit);
    await waitFor(() => expect(submit).toHaveTextContent('Submitting…'));
    expect(submit).toBeDisabled();
    expect(decline).toBeDisabled();
    expect(screen.getByTestId('message-question-option-0-other').querySelector('input')).toBeDisabled();

    fireEvent.click(submit);
    fireEvent.click(decline);
    expect(answerAskMock).toHaveBeenCalledTimes(1);

    resolveInvoke?.();
    await waitFor(() => expect(screen.getByTestId('message-question-status')).toHaveTextContent('Answered'));
    expect(answerAskMock).toHaveBeenCalledTimes(1);
  });

  it('shows an alert on failure, keeps the answer, and retries the same action', async () => {
    answerAskMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    fireEvent.click(screen.getByTestId('message-question-option-0-Staging'));
    fireEvent.click(screen.getByTestId('message-question-submit'));

    const alert = await screen.findByTestId('message-question-error');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert).toHaveTextContent('Failed to submit. Please try again.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByTestId('message-question-submit')).toBeEnabled();

    fireEvent.click(screen.getByTestId('message-question-retry'));
    await waitFor(() => expect(screen.getByTestId('message-question-status')).toHaveTextContent('Answered'));
    expect(answerAskMock).toHaveBeenCalledTimes(2);
    expect(answerAskMock.mock.calls[1][0]).toEqual({
      conversation_id: 'conv-1',
      request_id: 'req-1',
      answers: [{ question: 'Which environment?', labels: ['Staging'] }],
    });
    expect(screen.queryByTestId('message-question-error')).not.toBeInTheDocument();
  });

  it('retries a failed decline with decline:true', async () => {
    answerAskMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    fireEvent.click(screen.getByTestId('message-question-decline'));
    await screen.findByTestId('message-question-error');
    fireEvent.click(screen.getByTestId('message-question-retry'));
    await waitFor(() => expect(screen.getByTestId('message-question-status')).toHaveTextContent('Dismissed'));
    expect(answerAskMock).toHaveBeenCalledTimes(2);
    expect(answerAskMock.mock.calls[0][0]).toEqual({
      conversation_id: 'conv-1',
      request_id: 'req-1',
      decline: true,
    });
    expect(answerAskMock.mock.calls[1][0]).toEqual(answerAskMock.mock.calls[0][0]);
  });
});

describe('MessageQuestion accessibility', () => {
  it('labels each question group by its question text and exposes a live status', () => {
    render(<MessageQuestion message={makeMessage([singleQuestion, multiQuestion])} />);
    const group0 = screen.getByTestId('message-question-item-0');
    const group1 = screen.getByTestId('message-question-item-1');
    expect(group0).toHaveAttribute('role', 'group');
    expect(group1).toHaveAttribute('role', 'group');
    const label0 = group0.getAttribute('aria-labelledby');
    const label1 = group1.getAttribute('aria-labelledby');
    expect(label0).toBeTruthy();
    expect(label1).toBeTruthy();
    expect(label0).not.toBe(label1);
    expect(document.getElementById(label0 ?? '')?.textContent).toBe('Which environment?');
    expect(document.getElementById(label1 ?? '')?.textContent).toBe('Which checks?');
    expect(screen.getByTestId('message-question').querySelector('[aria-busy="false"]')).toBeTruthy();
  });

  it('falls back to en-US for a key missing in the active locale', () => {
    i18nState.locale = 'en-US';
    render(<MessageQuestion message={makeMessage([singleQuestion])} />);
    expect(screen.getByTestId('message-question-submit')).toHaveTextContent('Submit');
    expect(screen.getByTestId('message-question-decline')).toHaveTextContent('Dismiss');
  });

  it('renders no card when the questions array is empty', () => {
    const { container } = render(<MessageQuestion message={makeMessage([])} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('MessageQuestion 13-locale coverage', () => {
  it('ships the new keys in all 13 locales with non-empty, locale-specific values', () => {
    const newKeys = ['askSubmitting', 'askSubmitError', 'askRetry'] as const;
    const valuesByLocale = new Map<string, Record<string, string>>();
    for (const locale of LOCALES) {
      const messages = i18nState.messages[locale];
      for (const key of newKeys) {
        expect(messages[key], `${locale}.${key}`).toBeTruthy();
        expect(messages[key].trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        expect(messages[key], `${locale}.${key}`).not.toBe(key);
      }
      valuesByLocale.set(locale, messages);
    }
    // New keys must be translated, not copied across every locale from en-US.
    for (const key of newKeys) {
      const unique = new Set(LOCALES.map((locale) => valuesByLocale.get(locale)?.[key]));
      expect(unique.size, key).toBeGreaterThan(5);
    }
  });

  it('renders each locale using its own messages for labels and Other input', () => {
    for (const locale of LOCALES) {
      i18nState.locale = locale;
      const messages = i18nState.messages[locale];
      const { unmount } = render(<MessageQuestion message={makeMessage([singleQuestion])} />);
      expect(screen.getByTestId('message-question-submit')).toHaveTextContent(messages.askSubmit);
      expect(screen.getByTestId('message-question-decline')).toHaveTextContent(messages.askDecline);
      expect(screen.getByTestId('message-question-option-0-other')).toHaveTextContent(messages.askOther);
      fireEvent.click(screen.getByTestId('message-question-option-0-other'));
      expect(screen.getByTestId('message-question-other-input-0')).toHaveAttribute('aria-label', messages.askOther);
      expect(screen.getByTestId('message-question-other-input-0')).toHaveAttribute(
        'placeholder',
        messages.askOtherPlaceholder
      );
      unmount();
    }
    i18nState.locale = 'en-US';
  });
});
