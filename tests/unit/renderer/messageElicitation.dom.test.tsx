/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageElicitation } from '@/common/chat/chatLib';

const answerElicitationMock = vi.fn();

vi.mock('@/common/adapter/ipcBridge', () => ({
  conversation: {
    answerElicitation: {
      invoke: (...args: unknown[]) => answerElicitationMock(...args),
    },
  },
}));

vi.mock('@/common/adapter/httpBridge', () => ({
  isBackendHttpError: (error: unknown) =>
    Boolean(error && typeof error === 'object' && (error as { name?: unknown }).name === 'BackendHttpError'),
}));

const i18nState = vi.hoisted(() => ({
  locale: 'en-US',
  messages: {} as Record<string, Record<string, string>>,
  common: {} as Record<string, Record<string, string>>,
}));

const flatten = (
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> => {
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flatten(value as Record<string, unknown>, full, out);
    } else {
      out[full] = String(value);
    }
  }
  return out;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const table = moduleName === 'common' ? i18nState.common : i18nState.messages;
      const template = table[i18nState.locale]?.[field] ?? table['en-US']?.[field] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import MessageElicitation from '@/renderer/pages/conversation/Messages/MessageElicitation';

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

for (const locale of LOCALES) {
  const messages = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'messages.json'), 'utf-8')) as Record<
    string,
    unknown
  >;
  const common = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'common.json'), 'utf-8')) as Record<
    string,
    unknown
  >;
  i18nState.messages[locale] = flatten(messages);
  i18nState.common[locale] = flatten(common);
}

const makeMessage = (
  overrides: Partial<IMessageElicitation['content']> = {},
  id = 'elicit-msg-1'
): IMessageElicitation => ({
  id,
  conversation_id: 'conv-1',
  type: 'elicitation',
  position: 'left',
  created_at: 1,
  content: {
    session_id: 'sess-1',
    request_id: 'elicit-1',
    server: 'aionui-cua',
    message: 'Allow CUA to control Notepad?',
    requested_schema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string', title: 'App name', description: 'The application', minLength: 2 },
        note: { type: 'string', title: 'Note' },
        choice: { type: 'string', title: 'Mode', enum: ['fast', 'safe'], default: 'fast' },
        count: { type: 'integer', title: 'Count', minimum: 1, maximum: 5, default: 2 },
        flag: { type: 'boolean', title: 'Allow flag', default: false },
      },
    },
    ...overrides,
  },
});

const inputOf = (key: string): HTMLInputElement => {
  const block = screen.getByTestId(`message-elicitation-field-${key}`);
  const input = block.querySelector('input');
  if (!input) throw new Error(`no input for ${key}`);
  return input as HTMLInputElement;
};

beforeEach(() => {
  answerElicitationMock.mockReset();
  answerElicitationMock.mockResolvedValue(undefined);
  i18nState.locale = 'en-US';
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  cleanup();
});

