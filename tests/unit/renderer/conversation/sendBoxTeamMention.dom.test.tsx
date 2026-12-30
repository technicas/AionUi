/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * REQ-027 A: `@@` in a team conversation mentions members of the team's
 * roster (local, no `sessionMention.list` call) and reports the picked slots
 * through the existing `selectedSessions` / `onSelectedSessionsChange`
 * plumbing; standalone conversations keep the remote conversation picker.
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { SessionRef } from '@/common/adapter/ipcBridge';
import type { TeamMentionMember } from '@/common/types/team/teamTypes';

const CONVERSATION_ID = 'conv-current';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listAvailableSkills: { invoke: vi.fn().mockResolvedValue([]) },
      listWorkspaceFiles: { invoke: vi.fn().mockResolvedValue([]) },
    },
  },
}));

vi.mock('@/renderer/hooks/chat/useInputFocusRing', () => ({
  useInputFocusRing: () => ({
    activeBorderColor: 'var(--color-primary-6)',
    inactiveBorderColor: 'var(--color-border-2)',
    activeShadow: 'none',
  }),
}));

vi.mock('@/renderer/hooks/context/ConversationContext', () => ({
  useConversationContextSafe: () => ({
    conversation_id: CONVERSATION_ID,
    type: 'acp',
    workspace: '/tmp/workspace',
  }),
}));

vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => ({ isMobile: false }),
}));

vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({
    setSendBoxHandler: vi.fn(),
    domSnippets: [],
    removeDomSnippet: vi.fn(),
    clearDomSnippets: vi.fn(),
  }),
}));

vi.mock('@/renderer/pages/conversation/Messages/hooks', () => ({
  useMessageList: () => [],
}));

vi.mock('@/renderer/hooks/file/useConversationExport', () => ({
  useConversationExport: () => ({
    isOpen: false,
    showMenu: false,
    step: 'menu',
    filename: '',
    pathPreview: '',
    menuItems: [],
    activeIndex: 0,
    loading: false,
    openExportFlow: vi.fn(),
    closeExportFlow: vi.fn(),
    handleKeyDown: vi.fn(),
    onSelectMenuItem: vi.fn(),
    setActiveIndex: vi.fn(),
    setFilename: vi.fn(),
    submitFilename: vi.fn(),
  }),
}));

