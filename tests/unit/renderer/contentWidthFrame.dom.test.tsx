/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ContentWidthFrame from '@/renderer/components/layout/ContentWidthFrame';
import type { ContentWidth } from '@/renderer/hooks/config/useContentWidth';

const renderFrame = (width: ContentWidth, testId = 'team-content-measure') =>
  render(
    <ContentWidthFrame width={width} testId={testId}>
      <div data-testid='measure-child' />
    </ContentWidthFrame>
  );

describe('ContentWidthFrame', () => {
  it('caps and centers the content at 960px for medium (default)', () => {
    renderFrame('medium');
    const measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'medium');
    expect(measure).toHaveAttribute('data-max-width', '960');
    expect(measure.style.maxWidth).toBe('960px');
    expect(measure.style.marginInline).toBe('auto');
    expect(measure).toContainElement(screen.getByTestId('measure-child'));
  });

  it('maps narrow and wide to 720 / 1200 px', () => {
    const { rerender } = renderFrame('narrow');
    let measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-max-width', '720');
    expect(measure.style.maxWidth).toBe('720px');

    rerender(
      <ContentWidthFrame width='wide' testId='team-content-measure'>
        <div data-testid='measure-child' />
      </ContentWidthFrame>
    );
    measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'wide');
    expect(measure).toHaveAttribute('data-max-width', '1200');
    expect(measure.style.maxWidth).toBe('1200px');
  });

  it('leaves full width unlimited', () => {
    renderFrame('full');
    const measure = screen.getByTestId('team-content-measure');
    expect(measure).toHaveAttribute('data-width-mode', 'full');
    expect(measure).toHaveAttribute('data-max-width', 'none');
    expect(measure.style.maxWidth).toBe('');
    expect(measure.style.marginInline).toBe('auto');
  });

  it('passes the testId through for team and chat frames', () => {
    const { rerender } = renderFrame('medium', 'chat-content-measure');
    const chatFrame = screen.getByTestId('chat-content-measure');
    expect(chatFrame).toHaveAttribute('data-width-mode', 'medium');
    expect(chatFrame).toContainElement(screen.getByTestId('measure-child'));

    rerender(
      <ContentWidthFrame width='medium' testId='team-content-measure'>
        <div data-testid='measure-child' />
      </ContentWidthFrame>
    );
    expect(screen.getByTestId('team-content-measure')).toBeInTheDocument();
    expect(screen.queryByTestId('chat-content-measure')).toBeNull();
  });
});