describe('MessageElicitation schema rendering', () => {
  it('renders title/server/message and all supported field controls', () => {
    render(<MessageElicitation message={makeMessage()} />);

    const card = screen.getByTestId('message-elicitation');
    expect(card).toBeInTheDocument();
    expect(screen.getByTestId('message-elicitation-panel')).toHaveAttribute('aria-busy', 'false');
    const region = screen.getByRole('region');
    const title = screen.getByTestId('message-elicitation-title');
    expect(region).toHaveAttribute('aria-labelledby', title.id);
    expect(title.textContent).toBe('Request from aionui-cua');
    expect(title.querySelector('bdi')?.getAttribute('dir')).toBe('ltr');
    expect(title.querySelector('bdi')?.textContent).toBe('aionui-cua');
    expect(card).toHaveTextContent('MCP');
    const message = screen.getByTestId('message-elicitation-message');
    expect(message).toHaveAttribute('dir', 'auto');
    expect(message.textContent).toBe('Allow CUA to control Notepad?');

    expect(within(screen.getByTestId('message-elicitation-field-name')).getByText('App name')).toBeInTheDocument();
    expect(screen.getByText('The application')).toBeInTheDocument();
    expect(within(screen.getByTestId('message-elicitation-field-name')).getByText('Required')).toBeInTheDocument();
    expect(screen.getByTestId('message-elicitation-field-flag')).toHaveTextContent('No');
    expect(screen.getByTestId('message-elicitation-field-choice')).toHaveTextContent('fast');
    expect(inputOf('count').value).toBe('2');
    expect(inputOf('name').value).toBe('');
  });

  it('submits typed accept content via the accept button and enters the accepted terminal state', async () => {
    render(<MessageElicitation message={makeMessage()} />);

    fireEvent.change(inputOf('name'), { target: { value: 'Notepad' } });
    fireEvent.click(screen.getByRole('switch'));

    const form = document.querySelector('form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    expect(answerElicitationMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'elicit-1',
      action: 'accept',
      content: {
        name: 'Notepad',
        choice: 'fast',
        count: 2,
        flag: true,
      },
    });
    const status = await screen.findByTestId('message-elicitation-status');
    expect(status).toHaveAttribute('data-state', 'accepted');
    expect(status).toHaveAttribute('role', 'status');
    expect(status.textContent).toBe('Accepted');
    expect(screen.queryByTestId('message-elicitation-accept')).not.toBeInTheDocument();
    await waitFor(() => expect(status).toHaveFocus());
  });

  it('marks accept aria-disabled when required fields are missing, reveals errors and focuses the first invalid field', () => {
    render(<MessageElicitation message={makeMessage()} />);
    const accept = screen.getByTestId('message-elicitation-accept');
    expect(accept).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByTestId('message-elicitation-error-name')).not.toBeInTheDocument();

    fireEvent.click(accept);

    expect(answerElicitationMock).not.toHaveBeenCalled();
    const error = screen.getByTestId('message-elicitation-error-name');
    expect(error.textContent).toBe('Please fill in this field');
    expect(error).toHaveAttribute('role', 'alert');
    expect(inputOf('name')).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(inputOf('name'));
    expect(screen.getByTestId('message-elicitation-accept')).toHaveAttribute('aria-disabled', 'true');

    fireEvent.change(inputOf('name'), { target: { value: 'App' } });
    expect(screen.getByTestId('message-elicitation-accept')).toHaveAttribute('aria-disabled', 'false');
    expect(screen.queryByTestId('message-elicitation-error-name')).not.toBeInTheDocument();
  });

  it('shows field errors on blur and links help/error ids', () => {
    render(<MessageElicitation message={makeMessage()} />);
    const input = inputOf('name');
    expect(input).toHaveAttribute('aria-describedby', expect.stringContaining('-help'));
    fireEvent.blur(input);
    const error = screen.getByTestId('message-elicitation-error-name');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(error.id);
  });

  it('submits accept via the accept button click', async () => {
    const simple = makeMessage({
      requested_schema: { type: 'object', properties: { ok: { type: 'boolean', title: 'OK' } } },
    });
    render(<MessageElicitation message={simple} />);
    fireEvent.click(screen.getByTestId('message-elicitation-accept'));
    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    expect(answerElicitationMock).toHaveBeenCalledWith({
      conversation_id: 'conv-1',
      request_id: 'elicit-1',
      action: 'accept',
      content: {},
    });
  });
});

