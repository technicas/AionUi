/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FormInstance } from '@arco-design/web-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { webui } from '@/common/adapter/ipcBridge';
import { mapQrTokenError } from '@/renderer/utils/webui/webuiAuthErrors';

export type AuthQrPhase = 'idle' | 'generated' | 'expired';

type UseAuthQrStateOptions = {
  /** Whether the QR section is active; becomes false → state/timer cleared. */
  active: boolean;
  /** Origin used to compose the QR login link (no trailing slash required). */
  baseUrl: string | null;
  form: FormInstance;
  t: (key: string, options?: Record<string, unknown>) => string;
  onSessionInvalidated: () => void | Promise<void>;
};

export type AuthQrState = {
  phase: AuthQrPhase;
  qrUrl: string | null;
  expiresAtMs: number | null;
  remainingMs: number;
  remainingText: string;
  /** Form instance used by the current-password confirmation modal. */
  form: FormInstance;
  confirmOpen: boolean;
  confirmLoading: boolean;
  confirmBanner: string | null;
  openConfirm: () => void;
  closeConfirm: () => void;
  submitPassword: () => Promise<void>;
  clear: () => void;
};

const QR_TTL_FALLBACK_MS = 5 * 60 * 1000;

export function formatRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function useAuthQrState({ active, baseUrl, form, t, onSessionInvalidated }: UseAuthQrStateOptions): AuthQrState {
  const [phase, setPhase] = useState<AuthQrPhase>('idle');
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmBanner, setConfirmBanner] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const requestSeqRef = useRef(0);
  const sessionInvalidatedRef = useRef(onSessionInvalidated);
  sessionInvalidatedRef.current = onSessionInvalidated;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(
    (expiresAt: number) => {
      stopTimer();
      const tick = () => {
        const remaining = expiresAt - Date.now();
        if (remaining <= 0) {
          stopTimer();
          setPhase('expired');
          setQrUrl(null);
          setExpiresAtMs(null);
          setRemainingMs(0);
        } else {
          setRemainingMs(remaining);
        }
      };
      tick();
      timerRef.current = setInterval(tick, 1000);
    },
    [stopTimer]
  );

  const clear = useCallback(() => {
    requestSeqRef.current += 1;
    stopTimer();
    setPhase('idle');
    setQrUrl(null);
    setExpiresAtMs(null);
    setRemainingMs(0);
    setConfirmOpen(false);
    setConfirmLoading(false);
    setConfirmBanner(null);
    form.resetFields();
  }, [form, stopTimer]);

  const openConfirm = useCallback(() => {
    setConfirmBanner(null);
    form.resetFields();
    setConfirmOpen(true);
  }, [form]);

  const closeConfirm = useCallback(() => {
    requestSeqRef.current += 1;
    setConfirmOpen(false);
    setConfirmLoading(false);
    setConfirmBanner(null);
    form.resetFields();
  }, [form]);

  const submitPassword = useCallback(async () => {
    let values: Record<string, unknown>;
    try {
      values = (await form.validate()) as Record<string, unknown>;
    } catch {
      return;
    }

    const currentPassword = typeof values.currentPassword === 'string' ? values.currentPassword : '';
    const seq = ++requestSeqRef.current;
    setConfirmLoading(true);
    setConfirmBanner(null);
    form.setFields({ currentPassword: { error: undefined } });

    try {
      const data = await webui.generateQRTokenAuth.invoke({ currentPassword });
      if (seq !== requestSeqRef.current) return;
      const token = typeof data?.token === 'string' ? data.token : '';
      if (!token) {
        setConfirmBanner(t('settings.webui.qrGenerateFailed'));
        return;
      }
      const expiry =
        typeof data.expires_at_ms === 'number' && Number.isFinite(data.expires_at_ms) && data.expires_at_ms > 0
          ? data.expires_at_ms
          : Date.now() + QR_TTL_FALLBACK_MS;
      const base = (baseUrl ?? '').replace(/\/+$/, '');
      if (!base) {
        setConfirmBanner(t('settings.webui.qrGenerateFailed'));
        return;
      }
      const url = `${base}/qr-login?token=${encodeURIComponent(token)}`;
      setQrUrl(url);
      setExpiresAtMs(expiry);
      setRemainingMs(Math.max(0, expiry - Date.now()));
      setPhase('generated');
      startTimer(expiry);
      setConfirmOpen(false);
      setConfirmBanner(null);
      form.resetFields();
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      const mapped = mapQrTokenError(err, (key) => t(key));
      if (mapped.target === 'session') {
        setConfirmOpen(false);
        setConfirmLoading(false);
        setConfirmBanner(null);
        form.resetFields();
        requestSeqRef.current += 1;
        await sessionInvalidatedRef.current();
        return;
      }
      if (mapped.target === 'currentPassword') {
        form.setFieldsValue({ currentPassword: '' });
        form.setFields({ currentPassword: { error: { message: mapped.message } } });
        const input = document.getElementById(
          'webui-qr-password-form-currentPassword_input'
        ) as HTMLInputElement | null;
        input?.focus();
      } else {
        setConfirmBanner(mapped.message);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setConfirmLoading(false);
      }
    }
  }, [baseUrl, form, startTimer, t]);

  useEffect(() => {
    if (!active) {
      clear();
    }
  }, [active, clear]);

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      stopTimer();
    };
  }, [stopTimer]);

  return {
    phase,
    qrUrl,
    expiresAtMs,
    remainingMs,
    remainingText: formatRemaining(remainingMs),
    form,
    confirmOpen,
    confirmLoading,
    confirmBanner,
    openConfirm,
    closeConfirm,
    submitPassword,
    clear,
  };
}
