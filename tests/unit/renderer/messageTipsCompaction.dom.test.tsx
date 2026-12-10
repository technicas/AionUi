/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-045: a `COMPACTION_COMPLETED` tip carries a stable `code`, so the
 * renderer resolves it through `conversation.agentTip.codes.<code>.body`
 * instead of showing the backend's English `content`. These tests pin that
 * path (zh-CN copy, English fallback, unknown-code passthrough).
 */

import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageTips } from '@/common/chat/chatLib';

const localesDir = path.join(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const loadConversation = (locale: string) =>
  JSON.parse(readFileSync(path.join(localesDir, locale, 'conversation.json'), 'utf8'));
const zhConversation = loadConversation('zh-CN');
const enConversation = loadConversation('en-US');

let activeLanguage: 'zh-CN' | 'en-US' = 'zh-CN';

const resolveKey = (locale: Record<string, unknown> | unknown, key: string): unknown => {
  if (!key.startsWith('conversation.')) return undefined;
  return key
    .replace(/^conversation\./, '')
    .split('.')
    .reduce<unknown>((current, part) => {
      if (!current || typeof current !== 'object') return undefined;
      return (current as Record<string, unknown>)[part];
    }, locale);
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => {
      const value = resolveKey(activeLanguage === 'zh-CN' ? zhConversation : enConversation, key);
      return typeof value === 'string' ? value : (options?.defaultValue ?? key);
    },
    i18n: { language: activeLanguage },
  }),
}));

// CollapsibleContent uses ResizeObserver/theme context; MarkdownView pulls the
// whole markdown pipeline — neither is relevant to the info-tip text path.
vi.mock('@renderer/components/chat/CollapsibleContent', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@renderer/components/Markdown', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import MessageTips from '@/renderer/pages/conversation/Messages/components/MessageTips';

const BACKEND_ENGLISH = 'Context compacted. The usage indicator refreshes on the next turn.';

const buildTip = (code: string | undefined, content = BACKEND_ENGLISH): IMessageTips =>
  ({
    id: 'tip-compaction',
    type: 'tips',
    content: {
      type: 'info',
      content,
      ...(code ? { code } : {}),
    },
  }) as IMessageTips;

beforeEach(() => {
  activeLanguage = 'zh-CN';
});

afterEach(() => {
  cleanup();
});

describe('MessageTips COMPACTION_COMPLETED', () => {
  it('renders the zh-CN copy for the code instead of the backend English text', () => {
    render(<MessageTips message={buildTip('COMPACTION_COMPLETED')} />);

    expect(screen.getByText('上下文已压缩，用量指示器将在下一轮刷新')).toBeInTheDocument();
    expect(screen.queryByText(BACKEND_ENGLISH)).not.toBeInTheDocument();
  });

  it('renders the en-US copy when the active locale is English', () => {
    activeLanguage = 'en-US';
    render(<MessageTips message={buildTip('COMPACTION_COMPLETED')} />);

    expect(screen.getByText(BACKEND_ENGLISH)).toBeInTheDocument();
  });

  it('falls back to the backend content for an unknown code', () => {
    const fallback = 'Some backend tip without a localized code.';
    render(<MessageTips message={buildTip('NOT_A_REAL_TIP_CODE', fallback)} />);

    expect(screen.getByText(fallback)).toBeInTheDocument();
  });

  it('defines non-empty COMPACTION_COMPLETED copy in en-US and zh-CN', () => {
    for (const locale of [enConversation, zhConversation]) {
      const body = locale.agentTip.codes.COMPACTION_COMPLETED?.body;
      expect(body).toEqual(expect.any(String));
      expect(body.trim()).not.toBe('');
    }
    expect(zhConversation.agentTip.codes.COMPACTION_COMPLETED.body).toBe('上下文已压缩，用量指示器将在下一轮刷新');
  });
});
