/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageAcpToolCall } from '@/common/chat/chatLib';
import { ipcBridge } from '@/common';
import deDE from '@/renderer/services/i18n/locales/de-DE/conversation.json';
import enUS from '@/renderer/services/i18n/locales/en-US/conversation.json';
import esES from '@/renderer/services/i18n/locales/es-ES/conversation.json';
import faIR from '@/renderer/services/i18n/locales/fa-IR/conversation.json';
import frFR from '@/renderer/services/i18n/locales/fr-FR/conversation.json';
import jaJP from '@/renderer/services/i18n/locales/ja-JP/conversation.json';
import koKR from '@/renderer/services/i18n/locales/ko-KR/conversation.json';
import ptBR from '@/renderer/services/i18n/locales/pt-BR/conversation.json';
import ruRU from '@/renderer/services/i18n/locales/ru-RU/conversation.json';
import trTR from '@/renderer/services/i18n/locales/tr-TR/conversation.json';
import ukUA from '@/renderer/services/i18n/locales/uk-UA/conversation.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/conversation.json';
import zhTW from '@/renderer/services/i18n/locales/zh-TW/conversation.json';
import MessageToolGroupSummary from '@/renderer/pages/conversation/Messages/components/MessageToolGroupSummary';
import MessageToolCall from '@/renderer/pages/conversation/Messages/components/MessageToolCall';

const LOCALES: Record<string, Record<string, unknown>> = {
  'de-DE': deDE,
  'en-US': enUS,
  'es-ES': esES,
  'fa-IR': faIR,
  'fr-FR': frFR,
  'ja-JP': jaJP,
  'ko-KR': koKR,
  'pt-BR': ptBR,
  'ru-RU': ruRU,
  'tr-TR': trTR,
  'uk-UA': ukUA,
  'zh-CN': zhCN,
  'zh-TW': zhTW,
};

const TOOL_STEP_KEYS = [
  'toolSteps.viewSteps',
  'toolSteps.viewStepsCount',
  'toolSteps.loading',
  'toolSteps.loadFailed',
  'toolSteps.input',
  'toolSteps.output',
] as const;

const i18nState = vi.hoisted(() => ({ locale: 'zh-CN' }));

const readKey = (messages: Record<string, unknown>, key: string): string | undefined => {
  let cursor: unknown = messages;
  for (const part of key.split('.')) {
    if (typeof cursor !== 'object' || cursor === null) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return typeof cursor === 'string' ? cursor : undefined;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const messages = LOCALES[i18nState.locale] ?? enUS;
      const relativeKey = key.replace(/^conversation\./, '');
      const template = readKey(messages, relativeKey) ?? readKey(enUS, relativeKey) ?? options?.defaultValue ?? key;
      if (typeof template !== 'string') return key;
      return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      getConversationMessage: {
        invoke: vi.fn(),
      },
    },
  },
}));

vi.mock('@/renderer/components/media/LocalImageView', () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} data-testid='local-image' />,
}));

vi.mock('@/renderer/utils/file/download', () => ({
  downloadFileFromPath: vi.fn(),
}));

vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: {
      useMessage: () => [{ success: vi.fn(), error: vi.fn() }, null],
    },
  };
});

vi.mock('@/renderer/components/media/FilePreview', () => ({
  __esModule: true,
  default: () => null,
}));

const compactToolMessage = (): IMessageAcpToolCall =>
  ({
    id: 'message-1',
    conversation_id: 'conversation-1',
    type: 'acp_tool_call',
    content: {
      _compact: { truncated: true, original_size: 90000, preview_chars: 4096 },
      update: {
        session_update: 'tool_call',
        tool_call_id: 'tool-1',
        status: 'completed',
        title: 'rg',
        kind: 'search',
        raw_input: { pattern: 'needle', path: '.' },
        content: [{ type: 'content', content: { type: 'text', text: 'preview' } }],
      },
    },
  }) as unknown as IMessageAcpToolCall;

