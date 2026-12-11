/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@renderer/components/Markdown', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

vi.mock('@/renderer/hooks/assistant/useAssistantRulesStatus', () => ({
  useAssistantRulesStatus: () => ({ status: 'idle' }),
}));

import RulesSection from '@/renderer/pages/settings/AssistantSettings/editor/RulesSection';

const renderRules = (builtinReadOnly: boolean) => (
  <RulesSection
    isReadOnly={builtinReadOnly}
    promptViewMode='preview'
    setPromptViewMode={vi.fn()}
    rulesExpanded={false}
    setRulesExpanded={vi.fn()}
    rulesContainerHeight='200px'
    editContext=''
    setEditContext={vi.fn()}
    readOnlyLabel='Read only'
    assistantId='builtin-1'
    builtinReadOnly={builtinReadOnly}
  />
);

afterEach(() => {
  cleanup();
});

describe('RulesSection builtin read-only hint', () => {
  it('explains why a builtin assistant cannot edit rules', () => {
    render(renderRules(true));
    expect(screen.getByTestId('assistant-rules-builtin-readonly-hint')).toHaveTextContent(
      "This assistant's rules are managed by the app and cannot be edited. Duplicate this assistant as a custom one to change them."
    );
  });

  it('does not show the hint for an editable assistant', () => {
    render(renderRules(false));
    expect(screen.queryByTestId('assistant-rules-builtin-readonly-hint')).not.toBeInTheDocument();
  });
});
