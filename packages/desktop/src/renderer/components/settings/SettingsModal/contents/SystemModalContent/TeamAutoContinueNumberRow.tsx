/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { InputNumber } from '@arco-design/web-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

type TeamAutoContinueNumberRowProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  normalize: (value: unknown) => number;
  onCommit: (value: number) => unknown;
  disabled?: boolean;
  testId: string;
};

/**
 * REQ-055 budget InputNumber row (design §4.2–§4.3).
 *
 * The field stays uncontrolled while typing (Arco drops partial input when a
 * `value` prop is present — see the same note on `previewLimitMb` in
 * SystemModalContent); the draft is kept in a ref and committed on blur.
 * Blank / non-numeric input restores the last committed value without saving;
 * out-of-range or fractional input is rounded/clamped, saved, and announced
 * inline as `settings.teamAutoContinueClamped` with a brief border highlight
 * (never a toast). Disabled rows stay visible with `opacity-60` + `aria-disabled`.
 */
const TeamAutoContinueNumberRow: React.FC<TeamAutoContinueNumberRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  suffix,
  normalize,
  onCommit,
  disabled = false,
  testId,
}) => {
  const { t } = useTranslation();
  const draftRef = useRef<string>(String(value));
  const [resetNonce, setResetNonce] = useState(0);
  const [clamped, setClamped] = useState(false);
  const [flash, setFlash] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    draftRef.current = String(value);
  }, [value]);

  useEffect(
    () => () => {
      if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current);
    },
    []
  );

  const handleChange = useCallback((next: number | string | undefined) => {
    draftRef.current = next === undefined || next === null ? '' : String(next);
  }, []);

  const handleBlur = useCallback(
    (event?: React.FocusEvent<HTMLInputElement>) => {
      // Arco clamps min/max and rounds `precision` before reporting `onChange`,
      // so the raw typed text is only available from the input element itself.
      const eventValue = event?.target && typeof event.target.value === 'string' ? event.target.value : undefined;
      const typed = (eventValue ?? draftRef.current).trim();
      const parsed = typed === '' ? Number.NaN : Number(typed);
      if (!Number.isFinite(parsed)) {
        // Blank / NaN: do not submit — restore the last committed value.
        draftRef.current = String(value);
        setResetNonce((n) => n + 1);
        setClamped(false);
        return;
      }
      const normalized = normalize(parsed);
      const adjusted = normalized !== parsed;
      draftRef.current = String(normalized);
      setResetNonce((n) => n + 1);
      setClamped(adjusted);
      if (adjusted) {
        setFlash(true);
        if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
          flashTimerRef.current = null;
          setFlash(false);
        }, 600);
      }
      if (normalized !== value) {
        void onCommit(normalized);
      }
    },
    [normalize, onCommit, value]
  );

  return (
    <div
      aria-disabled={disabled ? 'true' : undefined}
      className={`flex items-center gap-8px ${disabled ? 'opacity-60' : ''}`}
    >
      {clamped ? (
        <span className='text-12px text-[rgb(var(--warning-6))] whitespace-nowrap' data-testid={`${testId}-clamped`}>
          {t('settings.teamAutoContinueClamped', { min, max })}
        </span>
      ) : null}
      <InputNumber
        key={`${testId}-${value}-${resetNonce}`}
        defaultValue={value}
        onChange={handleChange}
        onBlur={handleBlur}
        min={min}
        max={max}
        step={step}
        precision={0}
        disabled={disabled}
        suffix={suffix}
        aria-label={label}
        data-testid={testId}
        style={{ width: 140, ...(flash ? { boxShadow: '0 0 0 1px rgb(var(--warning-6))' } : {}) }}
      />
    </div>
  );
};

export default TeamAutoContinueNumberRow;
