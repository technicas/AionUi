/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ToolOutputText from '@/renderer/pages/conversation/Messages/components/ToolOutputText';

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      pathExists: { invoke: vi.fn().mockResolvedValue(true) },
    },
  },
}));

vi.mock('@arco-design/web-react', () => ({
  Dropdown: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Menu: Object.assign(({ children }: { children?: React.ReactNode }) => <div>{children}</div>, {
    Item: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  }),
  Message: { error: vi.fn(), success: vi.fn() },
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/renderer/utils/revealInFolder', () => ({
  revealPathInFolder: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

describe('ToolOutputText', () => {
  it('renders an absolute path as a clickable chip and passes the line reference', async () => {
    const onOpen = vi.fn();

    render(<ToolOutputText text={'read /workspace/demo/src/app.ts:42 ok'} onOpen={onOpen} />);

    const chip = screen.getByRole('button', { name: '/workspace/demo/src/app.ts:42' });
    fireEvent.click(chip);

    await waitFor(() => {
      expect(onOpen).toHaveBeenCalledWith(
        '/workspace/demo/src/app.ts',
        expect.objectContaining({
          filePath: '/workspace/demo/src/app.ts',
          line: 42,
          rawReference: '/workspace/demo/src/app.ts:42',
        })
      );
    });
  });

  it('keeps non-path text plain and does not chip URLs', () => {
    const onOpen = vi.fn();

    render(<ToolOutputText text={'https://example.com/a.md and ./relative.md'} onOpen={onOpen} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(/https:\/\/example\.com\/a\.md/)).toBeInTheDocument();
  });

  it('renders an over-cap output as plain text', () => {
    const onOpen = vi.fn();
    const text = `/tmp/a.txt ${'x'.repeat(1_000_001)}`;

    const { container } = render(<ToolOutputText text={text} onOpen={onOpen} />);

    expect(container.querySelectorAll('code')).toHaveLength(0);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
