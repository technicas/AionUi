/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  layoutState,
  uploadingRef,
  messageWarningMock,
  messageInfoMock,
  messageSuccessMock,
  messageErrorMock,
  runtimeHandlers,
  pasteOptionsRef,
  dragOptionsRef,
  messageListRef,
} = vi.hoisted(() => ({
  layoutState: { isMobile: false },
  uploadingRef: { current: false },
  messageWarningMock: vi.fn(),
  messageInfoMock: vi.fn(),
  messageSuccessMock: vi.fn(),
  messageErrorMock: vi.fn(),
  runtimeHandlers: {
    restoring: [] as Array<(p: { conversation_id: string; phase: string }) => void>,
    ready: [] as Array<(p: { conversation_id: string; phase: string }) => void>,
  },
  pasteOptionsRef: { current: null as { onFilesAdded?: (files: Array<{ path: string }>) => void } | null },
  dragOptionsRef: { current: null as { onFilesAdded?: (files: Array<{ path: string }>) => void } | null },
  messageListRef: { current: [] as unknown[] },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      runtimeRestoring: {
        on: (h: (p: { conversation_id: string; phase: string }) => void) => {
          runtimeHandlers.restoring.push(h);
          return () => {};
        },
      },
      runtimeReady: {
        on: (h: (p: { conversation_id: string; phase: string }) => void) => {
          runtimeHandlers.ready.push(h);
          return () => {};
        },
      },
    },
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
    conversation_id: 'sendbox-active-focus-conversation',
    type: 'acp',
  }),
}));

vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => ({ isMobile: layoutState.isMobile }),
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
  useMessageList: () => messageListRef.current,
}));

vi.mock('@/renderer/hooks/file/useConversationExport', () => ({
  useConversationExport: () => ({
    isOpen: false,
    showMenu: false,
    // 'idle' keeps the slash-command menu visible; the export flow is not under test here.
    step: 'idle',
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
  useDragUpload: (options: { onFilesAdded?: (files: Array<{ path: string }>) => void }) => {
    dragOptionsRef.current = options;
    return { isFileDragging: false, dragHandlers: {} };
  },
}));

vi.mock('@/renderer/hooks/file/usePasteService', () => ({
  usePasteService: (options: { onFilesAdded?: (files: Array<{ path: string }>) => void }) => {
    pasteOptionsRef.current = options;
    return { onPaste: vi.fn(), onFocus: vi.fn() };
  },
}));

vi.mock('@/renderer/hooks/file/useUploadState', () => ({
  useUploadState: () => ({ isUploading: uploadingRef.current }),
}));

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return Object.assign({}, actual, {
    Message: Object.assign({}, actual.Message, {
      // Static toast methods used by /refresh result handling.
      info: messageInfoMock,
      success: messageSuccessMock,
      error: messageErrorMock,
      warning: messageWarningMock,
      useMessage: () => [
        { warning: messageWarningMock, error: vi.fn(), success: vi.fn(), info: messageInfoMock },
        null,
      ],
    }),
  });
});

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

vi.mock('@/renderer/utils/emitter', () => ({
  emitter: { emit: vi.fn() },
  useAddEventListener: vi.fn(),
}));

vi.mock('@/renderer/components/chat/BtwOverlay', () => ({ default: () => null }));
vi.mock('@/renderer/components/chat/SpeechInputButton', () => ({ default: () => null }));
vi.mock('@/renderer/components/media/UploadProgressBar', () => ({ default: () => null }));

import SendBox from '@/renderer/components/chat/SendBox';

beforeEach(() => {
  messageListRef.current = [];
  uploadingRef.current = false;
});

const assistantText = (content: string) =>
  ({
    id: `m-${content.length}`,
    msg_id: `m-${content.length}`,
    type: 'text',
    position: 'left',
    conversation_id: 'conversation',
    created_at: 1,
    content: { content },
  }) as never;

