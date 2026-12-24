/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { configMock } = vi.hoisted(() => {
  const values: Record<string, unknown> = {};
  return {
    configMock: {
      values,
      get: vi.fn((key: string) => values[key]),
      set: vi.fn((key: string, value: unknown) => {
        values[key] = value;
        return Promise.resolve();
      }),
      setLocal: vi.fn((key: string, value: unknown) => {
        values[key] = value;
      }),
      subscribe: vi.fn(() => () => {}),
    },
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }),
}));

vi.mock('@/common/config/configService', () => ({
  configService: configMock,
}));

vi.mock('@/renderer/components/settings/ScaleControl', () => ({
  default: () => <div data-testid='mock-scale-control' />,
}));

vi.mock('@renderer/pages/settings/AppearanceSettings/CssThemeSettings', () => ({
  default: () => <div data-testid='mock-css-theme-settings' />,
}));

vi.mock('@/renderer/components/base/AionScrollArea', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@renderer/hooks/context/ThemeContext', () => ({
  useThemeContext: () => ({
    fontSizes: { app: 14, chat: 14, markdown: 14, code: 14 },
    setFontSize: vi.fn(),
    fontFamilies: {},
    setFontFamily: vi.fn(),
    fontWeights: {},
    setFontWeight: vi.fn(),
  }),
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent/FontFamilySelect', () => ({
  default: () => <div data-testid='mock-font-family-select' />,
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent/FontWeightSelect', () => ({
  default: () => <div data-testid='mock-font-weight-select' />,
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent/FontSizeStepper', () => ({
  default: () => <div data-testid='mock-font-size-stepper' />,
}));

vi.mock('@/renderer/components/settings/SettingsModal/settingsViewContext', () => ({
  useSettingsViewMode: () => 'modal',
}));

import AppearanceModalContent from '@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent';

beforeEach(() => {
  cleanup();
  for (const key of Object.keys(configMock.values)) delete configMock.values[key];
  configMock.set.mockClear();
  configMock.setLocal.mockClear();
});

describe('AppearanceModalContent conversation content width row (P5-1467)', () => {
  it('renders the four-tier row in the scale card with medium selected by default', () => {
    render(<AppearanceModalContent />);

    const group = screen.getByTestId('content-width');
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios.filter((radio) => (radio as HTMLInputElement).checked)).toHaveLength(1);
    expect(screen.getByText('settings.contentWidthMedium').closest('label')).toHaveClass('arco-radio-checked');
    expect(screen.getByTestId('content-width-narrow')).toBeInTheDocument();
    expect(screen.getByTestId('content-width-medium')).toBeInTheDocument();
    expect(screen.getByTestId('content-width-wide')).toBeInTheDocument();
    expect(screen.getByTestId('content-width-full')).toBeInTheDocument();
    expect(screen.getByText('settings.contentWidth')).toBeInTheDocument();
    expect(screen.getByText('settings.contentWidthDesc')).toBeInTheDocument();
  });

  it('places the row after the scale row', () => {
    render(<AppearanceModalContent />);
    const scaleLabel = screen.getByText('settings.scale');
    const widthLabel = screen.getByText('settings.contentWidth');
    expect(scaleLabel.compareDocumentPosition(widthLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('persists the selected tier to the new chat.contentWidth key', async () => {
    const user = userEvent.setup();
    render(<AppearanceModalContent />);

    await user.click(screen.getByText('settings.contentWidthWide'));
    await waitFor(() => expect(configMock.set).toHaveBeenCalledWith('chat.contentWidth', 'wide'));
    expect(configMock.set).not.toHaveBeenCalledWith('team.contentWidth', expect.anything());
  });

  it('reads the legacy team.contentWidth value when the new key is unset', () => {
    configMock.values['team.contentWidth'] = 'wide';
    render(<AppearanceModalContent />);
    expect(screen.getByText('settings.contentWidthWide').closest('label')).toHaveClass('arco-radio-checked');
    expect(screen.getByText('settings.contentWidthMedium').closest('label')).not.toHaveClass('arco-radio-checked');
  });

  it('prefers the new key over the legacy key', () => {
    configMock.values['chat.contentWidth'] = 'narrow';
    configMock.values['team.contentWidth'] = 'wide';
    render(<AppearanceModalContent />);
    expect(screen.getByText('settings.contentWidthNarrow').closest('label')).toHaveClass('arco-radio-checked');
  });

  it('stacks the content-width row with the controls on their own full-width line (P5-1520)', () => {
    render(<AppearanceModalContent />);
    const desc = screen.getByText('settings.contentWidthDesc');
    const row = desc.parentElement?.parentElement as HTMLElement;
    expect(row).not.toBeNull();
    expect(row).toHaveClass('flex-col');
    expect(row).not.toHaveClass('md:flex-row');
    const controls = screen.getByTestId('content-width').parentElement as HTMLElement;
    expect(controls).toHaveClass('w-full');
    expect(controls).toHaveClass('justify-end');
    expect(controls).not.toHaveClass('md:flex-1');
    expect(controls.parentElement).toBe(row);
  });

  it('keeps the horizontal md layout for rows without a description', () => {
    render(<AppearanceModalContent />);
    for (const key of ['settings.scale', 'settings.fontRegionApp']) {
      const row = screen.getByText(key).parentElement?.parentElement as HTMLElement;
      expect(row, key).toHaveClass('md:flex-row');
    }
  });

  it('makes the content-width radio group a flex-wrap container', () => {
    render(<AppearanceModalContent />);
    const group = screen.getByTestId('content-width');
    expect(group).toHaveClass('flex');
    expect(group).toHaveClass('flex-wrap');
  });
});
