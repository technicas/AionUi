/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { storedRef, setMock, setLocalMock } = vi.hoisted(() => ({
  storedRef: { current: undefined as unknown },
  setMock: vi.fn(async (_value: unknown) => undefined),
  setLocalMock: vi.fn(),
}));

vi.mock('@/renderer/hooks/config/useConfig', async () => {
  const ReactModule = await import('react');
  return {
    useConfig: () => {
      const [value, setValue] = ReactModule.useState(storedRef.current);
      const set = ReactModule.useCallback(async (next: unknown) => {
        setValue(next);
        await setMock(next);
      }, []);
      return [value, set];
    },
  };
});

vi.mock('@/common/config/configService', () => ({
  configService: { setLocal: (...args: unknown[]) => setLocalMock(...args) },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

import {
  resolveSessionDisplayMode,
  SESSION_DISPLAY_MODE_CONFIG_KEY,
  useSessionDisplayMode,
} from '@/renderer/hooks/chat/useSessionDisplayMode';
import SessionDisplayModeSelect from '@/renderer/components/settings/SettingsModal/contents/SystemModalContent/SessionDisplayModeSelect';

beforeEach(() => {
  storedRef.current = undefined;
  setMock.mockClear();
  setLocalMock.mockClear();
  delete (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__;
});

const openSelect = async () => {
  const combobox = screen.getByRole('combobox');
  fireEvent.click(combobox);
  return waitFor(() => {
    const options = document.querySelectorAll('.arco-select-option');
    if (options.length === 0) throw new Error('options not found');
    return Array.from(options);
  });
};

describe('P5-846 session display mode select', () => {
  it('renders classic/activity options and calls onChange in both directions', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<SessionDisplayModeSelect value='classic' onChange={onChange} />);
    expect(screen.getByRole('combobox')).toBeInTheDocument();

    let options = await openSelect();
    expect(options.map((node) => node.textContent)).toEqual(['Classic (default)', 'Activity summary']);
    fireEvent.click(options[1]);
    expect(onChange).toHaveBeenLastCalledWith('activity');

    rerender(<SessionDisplayModeSelect value='activity' onChange={onChange} />);
    options = await openSelect();
    fireEvent.click(options[0]);
    expect(onChange).toHaveBeenLastCalledWith('classic');
  });

  it('selects via keyboard (focus combobox + Enter to open + ArrowDown + Enter)', async () => {
    const onChange = vi.fn();
    render(<SessionDisplayModeSelect value='classic' onChange={onChange} />);
    const combobox = screen.getByRole('combobox');
    combobox.focus();
    expect(combobox).toHaveFocus();
    fireEvent.keyDown(combobox, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 });
    await waitFor(() => expect(document.querySelectorAll('.arco-select-option').length).toBeGreaterThan(0));
    fireEvent.keyDown(combobox, { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40 });
    fireEvent.keyDown(combobox, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 });
    expect(onChange).toHaveBeenCalledWith('activity');
  });

  it('disables the activity option with an explanation under the kill switch while classic stays selectable', async () => {
    const onChange = vi.fn();
    const { unmount } = render(<SessionDisplayModeSelect value='classic' onChange={onChange} activityDisabled />);
    expect(screen.getByTestId('session-display-mode-unavailable').textContent).toBe(
      'Activity summary is currently disabled by a global switch.'
    );
    const options = await openSelect();
    expect(options[0].className).not.toContain('arco-select-option-disabled');
    expect(options[1].className).toContain('arco-select-option-disabled');
    fireEvent.click(options[1]);
    expect(onChange).not.toHaveBeenCalled();
    unmount();

    render(<SessionDisplayModeSelect value='activity' onChange={onChange} activityDisabled />);
    const optionsAgain = await openSelect();
    fireEvent.click(optionsAgain[0]);
    expect(onChange).toHaveBeenCalledWith('classic');
  });

  it('resolves an externally stored activity value to classic when the kill switch is on', () => {
    storedRef.current = 'activity';
    (globalThis as { __AIONUI_TURN_ACTIVITY_DISABLED__?: boolean }).__AIONUI_TURN_ACTIVITY_DISABLED__ = true;
    const Harness = () => {
      const [mode, setMode] = useSessionDisplayMode();
      return <SessionDisplayModeSelect value={resolveSessionDisplayMode(mode)} onChange={setMode} activityDisabled />;
    };
    render(<Harness />);
    expect(screen.getByText('Classic (default)')).toBeInTheDocument();
    expect(screen.queryByText('Activity summary')).not.toBeInTheDocument();
  });

  it('persists via useSessionDisplayMode under chat.sessionDisplayMode and takes effect immediately', async () => {
    storedRef.current = 'classic';
    const Harness = () => {
      const [mode, setMode] = useSessionDisplayMode();
      return <SessionDisplayModeSelect value={resolveSessionDisplayMode(mode)} onChange={setMode} />;
    };
    render(<Harness />);
    expect(screen.getByText('Classic (default)')).toBeInTheDocument();

    const options = await openSelect();
    fireEvent.click(options[1]);
    await waitFor(() => expect(setMock).toHaveBeenCalledWith('activity'));
    expect(SESSION_DISPLAY_MODE_CONFIG_KEY).toBe('chat.sessionDisplayMode');
    await waitFor(() => expect(screen.getByText('Activity summary')).toBeInTheDocument());
    expect(screen.queryByText('Classic (default)')).not.toBeInTheDocument();
  });
});
