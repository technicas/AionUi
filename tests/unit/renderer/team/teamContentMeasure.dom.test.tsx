/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TeamContentMeasure from '@/renderer/pages/team/components/TeamContentMeasure';
import type { TeamContentWidth } from '@/renderer/pages/team/hooks/useTeamContentWidth';

const renderMeasure = (width: TeamContentWidth) =>
  render(
    <TeamContentMeasure width={width}>
      <div data-testid='measure-child' />
    </TeamContentMeasure>
  );

describe('TeamContentMeasure', () => {
  it('caps and centers the content at 960px for medium (default)', () => {
    renderMeasure('medium');
    const measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'medium');
    expect(measure).toHaveAttribute('data-max-width', '960');
    expect(measure.style.maxWidth).toBe('960px');
    expect(measure.style.marginInline).toBe('auto');
    expect(measure).toContainElement(screen.getByTestId('measure-child'));
  });

  it('maps narrow and wide to 720 / 1200 px', () => {
    const { rerender } = renderMeasure('narrow');
    let measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-max-width', '720');
    expect(measure.style.maxWidth).toBe('720px');

    rerender(
      <TeamContentMeasure width='wide'>
        <div data-testid='measure-child' />
      </TeamContentMeasure>
    );
    measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'wide');
    expect(measure).toHaveAttribute('data-max-width', '1200');
    expect(measure.style.maxWidth).toBe('1200px');
  });

  it('leaves full width unlimited', () => {
    renderMeasure('full');
    const measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'full');
    expect(measure).toHaveAttribute('data-max-width', 'none');
    expect(measure.style.maxWidth).toBe('');
    expect(measure.style.marginInline).toBe('auto');
  });
});
