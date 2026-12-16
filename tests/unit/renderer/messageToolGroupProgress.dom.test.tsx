/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import enUS from '@/renderer/services/i18n/locales/en-US/conversation.json';
import zhCN from '@/renderer/services/i18n/locales/zh-CN/conversation.json';
import MessageToolGroup from '@/renderer/pages/conversation/Messages/components/MessageToolGroup';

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
      const messages = (i18nState.locale === 'zh-CN' ? zhCN : enUS) as Record<string, unknown>;
      const relative = key.replace(/^conversation\./, '');
      const template = readKey(messages, relative) ?? readKey(enUS as Record<string, unknown>, relative) ?? key;
      return String(template).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: { conversation: { confirmMessage: { invoke: vi.fn() } } },
}));

vi.mock('@/renderer/styles/colors', () => ({ iconColors: { primary: '#000' } }));

vi.mock('@arco-design/web-react', () => ({
  Alert: ({ content }: { content?: React.ReactNode }) => <div>{content}</div>,
  Tag: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  Button: ({ children }: { children?: React.ReactNode }) => <button>{children}</button>,
  Image: Object.assign(({ alt }: { alt?: string }) => <img alt={alt} />, {
    PreviewGroup: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  }),
  Message: { useMessage: () => [{ success: vi.fn(), error: vi.fn() }, null] },
  Radio: Object.assign(({ children }: { children?: React.ReactNode }) => <label>{children}</label>, {
    Group: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }),
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@icon-park/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@icon-park/react')>();
  return { ...actual, Copy: () => null, Download: () => null, LoadingOne: () => null };
});

vi.mock('@/renderer/components/base/ButlerDiagnoseButton', () => ({ default: () => null }));
vi.mock('@/renderer/components/base/FeedbackButton', () => ({ default: () => null }));
vi.mock('@/renderer/components/base/FileChangesPanel', () => ({ default: () => null }));
vi.mock('@renderer/components/chat/CollapsibleContent', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@renderer/components/media/LocalImageView', () => ({ default: () => null }));
vi.mock('@renderer/components/Markdown', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/MessageFileChanges', () => ({ default: () => null }));
vi.mock('@/renderer/pages/conversation/Messages/MessageList', () => ({
  ImagePreviewContext: React.createContext({ inPreviewGroup: false }),
}));

describe('MessageToolGroup structured progress (REQ-035 Part 2 stage B)', () => {
  it('renders entry progress description and keeps legacy entries unchanged in a mixed list', () => {
    i18nState.locale = 'zh-CN';
    render(
      <MessageToolGroup
        message={
          {
            id: 'group-1',
            conversation_id: 'conv-1',
            type: 'tool_group',
            content: [
              {
                call_id: 'old',
                name: 'old-agent',
                description: 'old legacy description',
                render_output_as_markdown: false,
                status: 'Success',
              },
              {
                call_id: 'new',
                name: 'new-agent',
                description: 'new legacy description',
                progress: {
                  phase_index: 1,
                  phase_title: 'Run',
                  model: 'opus-4-8',
                  done: true,
                  tokens: 2000,
                  tool_calls: 3,
                },
                render_output_as_markdown: false,
                status: 'Success',
              },
            ],
          } as never
        }
      />
    );
    expect(screen.getByText('old legacy description')).toBeInTheDocument();
    expect(screen.getByText('[P1 Run] · opus-4-8 · 2.0k tok · 3 个工具')).toBeInTheDocument();
    expect(screen.queryByText('new legacy description')).not.toBeInTheDocument();
  });
});
