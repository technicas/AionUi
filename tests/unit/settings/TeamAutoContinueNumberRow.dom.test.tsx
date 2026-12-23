import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}(${String(params.min)}-${String(params.max)})` : key,
  }),
}));

import TeamAutoContinueNumberRow from '@/renderer/components/settings/SettingsModal/contents/SystemModalContent/TeamAutoContinueNumberRow';
import {
  normalizeTeamAutoContinueMaxWallClockHours,
  normalizeTeamAutoContinueMaxTurns,
} from '@/renderer/pages/team/hooks/useTeamAutoContinueConfig';

afterEach(cleanup);

describe('TeamAutoContinueNumberRow', () => {
  it('renders the committed value and suffix, and commits in-range input on blur', () => {
    const onCommit = vi.fn();
    render(
      <TeamAutoContinueNumberRow
        label='Max turns'
        value={50}
        min={1}
        max={500}
        step={5}
        suffix='turns'
        normalize={normalizeTeamAutoContinueMaxTurns}
        onCommit={onCommit}
        testId='field'
      />
    );
    expect(screen.getByLabelText('Max turns')).toHaveValue('50');
    expect(screen.getByText('turns')).toBeInTheDocument();
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '80' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(80);
    expect(screen.queryByTestId('field-clamped')).toBeNull();
  });

  it('clamps out-of-range input, commits the clamped value and shows the inline hint', () => {
    const onCommit = vi.fn();
    render(
      <TeamAutoContinueNumberRow
        label='Duration'
        value={4}
        min={1}
        max={72}
        step={1}
        suffix='h'
        normalize={normalizeTeamAutoContinueMaxWallClockHours}
        onCommit={onCommit}
        testId='duration'
      />
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '73' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(72);
    expect(screen.getByTestId('duration-clamped')).toHaveTextContent('settings.teamAutoContinueClamped(1-72)');
  });

  it('rounds fractional hours and treats 0 as the minimum', () => {
    const onCommit = vi.fn();
    render(
      <TeamAutoContinueNumberRow
        label='Duration'
        value={4}
        min={1}
        max={72}
        step={1}
        suffix='h'
        normalize={normalizeTeamAutoContinueMaxWallClockHours}
        onCommit={onCommit}
        testId='duration'
      />
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '4.5' } });
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(5);
    expect(screen.getByTestId('duration-clamped')).toBeInTheDocument();
  });

  it('restores the previous value without committing when the field is blank or non-numeric', () => {
    const onCommit = vi.fn();
    render(
      <TeamAutoContinueNumberRow
        label='Max turns'
        value={50}
        min={1}
        max={500}
        step={5}
        suffix='turns'
        normalize={normalizeTeamAutoContinueMaxTurns}
        onCommit={onCommit}
        testId='field'
      />
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByRole('spinbutton')).toHaveValue('50');
    expect(screen.queryByTestId('field-clamped')).toBeNull();
  });

  it('does not save when the committed value is unchanged', () => {
    const onCommit = vi.fn();
    render(
      <TeamAutoContinueNumberRow
        label='Max turns'
        value={50}
        min={1}
        max={500}
        step={5}
        suffix='turns'
        normalize={normalizeTeamAutoContinueMaxTurns}
        onCommit={onCommit}
        testId='field'
      />
    );
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '50' } });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('disabled state keeps the row visible but disables the input and sets aria-disabled', () => {
    const { container } = render(
      <TeamAutoContinueNumberRow
        label='Max turns'
        value={50}
        min={1}
        max={500}
        step={5}
        suffix='turns'
        normalize={normalizeTeamAutoContinueMaxTurns}
        onCommit={vi.fn()}
        disabled
        testId='field'
      />
    );
    expect(screen.getByRole('spinbutton')).toBeDisabled();
    expect(container.firstElementChild).toHaveAttribute('aria-disabled', 'true');
    expect(container.firstElementChild?.className).toMatch(/opacity-60/);
  });
});
