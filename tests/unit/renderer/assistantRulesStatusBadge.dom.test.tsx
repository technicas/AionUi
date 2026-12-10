/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssistantRulesStatus } from '@/renderer/hooks/assistant/useAssistantRulesStatus';

const hookState = vi.hoisted(() => ({ value: { status: 'idle' } as AssistantRulesStatus }));

vi.mock('@/renderer/hooks/assistant/useAssistantRulesStatus', () => ({
  useAssistantRulesStatus: () => hookState.value,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string; revision?: number }) =>
      (options?.defaultValue ?? _key).replace('{{revision}}', String(options?.revision ?? '')),
  }),
}));

import AssistantRulesStatusBadge from '@/renderer/components/chat/AssistantRulesStatusBadge';

beforeEach(() => {
  hookState.value = { status: 'idle' };
});

afterEach(() => {
  cleanup();
});

describe('AssistantRulesStatusBadge', () => {
  it('renders nothing while idle', () => {
    const { container } = render(<AssistantRulesStatusBadge conversationId='conv-1' />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the pending hint', () => {
    hookState.value = { status: 'pending' };
    render(<AssistantRulesStatusBadge conversationId='conv-1' />);
    expect(screen.getByTestId('assistant-rules-status-badge')).toHaveTextContent('Saved; applies next turn');
  });

  it('renders the applied revision', () => {
    hookState.value = { status: 'applied', revision: 3, applied_at: 1 };
    render(<AssistantRulesStatusBadge conversationId='conv-1' />);
    expect(screen.getByTestId('assistant-rules-status-badge')).toHaveTextContent('Applied (revision 3)');
  });

  it('renders the rebuild-failed hint', () => {
    hookState.value = { status: 'failed', error: 'rebuild failed', revision: 4 };
    render(<AssistantRulesStatusBadge assistantId='a1' />);
    expect(screen.getByTestId('assistant-rules-status-badge')).toHaveTextContent(
      'Rebuild failed; previous rules still in use'
    );
  });
});