vi.mock('@/renderer/components/chat/BtwOverlay/useBtwCommand', () => ({
  useBtwCommand: () => ({
    answer: '',
    question: '',
    isLoading: false,
    isOpen: false,
    ask: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

vi.mock('@/renderer/hooks/file/useDragUpload', () => ({
  useDragUpload: () => ({ isFileDragging: false, dragHandlers: {} }),
}));

vi.mock('@/renderer/hooks/file/usePasteService', () => ({
  usePasteService: () => ({ onPaste: vi.fn(), onFocus: vi.fn() }),
}));

vi.mock('@/renderer/hooks/file/useUploadState', () => ({
  useUploadState: () => ({ isUploading: false }),
}));

vi.mock('@/renderer/hooks/file/useAbortUploadsOnConversationChange', () => ({
  useAbortUploadsOnConversationChange: vi.fn(),
}));

vi.mock('@/renderer/hooks/system/useLiveTranscriptInsertion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/renderer/hooks/system/useLiveTranscriptInsertion')>();
  return {
    ...actual,
    useLiveTranscriptInsertion: () => ({ handleLiveTranscript: vi.fn() }),
  };
});

vi.mock('@/renderer/components/chat/BtwOverlay', () => ({ default: () => null }));
vi.mock('@/renderer/components/chat/SpeechInputButton', () => ({ default: () => null }));
vi.mock('@/renderer/components/media/UploadProgressBar', () => ({ default: () => null }));

import SendBox from '@/renderer/components/chat/SendBox';
import { sessionMention } from '@/common/adapter/ipcBridge';

const ROSTER: TeamMentionMember[] = [
  { slot_id: 'slot-lead', conversation_id: 'conv-lead', name: 'Lead', role: 'leader', backend: 'claude' },
  { slot_id: 'slot-a', conversation_id: 'conv-a', name: 'Aion Backend', role: 'teammate', backend: 'aionrs' },
  { slot_id: 'slot-b', conversation_id: 'conv-b', name: 'Engineer', role: 'teammate', backend: 'codex' },
  // The viewer's own member entry: it must never be offered to itself.
  { slot_id: 'slot-self', conversation_id: CONVERSATION_ID, name: 'Myself', role: 'teammate', backend: 'claude' },
];

type HarnessProps = {
  isTeamConversation?: boolean;
  teamMentionMembers?: TeamMentionMember[];
  crossSessionEnabled?: boolean;
  onSelectedChange?: (sessions: SessionRef[]) => void;
};

const Harness: React.FC<HarnessProps> = ({
  isTeamConversation = true,
  teamMentionMembers,
  crossSessionEnabled = true,
  onSelectedChange,
}) => {
  const [value, setValue] = useState('');
  const [selected, setSelected] = useState<SessionRef[]>([]);
  return (
    <SendBox
      value={value}
      onChange={setValue}
      onSend={vi.fn().mockResolvedValue(undefined)}
      selectedSessions={selected}
      onSelectedSessionsChange={(next) => {
        setSelected(next);
        onSelectedChange?.(next);
      }}
      crossSessionEnabled={crossSessionEnabled}
      isTeamConversation={isTeamConversation}
      teamMentionMembers={teamMentionMembers}
    />
  );
};

const getTextarea = (): HTMLTextAreaElement => {
  const textarea = document.querySelector('textarea');
  if (!(textarea instanceof HTMLTextAreaElement)) throw new Error('textarea not found');
  return textarea;
};

const typeIntoBox = async (value: string): Promise<void> => {
  const textarea = getTextarea();
  await act(async () => {
    fireEvent.change(textarea, { target: { value } });
    // Flush the rAF caret sync so the active `@@` query is evaluated at the end.
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
};

describe('SendBox team member mentions (REQ-027 A)', () => {
  it('opens the member picker for @@, lists the roster without the current member, and reports the picked slot', async () => {
    const onSelectedChange = vi.fn();
    render(<Harness teamMentionMembers={ROSTER} onSelectedChange={onSelectedChange} />);
    expect(getTextarea().placeholder).toContain('@@ for team members');

    await typeIntoBox('@@');
    expect(screen.getByRole('listbox', { name: 'Team member mentions' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByText('Lead')).toBeInTheDocument();
    expect(screen.getByText('Team Leader · claude')).toBeInTheDocument();
    expect(screen.getByText('Aion Backend')).toBeInTheDocument();
    expect(screen.getByText('Teammate · aionrs')).toBeInTheDocument();
    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.getByText('Teammate · codex')).toBeInTheDocument();
    // Members of the current conversation are excluded from the picker.
    expect(screen.queryByText('Myself')).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByText('Aion Backend'));
    await waitFor(() => expect(getTextarea().value).toBe('@@Aion\\ Backend '));
    expect(onSelectedChange).toHaveBeenLastCalledWith([{ id: 'slot-a' }]);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('filters members by a case-insensitive name substring and shows the empty state when nothing matches', async () => {
    render(<Harness teamMentionMembers={ROSTER} />);
    await typeIntoBox('@@ba');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('Aion Backend')).toBeInTheDocument();
    expect(screen.queryByText('Lead')).not.toBeInTheDocument();

    await typeIntoBox('@@zzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('No team members found')).toBeInTheDocument();
  });

  it('closes the picker on Escape and reopens it for a changed query', async () => {
    render(<Harness teamMentionMembers={ROSTER} />);
    await typeIntoBox('@@');
    expect(screen.getByRole('listbox', { name: 'Team member mentions' })).toBeInTheDocument();
    await act(async () => {
      fireEvent.keyDown(getTextarea(), { key: 'Escape' });
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    await typeIntoBox('@@l');
    expect(screen.getByRole('listbox', { name: 'Team member mentions' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('Lead')).toBeInTheDocument();
  });

  it('supports ArrowDown/Enter selection and multi-select without duplicate refs', async () => {
    const onSelectedChange = vi.fn();
    render(<Harness teamMentionMembers={ROSTER} onSelectedChange={onSelectedChange} />);

    await typeIntoBox('@@');
    expect(screen.getByRole('listbox', { name: 'Team member mentions' })).toBeInTheDocument();
    // Lead is active first; ArrowDown moves to Aion Backend, Enter picks it.
    await act(async () => {
      fireEvent.keyDown(getTextarea(), { key: 'ArrowDown' });
    });
    await act(async () => {
      fireEvent.keyDown(getTextarea(), { key: 'Enter' });
    });
    await waitFor(() => expect(getTextarea().value).toBe('@@Aion\\ Backend '));
    expect(onSelectedChange).toHaveBeenLastCalledWith([{ id: 'slot-a' }]);

    // Picking the same member again adds a second token but no duplicate slot.
    await typeIntoBox('@@Aion\\ Backend @@');
    fireEvent.mouseDown(screen.getByText('Aion Backend'));
    await waitFor(() => expect(getTextarea().value).toBe('@@Aion\\ Backend @@Aion\\ Backend '));
    expect(onSelectedChange).toHaveBeenLastCalledWith([{ id: 'slot-a' }]);

    // Picking a second member appends its slot in selection order.
    await typeIntoBox('@@Aion\\ Backend @@Aion\\ Backend @@');
    fireEvent.mouseDown(screen.getByText('Lead'));
    await waitFor(() => expect(getTextarea().value).toBe('@@Aion\\ Backend @@Aion\\ Backend @@Lead '));
    expect(onSelectedChange).toHaveBeenLastCalledWith([{ id: 'slot-a' }, { id: 'slot-lead' }]);
  });

  it('retracts a member reference when its @@ token is deleted from the text', async () => {
    const onSelectedChange = vi.fn();
    render(<Harness teamMentionMembers={ROSTER} onSelectedChange={onSelectedChange} />);
    await typeIntoBox('@@Lead');
    fireEvent.mouseDown(screen.getByText('Lead'));
    await waitFor(() => expect(getTextarea().value).toBe('@@Lead '));
    expect(onSelectedChange).toHaveBeenLastCalledWith([{ id: 'slot-lead' }]);

    await typeIntoBox('please check');
    await waitFor(() => expect(onSelectedChange).toHaveBeenLastCalledWith([]));
  });

  it('does not open the member picker when the roster is empty or the cross-session switch is off', async () => {
    const empty = render(<Harness teamMentionMembers={[]} />);
    await typeIntoBox('@@');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(getTextarea().placeholder).toContain('@ to reference files');
    empty.unmount();

    render(<Harness teamMentionMembers={ROSTER} crossSessionEnabled={false} />);
    await typeIntoBox('@@');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps the remote conversation picker for standalone conversations and never lists team members there', async () => {
    const listInvoke = vi.spyOn(sessionMention.list, 'invoke').mockResolvedValue({
      items: [{ id: 'conv-other', name: 'Other conversation', project: 'proj', modified_at: 1700000000000 }],
    });
    render(<Harness isTeamConversation={false} teamMentionMembers={ROSTER} />);
    await typeIntoBox('@@');
    await waitFor(() => expect(screen.getByText('Other conversation')).toBeInTheDocument(), { timeout: 3000 });
    expect(listInvoke).toHaveBeenCalledWith(expect.objectContaining({ current_conversation_id: CONVERSATION_ID }));
    expect(screen.queryByText('Lead')).not.toBeInTheDocument();
    expect(screen.queryByText('Aion Backend')).not.toBeInTheDocument();
    listInvoke.mockRestore();
  });

  it('keeps the single-@ file lane in a team conversation and lets @@ win over it', async () => {
    render(<Harness teamMentionMembers={ROSTER} />);
    await typeIntoBox('@');
    expect(screen.getByRole('listbox', { name: 'File mentions' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox', { name: 'Team member mentions' })).not.toBeInTheDocument();

    await typeIntoBox('@@');
    expect(screen.getByRole('listbox', { name: 'Team member mentions' })).toBeInTheDocument();
    expect(screen.queryByRole('listbox', { name: 'File mentions' })).not.toBeInTheDocument();
  });
});