describe('MessageElicitation decline / cancel / submit lifecycle', () => {
  it('sends decline and cancel without a content key and shows terminal states', async () => {
    render(<MessageElicitation message={makeMessage()} />);
    fireEvent.click(screen.getByTestId('message-elicitation-decline'));
    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    const declinePayload = answerElicitationMock.mock.calls[0][0] as Record<string, unknown>;
    expect(declinePayload).toEqual({ conversation_id: 'conv-1', request_id: 'elicit-1', action: 'decline' });
    expect(declinePayload).not.toHaveProperty('content');
    expect((await screen.findByTestId('message-elicitation-status')).textContent).toBe('Declined');

    cleanup();
    answerElicitationMock.mockClear();
    render(<MessageElicitation message={makeMessage({ request_id: 'elicit-cancel' }, 'elicit-msg-2')} />);
    fireEvent.click(screen.getByTestId('message-elicitation-cancel'));
    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    const cancelPayload = answerElicitationMock.mock.calls[0][0] as Record<string, unknown>;
    expect(cancelPayload).toEqual({ conversation_id: 'conv-1', request_id: 'elicit-cancel', action: 'cancel' });
    expect(cancelPayload).not.toHaveProperty('content');
    expect((await screen.findByTestId('message-elicitation-status')).textContent).toBe('Cancelled');
  });

  it('locks controls while submitting and ignores repeated clicks (single flight)', async () => {
    let resolveAnswer: () => void = () => {};
    answerElicitationMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveAnswer = resolve;
        })
    );
    render(<MessageElicitation message={makeMessage()} />);

    fireEvent.click(screen.getByTestId('message-elicitation-decline'));

    await waitFor(() => expect(screen.getByTestId('message-elicitation-panel')).toHaveAttribute('aria-busy', 'true'));
    expect(screen.getByTestId('message-elicitation-decline')).toBeDisabled();
    expect(screen.getByTestId('message-elicitation-cancel')).toBeDisabled();
    expect(screen.getByTestId('message-elicitation-accept')).toBeDisabled();
    expect(inputOf('name')).toBeDisabled();
    expect(screen.getByTestId('message-elicitation-decline').textContent).toContain('Submitting');
    fireEvent.click(screen.getByTestId('message-elicitation-cancel'));
    fireEvent.click(screen.getByTestId('message-elicitation-accept'));
    expect(answerElicitationMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveAnswer();
    });
    expect(await screen.findByTestId('message-elicitation-status')).toHaveTextContent('Declined');
  });

  it('shows a retryable error alert and resends the same action/content on retry', async () => {
    answerElicitationMock.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(undefined);
    render(<MessageElicitation message={makeMessage()} />);
    fireEvent.change(inputOf('name'), { target: { value: 'Notepad' } });
    fireEvent.change(inputOf('count'), { target: { value: '4' } });

    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    const error = await screen.findByTestId('message-elicitation-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent('Submission failed. Please try again.');
    await waitFor(() => expect(error).toHaveFocus());
    expect(screen.getByTestId('message-elicitation-accept')).not.toBeDisabled();

    // Editing after a failure must not change what retry resends.
    fireEvent.change(inputOf('name'), { target: { value: 'Changed' } });
    fireEvent.click(screen.getByTestId('message-elicitation-retry'));

    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(2));
    expect(answerElicitationMock.mock.calls[1][0]).toEqual(answerElicitationMock.mock.calls[0][0]);
    expect((answerElicitationMock.mock.calls[1][0] as { content: { name: string } }).content.name).toBe('Notepad');
    expect(await screen.findByTestId('message-elicitation-status')).toHaveTextContent('Accepted');
  });

  it.each([404, 409, 410])('treats HTTP %i as expired: terminal alert, no retry, actions hidden', async (status) => {
    answerElicitationMock.mockRejectedValueOnce(
      Object.assign(new Error('gone'), { name: 'BackendHttpError', status, backendMessage: 'gone' })
    );
    render(<MessageElicitation message={makeMessage()} />);
    fireEvent.click(screen.getByTestId('message-elicitation-decline'));
    const state = await screen.findByTestId('message-elicitation-status');
    expect(state).toHaveAttribute('data-state', 'expired');
    expect(state).toHaveAttribute('role', 'alert');
    expect(state).toHaveTextContent('This request has expired or was already handled');
    expect(screen.queryByTestId('message-elicitation-retry')).not.toBeInTheDocument();
    expect(screen.queryByTestId('message-elicitation-decline')).not.toBeInTheDocument();
  });

  it('treats a non-expired HTTP error as retryable', async () => {
    answerElicitationMock.mockRejectedValueOnce(
      Object.assign(new Error('boom'), { name: 'BackendHttpError', status: 500, backendMessage: 'boom' })
    );
    render(<MessageElicitation message={makeMessage()} />);
    fireEvent.click(screen.getByTestId('message-elicitation-cancel'));
    expect(await screen.findByTestId('message-elicitation-error')).toBeInTheDocument();
    expect(screen.getByTestId('message-elicitation-retry')).toBeInTheDocument();
  });

  it('renders already-expired and missing-request_id payloads as terminal without actions', () => {
    render(<MessageElicitation message={makeMessage({ expired: true })} />);
    const status = screen.getByTestId('message-elicitation-status');
    expect(status).toHaveAttribute('data-state', 'expired');
    expect(status).toHaveAttribute('role', 'status');
    expect(screen.queryByTestId('message-elicitation-accept')).not.toBeInTheDocument();

    cleanup();
    render(<MessageElicitation message={makeMessage({ request_id: '' }, 'elicit-msg-2')} />);
    expect(screen.getByTestId('message-elicitation-status')).toHaveAttribute('data-state', 'expired');
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('resets draft/terminal state when request_id changes', async () => {
    const { rerender } = render(<MessageElicitation message={makeMessage()} />);
    fireEvent.click(screen.getByTestId('message-elicitation-decline'));
    expect(await screen.findByTestId('message-elicitation-status')).toHaveTextContent('Declined');

    await act(async () => {
      rerender(<MessageElicitation message={makeMessage({ request_id: 'elicit-2' }, 'elicit-msg-2')} />);
    });

    await waitFor(() => expect(screen.getByTestId('message-elicitation-accept')).toBeInTheDocument());
    expect(inputOf('name').value).toBe('');
    expect(screen.queryByTestId('message-elicitation-status')).not.toBeInTheDocument();
  });
});

