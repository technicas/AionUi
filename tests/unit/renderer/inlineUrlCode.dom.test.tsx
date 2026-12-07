/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { openExternalMock } = vi.hoisted(() => ({
  openExternalMock: vi.fn(async () => undefined),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    shell: { openExternal: { invoke: openExternalMock } },
  },
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
}));

import InlineUrlCode from '@/renderer/components/Markdown/InlineUrlCode';

beforeEach(() => {
  openExternalMock.mockClear();
});

describe('InlineUrlCode', () => {
  it('keeps the existing left-click behaviour', () => {
    const onOpen = vi.fn();
    render(
      <InlineUrlCode url='https://example.com/a' onOpen={onOpen}>
        https://example.com/a
      </InlineUrlCode>
    );

    fireEvent.click(screen.getByText('https://example.com/a'));

    expect(onOpen).toHaveBeenCalledWith('https://example.com/a');
  });

  it('offers "open in system browser" on right click', async () => {
    render(
      <InlineUrlCode url='https://example.com/a' onOpen={vi.fn()}>
        https://example.com/a
      </InlineUrlCode>
    );

    fireEvent.contextMenu(screen.getByText('https://example.com/a'));
    fireEvent.click(await screen.findByText('common.openInSystemBrowser'));

    await waitFor(() => expect(openExternalMock).toHaveBeenCalledWith('https://example.com/a'));
  });

  it('does not offer the menu for non-http(s) content', () => {
    render(<InlineUrlCode url='file:///D:/a.md'>file:///D:/a.md</InlineUrlCode>);

    fireEvent.contextMenu(screen.getByText('file:///D:/a.md'));
    expect(screen.queryByText('common.openInSystemBrowser')).toBeNull();
  });
});