const SendBoxHarness = ({
  active,
  onFocused,
  disabled,
  initialValue = '',
  onSend = vi.fn().mockResolvedValue(undefined),
  onAddToDraft,
  onRefreshContext,
  hasPendingAttachments = false,
}: {
  active?: boolean;
  onFocused?: () => void;
  disabled?: boolean;
  initialValue?: string;
  onSend?: (message: string) => Promise<void | false>;
  onAddToDraft?: () => void;
  onRefreshContext?: () => Promise<'success' | 'single' | 'unavailable' | 'failed' | 'busy'>;
  hasPendingAttachments?: boolean;
}) => {
  const [value, setValue] = useState(initialValue);
  // Mirrors the real parents (Acp/AionrsSendBox): files added by paste or drop
  // land in caller state, which is what the send gate reads.
  const [attachedFiles, setAttachedFiles] = useState<string[]>([]);
  return (
    <SendBox
      value={value}
      onChange={setValue}
      onSend={onSend}
      active={active}
      onFocused={onFocused}
      disabled={disabled}
      onAddToDraft={onAddToDraft}
      onRefreshContext={onRefreshContext}
      hasPendingAttachments={hasPendingAttachments || attachedFiles.length > 0}
      onFilesAdded={(files) => setAttachedFiles((prev) => [...prev, ...files.map((file) => file.path)])}
    />
  );
};