describe('MessageElicitation schema fallbacks and text safety', () => {
  it('renders an empty-schema confirmation and sends {}', async () => {
    render(<MessageElicitation message={makeMessage({ requested_schema: {} })} />);
    expect(screen.getByTestId('message-elicitation-no-fields')).toHaveTextContent('This request needs no input.');
    fireEvent.click(screen.getByTestId('message-elicitation-accept'));
    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    expect(answerElicitationMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'accept', content: {} }));
  });

  it('degrades unsupported schemas to a read-only JSON preview that still accepts {}', async () => {
    const schema = {
      type: 'object',
      properties: { apps: { type: 'array', items: { type: 'string' } }, nested: { type: 'object', properties: {} } },
    };
    render(<MessageElicitation message={makeMessage({ requested_schema: schema })} />);

    expect(screen.getByTestId('message-elicitation-degraded-note')).toHaveTextContent(
      "This request's form structure cannot be fully displayed"
    );
    const json = screen.getByTestId('message-elicitation-schema-json');
    expect(json).toHaveAttribute('dir', 'ltr');
    expect(json.textContent).toContain('"apps"');
    expect(json.textContent).toContain('"array"');
    expect(screen.queryByTestId('message-elicitation-field-apps')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('message-elicitation-copy-schema'));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(json.textContent);

    fireEvent.click(screen.getByTestId('message-elicitation-accept'));
    await waitFor(() => expect(answerElicitationMock).toHaveBeenCalledTimes(1));
    expect(answerElicitationMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'accept', content: {} }));
  });

  it('handles missing server/message with generic title and no message block', () => {
    render(<MessageElicitation message={makeMessage({ server: '', message: '', requested_schema: {} })} />);
    expect(screen.getByTestId('message-elicitation-title').textContent).toBe('MCP server request');
    expect(screen.queryByTestId('message-elicitation-message')).not.toBeInTheDocument();
  });

  it('collapses long messages and long schema JSON behind toggles', () => {
    const longMessage = Array.from({ length: 20 }, (_, index) => `line ${index + 1}`).join('\n');
    render(<MessageElicitation message={makeMessage({ message: longMessage, requested_schema: undefined })} />);
    const message = screen.getByTestId('message-elicitation-message');
    const toggle = screen.getByTestId('message-elicitation-message-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', message.id);
    expect(toggle.textContent).toBe('Expand More');
    fireEvent.click(toggle);
    expect(screen.getByTestId('message-elicitation-message-toggle')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('message-elicitation-message-toggle').textContent).toBe('Collapse');

    cleanup();
    const bigSchema = {
      type: 'string',
      description: 'x'.repeat(400),
    };
    render(<MessageElicitation message={makeMessage({ requested_schema: bigSchema })} />);
    const jsonToggle = screen.getByTestId('message-elicitation-schema-toggle');
    expect(jsonToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(jsonToggle);
    expect(screen.getByTestId('message-elicitation-schema-toggle')).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders server message/description as plain text (no HTML/Markdown parsing)', () => {
    const { container } = render(
      <MessageElicitation
        message={makeMessage({
          message: '<script>window.__xss=1</script> **bold** [link](https://example.com)',
          requested_schema: {
            type: 'object',
            properties: { x: { type: 'string', title: '<b>Title</b>', description: '**desc**' } },
          },
        })}
      />
    );
    const message = screen.getByTestId('message-elicitation-message');
    expect(message.textContent).toBe('<script>window.__xss=1</script> **bold** [link](https://example.com)');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('strong')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(screen.getByTestId('message-elicitation-field-x').textContent).toContain('<b>Title</b>');
  });
});

describe('MessageElicitation i18n coverage', () => {
  it('defines the elicitation key set in all 13 locales with no missing or extra keys', () => {
    const reference = Object.keys(i18nState.messages['en-US'])
      .filter((key) => key.startsWith('elicitation.'))
      .toSorted();
    expect(reference.length).toBeGreaterThanOrEqual(30);
    for (const locale of LOCALES) {
      const keys = Object.keys(i18nState.messages[locale])
        .filter((key) => key.startsWith('elicitation.'))
        .toSorted();
      expect(keys).toEqual(reference);
    }
    expect(i18nState.messages['zh-CN']['elicitation.accept']).toBe('接受');
    expect(i18nState.messages['zh-CN']['elicitation.title']).toContain('{{server}}');
    expect(i18nState.messages['ja-JP']['elicitation.expired']).toBeTruthy();
  });

  it('renders localized strings for the active locale', () => {
    i18nState.locale = 'zh-CN';
    render(<MessageElicitation message={makeMessage({ requested_schema: {} })} />);
    expect(screen.getByTestId('message-elicitation-title').textContent).toBe('来自 aionui-cua 的请求');
    expect(screen.getByTestId('message-elicitation-accept').textContent).toBe('接受');
    expect(screen.getByTestId('message-elicitation-decline').textContent).toBe('拒绝');
    expect(screen.getByTestId('message-elicitation-cancel').textContent).toBe('取消请求');
  });
});