describe('tool step UI localization (REQ-035)', () => {
  beforeEach(() => {
    i18nState.locale = 'zh-CN';
    vi.mocked(ipcBridge.database.getConversationMessage.invoke).mockReset();
  });

  it('renders zh-CN summary and expanded detail labels', async () => {
    vi.mocked(ipcBridge.database.getConversationMessage.invoke).mockResolvedValue({
      id: 'message-1',
      conversation_id: 'conversation-1',
      type: 'acp_tool_call',
      content: {
        update: {
          session_update: 'tool_call',
          tool_call_id: 'tool-1',
          status: 'completed',
          title: 'rg',
          kind: 'search',
          raw_input: { pattern: 'needle', path: '.' },
          content: [{ type: 'content', content: { type: 'text', text: 'full output' } }],
        },
      },
    } as never);

    render(<MessageToolGroupSummary messages={[compactToolMessage()]} />);

    fireEvent.click(screen.getByText('查看步骤 · 1'));
    fireEvent.click(screen.getByText('rg'));
    expect(await screen.findByText('输入')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('输出')).toBeInTheDocument());
  });

  it('renders en-US original labels', () => {
    i18nState.locale = 'en-US';
    render(<MessageToolGroupSummary messages={[compactToolMessage()]} />);
    expect(screen.getByText('View Steps · 1')).toBeInTheDocument();
  });

  it('renders zh-CN loading and load-failure labels', async () => {
    let rejectLoad: ((error: Error) => void) | undefined;
    vi.mocked(ipcBridge.database.getConversationMessage.invoke).mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectLoad = reject;
        }) as never
    );

    render(<MessageToolGroupSummary messages={[compactToolMessage()]} />);
    fireEvent.click(screen.getByText('查看步骤 · 1'));
    fireEvent.click(screen.getByText('rg'));
    expect(await screen.findByText('加载中…')).toBeInTheDocument();

    await act(async () => {
      rejectLoad?.(new Error('boom'));
    });
    expect(await screen.findByText('加载完整输出失败')).toBeInTheDocument();
  });

  it('localizes MessageToolCall Input and Output labels', () => {
    render(
      <MessageToolCall
        message={
          {
            id: 'tool-call-1',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'call-1',
              name: 'Read',
              args: {},
              input: { file_path: 'a.txt' },
              output: 'file content',
              status: 'completed',
            },
          } as never
        }
      />
    );

    fireEvent.click(screen.getByText('Read'));
    expect(screen.getByText('输入')).toBeInTheDocument();
    expect(screen.getByText('输出')).toBeInTheDocument();
  });

  it('keeps legacy English step text for old messages without label in zh-CN', () => {
    i18nState.locale = 'zh-CN';
    render(
      <MessageToolCall
        message={
          {
            id: 'old-call',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'old-1',
              name: 'Read service.rs',
              args: {},
              status: 'completed',
            },
          } as never
        }
      />
    );
    expect(screen.getByText('Read service.rs')).toBeInTheDocument();
    expect(screen.queryByText('读取 service.rs')).not.toBeInTheDocument();
  });

  it('renders structured labels in zh-CN and switches live when the locale changes', () => {
    i18nState.locale = 'zh-CN';
    const message = {
      id: 'new-call',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      content: {
        call_id: 'new-1',
        name: 'Run cargo test',
        args: { command: 'cargo test', description: 'cargo test' },
        status: 'completed',
        label: { kind: 'run', detail: 'cargo test', detail_source: 'command' },
      },
    } as never;
    const { rerender } = render(<MessageToolCall message={message} />);
    expect(screen.getByText('执行 cargo test')).toBeInTheDocument();

    i18nState.locale = 'en-US';
    rerender(<MessageToolCall message={message} />);
    expect(screen.getByText('Run cargo test')).toBeInTheDocument();
  });

  it('renders task_update localized status and falls back to raw unknown status', () => {
    i18nState.locale = 'zh-CN';
    const { rerender } = render(
      <MessageToolCall
        message={
          {
            id: 'task-update',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'tu-1',
              name: 'Task 3 → completed',
              args: {},
              status: 'completed',
              label: { kind: 'task_update', task_id: '3', status: 'completed' },
            },
          } as never
        }
      />
    );
    expect(screen.getByText('任务 3 → 已完成')).toBeInTheDocument();

    rerender(
      <MessageToolCall
        message={
          {
            id: 'task-update-2',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'tu-2',
              name: 'Task 3 → blocked',
              args: {},
              status: 'completed',
              label: { kind: 'task_update', task_id: '3', status: 'blocked' },
            },
          } as never
        }
      />
    );
    expect(screen.getByText('任务 3 → blocked')).toBeInTheDocument();
  });

  it('renders structured labels in MessageToolGroupSummary and keeps old messages legacy in a mixed list', () => {
    i18nState.locale = 'zh-CN';
    const oldMessage = {
      id: 'old-msg',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      content: { call_id: 'old-1', name: 'Read old.rs', args: {}, status: 'completed' },
    };
    const newMessage = {
      id: 'new-msg',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      content: {
        call_id: 'new-1',
        name: 'Read new.rs',
        args: {},
        status: 'completed',
        label: { kind: 'read', detail: 'new.rs' },
      },
    };
    const { rerender } = render(<MessageToolGroupSummary messages={[oldMessage, newMessage] as never} />);
    fireEvent.click(screen.getByText('查看步骤 · 2'));
    expect(screen.getByText('Read old.rs')).toBeInTheDocument();
    expect(screen.getByText('读取 new.rs')).toBeInTheDocument();
    expect(screen.queryByText('读取 old.rs')).not.toBeInTheDocument();

    i18nState.locale = 'en-US';
    rerender(<MessageToolGroupSummary messages={[oldMessage, newMessage] as never} />);
    expect(screen.getByText('Read new.rs')).toBeInTheDocument();
    expect(screen.getByText('Read old.rs')).toBeInTheDocument();
  });

  it('renders stop_task from backend task_id instead of losing the id', () => {
    i18nState.locale = 'zh-CN';
    render(
      <MessageToolCall
        message={
          {
            id: 'stop-task',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'st-1',
              name: 'Stop task b4p422pva',
              args: {},
              status: 'completed',
              label: { kind: 'stop_task', task_id: 'b4p422pva' },
            },
          } as never
        }
      />
    );
    expect(screen.getByText('停止任务 b4p422pva')).toBeInTheDocument();
  });

  it('renders description-sourced run labels as bare model text', () => {
    i18nState.locale = 'zh-CN';
    render(
      <MessageToolCall
        message={
          {
            id: 'desc-run',
            conversation_id: 'conversation-1',
            type: 'tool_call',
            content: {
              call_id: 'dr-1',
              name: 'Inspect config',
              args: {},
              status: 'completed',
              label: { kind: 'run', detail: 'Inspect config', detail_source: 'description' },
            },
          } as never
        }
      />
    );
    expect(screen.getByText('Inspect config')).toBeInTheDocument();
    expect(screen.queryByText('执行 Inspect config')).not.toBeInTheDocument();
  });

  it.each(Object.keys(LOCALES))('%s defines all toolSteps keys as non-empty translations', (locale) => {
    const messages = LOCALES[locale];
    for (const key of TOOL_STEP_KEYS) {
      const value = readKey(messages, key);
      expect(value, `${locale}.${key}`).toBeTypeOf('string');
      expect((value as string).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      expect(value, `${locale}.${key}`).not.toContain(key);
    }
  });
});
