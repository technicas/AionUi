/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Form, Input } from '@arco-design/web-react';
import {
  useAuthQrState,
  type AuthQrState,
} from '@/renderer/components/settings/SettingsModal/contents/webui/useAuthQrState';

const mocks = vi.hoisted(() => ({
  generateQRTokenAuth: vi.fn(),
}));

vi.mock('@/common/adapter/ipcBridge', () => ({
  webui: {
    generateQRTokenAuth: { invoke: mocks.generateQRTokenAuth },
  },
}));

type Api = {
  qr: AuthQrState;
  form: ReturnType<typeof Form.useForm>[0];
};

const onSessionInvalidated = vi.fn();

const Harness: React.FC<{ active: boolean; baseUrl: string | null; apiRef: { current: Api | null } }> = ({
  active,
  baseUrl,
  apiRef,
}) => {
  const [form] = Form.useForm();
  const qr = useAuthQrState({
    active,
    baseUrl,
    form,
    t: (key: string) => key,
    onSessionInvalidated,
  });
  apiRef.current = { qr, form };
  return (
    <Form form={form}>
      <Form.Item field='currentPassword' rules={[{ required: true, message: 'required' }]}>
        <Input />
      </Form.Item>
    </Form>
  );
};

const setup = (active = true, baseUrl: string | null = 'http://host:25808') => {
  const apiRef: { current: Api | null } = { current: null };
  const view = render(<Harness active={active} baseUrl={baseUrl} apiRef={apiRef} />);
  return {
    apiRef,
    rerender: (nextActive: boolean, nextBaseUrl: string | null = baseUrl) =>
      view.rerender(<Harness active={nextActive} baseUrl={nextBaseUrl} apiRef={apiRef} />),
    unmount: view.unmount,
  };
};

const submitWith = async (apiRef: { current: Api | null }, password = 'pw') => {
  apiRef.current?.form.setFieldsValue({ currentPassword: password });
  await act(async () => {
    await apiRef.current?.qr.submitPassword();
  });
};

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  onSessionInvalidated.mockReset();
  mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok', expires_at_ms: Date.now() + 300000 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useAuthQrState (active/baseUrl signature)', () => {
  it('builds the link from baseUrl and tolerates a trailing slash', async () => {
    const { apiRef } = setup(true, 'http://host:25808');
    act(() => apiRef.current?.qr.openConfirm());
    await submitWith(apiRef);
    expect(apiRef.current?.qr.phase).toBe('generated');
    expect(apiRef.current?.qr.qrUrl).toBe('http://host:25808/qr-login?token=tok');
    cleanup();

    const trailing = setup(true, 'http://host:25808/');
    act(() => trailing.apiRef.current?.qr.openConfirm());
    await submitWith(trailing.apiRef);
    expect(trailing.apiRef.current?.qr.qrUrl).toBe('http://host:25808/qr-login?token=tok');
  });

  it('shows qrGenerateFailed and stays idle when baseUrl is null', async () => {
    const { apiRef } = setup(true, null);
    act(() => apiRef.current?.qr.openConfirm());
    await submitWith(apiRef);
    expect(apiRef.current?.qr.phase).toBe('idle');
    expect(apiRef.current?.qr.qrUrl).toBeNull();
    expect(apiRef.current?.qr.confirmBanner).toBe('settings.webui.qrGenerateFailed');
    expect(apiRef.current?.qr.confirmOpen).toBe(true);
  });

  it('clears state and timer when active turns false', async () => {
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    const { apiRef, rerender } = setup(true);
    act(() => apiRef.current?.qr.openConfirm());
    await submitWith(apiRef);
    expect(apiRef.current?.qr.phase).toBe('generated');

    rerender(false);
    expect(apiRef.current?.qr.phase).toBe('idle');
    expect(apiRef.current?.qr.qrUrl).toBeNull();
    expect(apiRef.current?.qr.confirmOpen).toBe(false);
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('clears the timer on unmount', async () => {
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    const { apiRef, unmount } = setup(true);
    act(() => apiRef.current?.qr.openConfirm());
    await submitWith(apiRef);
    clearIntervalSpy.mockClear();
    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('discards an in-flight result after closeConfirm', async () => {
    let resolveToken: ((value: { token: string; expires_at_ms: number }) => void) | undefined;
    mocks.generateQRTokenAuth.mockImplementation(
      () =>
        new Promise<{ token: string; expires_at_ms: number }>((resolve) => {
          resolveToken = resolve;
        })
    );
    const { apiRef } = setup(true);
    act(() => apiRef.current?.qr.openConfirm());
    apiRef.current?.form.setFieldsValue({ currentPassword: 'pw' });
    let pending: Promise<void> | undefined;
    await act(async () => {
      pending = apiRef.current?.qr.submitPassword();
    });
    act(() => apiRef.current?.qr.closeConfirm());
    await act(async () => {
      resolveToken?.({ token: 'late', expires_at_ms: Date.now() + 300000 });
      await pending;
    });
    expect(apiRef.current?.qr.phase).toBe('idle');
    expect(apiRef.current?.qr.qrUrl).toBeNull();
    expect(screen.queryByText(/late/)).not.toBeInTheDocument();
  });

  it('closes the confirm modal and notifies on a non-password 401', async () => {
    const err = Object.assign(new Error('Token expired'), {
      name: 'BackendHttpError',
      status: 401,
      backendMessage: 'Token expired',
      code: 'UNAUTHORIZED',
    });
    mocks.generateQRTokenAuth.mockRejectedValue(err);
    const { apiRef } = setup(true);
    act(() => apiRef.current?.qr.openConfirm());
    await submitWith(apiRef);
    expect(apiRef.current?.qr.confirmOpen).toBe(false);
    expect(apiRef.current?.qr.confirmBanner).toBeNull();
    expect(onSessionInvalidated).toHaveBeenCalledTimes(1);
  });
});
