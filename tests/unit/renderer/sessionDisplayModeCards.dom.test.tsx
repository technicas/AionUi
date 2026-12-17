/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

import SessionDisplayModeCards from '@/renderer/components/settings/SettingsModal/contents/SystemModalContent/SessionDisplayModeCards';

describe('P5-843 session display mode cards', () => {
  it('renders a radiogroup with two radio cards, previews and recommended/default badges', () => {
    const onChange = vi.fn();
    render(<SessionDisplayModeCards value='classic' onChange={onChange} />);
    const group = screen.getByRole('radiogroup');
    expect(group).toBeInTheDocument();
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios).toHaveLength(2);
    expect(radios[0].value).toBe('activity');
    expect(radios[1].value).toBe('classic');
    expect(radios[0].getAttribute('aria-checked')).toBe('false');
    expect(radios[1].getAttribute('aria-checked')).toBe('true');
    expect(radios[1].checked).toBe(true);

    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(screen.getByText('Default')).toBeInTheDocument();
    const cards = screen.getAllByText((_, element) => element?.getAttribute('data-mode-card') !== null);
    expect(cards.length).toBeGreaterThan(0);
    // Clicking the whole activity card selects activity.
    fireEvent.click(document.querySelector('[data-mode-card="activity"]') as HTMLElement);
    expect(onChange).toHaveBeenCalledWith('activity');
  });

  it('reflects the selected value and switches radio state', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SessionDisplayModeCards value='activity' onChange={onChange} />);
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(radios[1].getAttribute('aria-checked')).toBe('false');
    rerender(<SessionDisplayModeCards value='classic' onChange={onChange} />);
    const nextRadios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(nextRadios[0].getAttribute('aria-checked')).toBe('false');
    expect(nextRadios[1].getAttribute('aria-checked')).toBe('true');
  });

  it('disables the activity card with an explanation when the kill switch is active', () => {
    const onChange = vi.fn();
    render(<SessionDisplayModeCards value='classic' onChange={onChange} activityDisabled />);
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios[0].disabled).toBe(true);
    expect(radios[0].getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByTestId('session-display-mode-unavailable').textContent).toBe(
      'Activity summary is currently disabled by a global switch.'
    );
    fireEvent.click(document.querySelector('[data-mode-card="activity"]') as HTMLElement);
    expect(onChange).not.toHaveBeenCalled();
    expect(radios[1].disabled).toBe(false);
  });

  it('uses container-query single-column fallback and reduced-motion rules in CSS', () => {
    const cssPath = path.resolve(
      process.cwd(),
      'packages/desktop/src/renderer/components/settings/SettingsModal/contents/SystemModalContent/SessionDisplayModeCards.module.css'
    );
    const css = fs.readFileSync(cssPath, 'utf-8');
    expect(css).toContain('container-type: inline-size');
    expect(css).toContain('@container (max-width: 520px)');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