describe('SendBox active-controlled focus', () => {
  it('keeps Enter mapped to Send while Draft box has its own icon action', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    const onAddToDraft = vi.fn();

    render(<SendBoxHarness initialValue='queued draft' onSend={onSend} onAddToDraft={onAddToDraft} />);
    fireEvent.click(screen.getByTestId('sendbox-add-to-draft-btn'));

    expect(onAddToDraft).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();

    const textarea = screen.getByTestId('sendbox-input');
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

    expect(onSend).toHaveBeenCalledWith('queued draft');
  });

  it('restores the input when the parent blocks sending', async () => {
    const onSend = vi.fn().mockResolvedValue(false);

    render(<SendBoxHarness initialValue='blocked message' onSend={onSend} />);

    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

    expect(onSend).toHaveBeenCalledWith('blocked message');
    await waitFor(() => expect(textarea.value).toBe('blocked message'));
  });

  it('uses the platform primary Enter shortcut for Draft box without sending', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    const onAddToDraft = vi.fn();

    render(<SendBoxHarness initialValue='save this for later' onSend={onSend} onAddToDraft={onAddToDraft} />);

    const textarea = screen.getByTestId('sendbox-input');
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter', ctrlKey: true });

    expect(onAddToDraft).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('focuses the textarea on mount when active is true (desktop)', async () => {
    layoutState.isMobile = false;
    render(<SendBoxHarness active={true} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    await waitFor(() => expect(textarea).toHaveFocus());
  });

  it('focuses on mount when active is omitted (default true, preserves single-conversation behavior)', async () => {
    layoutState.isMobile = false;
    render(<SendBoxHarness />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    await waitFor(() => expect(textarea).toHaveFocus());
  });

  it('does NOT focus on mount when active is false', async () => {
    layoutState.isMobile = false;
    render(
      <div>
        <button type='button'>outside</button>
        <SendBoxHarness active={false} />
      </div>
    );
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    screen.getByRole('button', { name: 'outside' }).focus();
    await waitFor(() => expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus());
    expect(textarea).not.toHaveFocus();
  });

  it('does not force focus on mobile even when active', async () => {
    layoutState.isMobile = true;
    render(
      <div>
        <button type='button'>outside</button>
        <SendBoxHarness active={true} />
      </div>
    );
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    screen.getByRole('button', { name: 'outside' }).focus();
    expect(textarea).not.toHaveFocus();
  });

  it('calls onFocused when the textarea gains focus', () => {
    layoutState.isMobile = false;
    const onFocused = vi.fn();
    render(<SendBoxHarness active={false} onFocused={onFocused} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    act(() => {
      textarea.focus();
    });
    expect(onFocused).toHaveBeenCalledTimes(1);
  });
});

describe('SendBox selection→focus downward effect', () => {
  it('focuses when active transitions false→true', async () => {
    layoutState.isMobile = false;
    const { rerender } = render(<SendBoxHarness active={false} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    expect(textarea).not.toHaveFocus();
    rerender(<SendBoxHarness active={true} />);
    await waitFor(() => expect(textarea).toHaveFocus());
  });

  it('focuses once textarea becomes enabled while active (warmup recovery)', async () => {
    layoutState.isMobile = false;
    const { rerender } = render(<SendBoxHarness active={true} disabled={true} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    expect(textarea).not.toHaveFocus();
    rerender(<SendBoxHarness active={true} disabled={false} />);
    await waitFor(() => expect(textarea).toHaveFocus());
  });

  it('does not move the caret if the box is already focused when it becomes active', async () => {
    layoutState.isMobile = false;
    const { rerender } = render(<SendBoxHarness active={false} initialValue='hello world' />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    act(() => {
      textarea.focus();
      textarea.setSelectionRange(2, 2);
    });
    rerender(<SendBoxHarness active={true} initialValue='hello world' />);
    await waitFor(() => expect(textarea).toHaveFocus());
    expect(textarea.selectionStart).toBe(2);
  });

  it('never focuses while active stays false', async () => {
    layoutState.isMobile = false;
    render(
      <div>
        <button type='button'>outside</button>
        <SendBoxHarness active={false} />
      </div>
    );
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    screen.getByRole('button', { name: 'outside' }).focus();
    await waitFor(() => expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus());
    expect(textarea).not.toHaveFocus();
  });

  it('allows sending an image-only draft (no text) once an attachment is pending', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SendBoxHarness initialValue='' hasPendingAttachments onSend={onSend} />);

    const sendButton = screen.getByTestId('sendbox-send-btn');
    expect((sendButton as HTMLButtonElement).disabled).toBe(false);

    const textarea = screen.getByTestId('sendbox-input');
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

    expect(onSend).toHaveBeenCalledWith('');
  });

  it('sends an image pasted with no text', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SendBoxHarness initialValue='' onSend={onSend} />);

    act(() => {
      pasteOptionsRef.current?.onFilesAdded?.([{ path: '/tmp/pasted.png' }]);
    });

    expect((screen.getByTestId('sendbox-send-btn') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.keyDown(screen.getByTestId('sendbox-input'), { key: 'Enter', code: 'Enter' });
    expect(onSend).toHaveBeenCalledWith('');
  });

  it('sends an image dropped with no text', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SendBoxHarness initialValue='' onSend={onSend} />);

    act(() => {
      dragOptionsRef.current?.onFilesAdded?.([{ path: '/tmp/dropped.png' }]);
    });

    expect((screen.getByTestId('sendbox-send-btn') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.keyDown(screen.getByTestId('sendbox-input'), { key: 'Enter', code: 'Enter' });
    expect(onSend).toHaveBeenCalledWith('');
  });

  it('keeps send disabled with neither text nor attachments', () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<SendBoxHarness initialValue='' onSend={onSend} />);

    expect((screen.getByTestId('sendbox-send-btn') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(screen.getByTestId('sendbox-input'), { key: 'Enter', code: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();
  });

  it('still blocks sending while an attachment uploads', () => {
    uploadingRef.current = true;
    messageWarningMock.mockClear();
    const onSend = vi.fn().mockResolvedValue(undefined);

    try {
      render(<SendBoxHarness initialValue='' hasPendingAttachments onSend={onSend} />);
      expect((screen.getByTestId('sendbox-send-btn') as HTMLButtonElement).disabled).toBe(true);

      fireEvent.keyDown(screen.getByTestId('sendbox-input'), { key: 'Enter', code: 'Enter' });

      expect(onSend).not.toHaveBeenCalled();
      expect(messageWarningMock).toHaveBeenCalledWith('conversation.sendbox.attachmentsUploading');
    } finally {
      uploadingRef.current = false;
    }
  });

  it('warns and keeps the draft when Enter is pressed while attachments upload', () => {
    uploadingRef.current = true;
    messageWarningMock.mockClear();
    const onSend = vi.fn().mockResolvedValue(undefined);

    try {
      render(<SendBoxHarness initialValue='photo caption' onSend={onSend} />);
      const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;

      fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

      expect(onSend).not.toHaveBeenCalled();
      expect(messageWarningMock).toHaveBeenCalledWith('conversation.sendbox.attachmentsUploading');
      // Neither the text nor the attachments are cleared by a blocked send.
      expect(textarea.value).toBe('photo caption');
    } finally {
      uploadingRef.current = false;
    }
  });

  it('adopts the suggestion with ArrowRight, fills the draft and never sends', async () => {
    messageListRef.current = [
      assistantText(['是否确认？', '', '[REPLY_SUGGEST]是的[/REPLY_SUGGEST]'].join(String.fromCharCode(10))),
    ];
    const onSend = vi.fn().mockResolvedValue(undefined);

    render(<SendBoxHarness initialValue='' onSend={onSend} />);
    const placeholder = screen.getByTestId('sendbox-reply-suggest');
    expect(placeholder.textContent).toBe('是的');

    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.keyDown(textarea, { key: 'ArrowRight', code: 'ArrowRight' });

    await waitFor(() => expect(textarea.value).toBe('是的'));
    // Adopting only fills the draft; it must never send by itself.
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sendbox-reply-suggest')).toBeNull();
  });

  it('does not intercept ArrowRight when the composer already has text', () => {
    messageListRef.current = [assistantText('[REPLY_SUGGEST]好的[/REPLY_SUGGEST]')];

    render(<SendBoxHarness initialValue='已输入' />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.keyDown(textarea, { key: 'ArrowRight', code: 'ArrowRight' });

    expect(textarea.value).toBe('已输入');
  });

  it('has no context menu: right click does not open a suggestion menu', async () => {
    messageListRef.current = [assistantText('[REPLY_SUGGEST]好的[/REPLY_SUGGEST]')];

    render(<SendBoxHarness initialValue='' />);
    fireEvent.contextMenu(screen.getByTestId('sendbox-reply-suggest'));

    await waitFor(() => expect(document.querySelector('.arco-dropdown-menu')).toBeNull());
  });

  it('focuses the textarea when the suggestion placeholder is clicked', () => {
    messageListRef.current = [assistantText('[REPLY_SUGGEST]好的[/REPLY_SUGGEST]')];

    render(<SendBoxHarness initialValue='' />);

    fireEvent.click(screen.getByTestId('sendbox-reply-suggest'));

    expect(document.activeElement).toBe(screen.getByTestId('sendbox-input'));
  });

  it('hides the suggestion once the user starts typing', () => {
    messageListRef.current = [assistantText('[REPLY_SUGGEST]好的[/REPLY_SUGGEST]')];

    render(<SendBoxHarness initialValue='' />);
    expect(screen.queryByTestId('sendbox-reply-suggest')).not.toBeNull();

    fireEvent.change(screen.getByTestId('sendbox-input'), { target: { value: 'x' } });

    expect(screen.queryByTestId('sendbox-reply-suggest')).toBeNull();
  });

  it('shows the restore hint only for the current conversation and hides it on ready', () => {
    render(<SendBoxHarness initialValue='' />);
    const conversationId = 'sendbox-active-focus-conversation';

    expect(screen.queryByTestId('sendbox-runtime-restoring')).toBeNull();

    act(() => {
      runtimeHandlers.restoring.forEach((h) => h({ conversation_id: conversationId, phase: 'restoring' }));
    });
    expect(screen.getByTestId('sendbox-runtime-restoring')).not.toBeNull();

    act(() => {
      runtimeHandlers.ready.forEach((h) => h({ conversation_id: conversationId, phase: 'ready' }));
    });
    expect(screen.queryByTestId('sendbox-runtime-restoring')).toBeNull();
  });

  it('ignores restore events for another conversation', () => {
    render(<SendBoxHarness initialValue='' />);

    act(() => {
      runtimeHandlers.restoring.forEach((h) => h({ conversation_id: 'other-conversation', phase: 'restoring' }));
    });
    expect(screen.queryByTestId('sendbox-runtime-restoring')).toBeNull();
  });

  it('registers /refresh in the slash menu', () => {
    render(<SendBoxHarness initialValue='' />);

    fireEvent.change(screen.getByTestId('sendbox-input'), { target: { value: '/ref' } });

    expect(document.body.textContent).toContain('/refresh');
  });

  it('runs /refresh as a local command without sending a message', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    const onRefreshContext = vi.fn().mockResolvedValue('success');
    messageSuccessMock.mockClear();

    render(<SendBoxHarness initialValue='' onSend={onSend} onRefreshContext={onRefreshContext} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '/refresh' } });
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

    await waitFor(() => expect(onRefreshContext).toHaveBeenCalledTimes(1));
    expect(messageSuccessMock).toHaveBeenCalledWith('conversation.refreshContext.success');
    expect(onSend).not.toHaveBeenCalled();
    expect(textarea.value).toBe('');
  });

  it('intercepts /refresh on the send button as well', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    const onRefreshContext = vi.fn().mockResolvedValue('success');
    messageSuccessMock.mockClear();

    render(<SendBoxHarness initialValue='' onSend={onSend} onRefreshContext={onRefreshContext} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '/refresh' } });
    fireEvent.click(screen.getByTestId('sendbox-send-btn'));

    await waitFor(() => expect(onRefreshContext).toHaveBeenCalledTimes(1));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('explains a single-model conversation when /refresh cannot switch', async () => {
    const onRefreshContext = vi.fn().mockResolvedValue('single');
    messageWarningMock.mockClear();

    render(<SendBoxHarness initialValue='' onRefreshContext={onRefreshContext} />);
    const textarea = screen.getByTestId('sendbox-input') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '/refresh' } });
    fireEvent.keyDown(textarea, { key: 'Enter', code: 'Enter' });

    await waitFor(() => expect(messageWarningMock).toHaveBeenCalledWith('conversation.refreshContext.singleModel'));
  });

  it('shows no placeholder when the latest reply has no marker', () => {
    messageListRef.current = [assistantText('是否需要继续？')];

    render(<SendBoxHarness initialValue='' />);

    expect(screen.queryByTestId('sendbox-reply-suggest')).toBeNull();
  });

  it('prefers the out-of-turn reply_suggestion event over the in-band marker', () => {
    messageListRef.current = [
      assistantText('[REPLY_SUGGEST]标记里的建议[/REPLY_SUGGEST]'),
      {
        id: 'event-1',
        msg_id: '',
        type: 'reply_suggestion',
        position: 'left',
        conversation_id: 'sendbox-active-focus-conversation',
        created_at: 2,
        content: { suggestion: '事件里的建议' },
      },
    ];

    render(<SendBoxHarness initialValue='' />);

    expect(screen.getByTestId('sendbox-reply-suggest').textContent).toBe('事件里的建议');
  });

  it('ignores a suggestion that belongs to another conversation', () => {
    messageListRef.current = [
      {
        id: 'event-other',
        msg_id: '',
        type: 'reply_suggestion',
        position: 'left',
        conversation_id: 'another-conversation',
        created_at: 2,
        content: { suggestion: '别的会话的建议' },
      },
    ];

    render(<SendBoxHarness initialValue='' />);

    expect(screen.queryByTestId('sendbox-reply-suggest')).toBeNull();
  });

  it('shows nothing when the event carries no usable suggestion', () => {
    messageListRef.current = [
      {
        id: 'event-1',
        msg_id: '',
        type: 'reply_suggestion',
        position: 'left',
        conversation_id: 'sendbox-active-focus-conversation',
        created_at: 2,
        content: { suggestion: '   ' },
      },
    ];

    render(<SendBoxHarness initialValue='' />);

    expect(screen.queryByTestId('sendbox-reply-suggest')).toBeNull();
  });
});
