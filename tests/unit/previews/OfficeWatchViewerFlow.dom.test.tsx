/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * OfficeWatchViewer BUG-125 consent flow with stubbed IPC bridges (no watch
 * backend / long-lived polling; WebviewHost is stubbed).
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  statusOn: vi.fn(() => () => {}),
  install: vi.fn(),
  openExternal: vi.fn(),
}));

vi.mock('@/common', () => {
  const previewBridge = () => ({
    start: { invoke: (...args: unknown[]) => mocks.start(...args) },
    stop: { invoke: (...args: unknown[]) => mocks.stop(...args) },
    status: { on: (handler: unknown) => mocks.statusOn(handler) },
  });
  return {
    ipcBridge: {
      wordPreview: previewBridge(),
      pptPreview: previewBridge(),
      excelPreview: previewBridge(),
      officeCli: { install: { invoke: (...args: unknown[]) => mocks.install(...args) } },
      shell: { openExternal: { invoke: (...args: unknown[]) => mocks.openExternal(...args) } },
    },
  };
});

vi.mock('@/renderer/components/media/WebviewHost', () => ({
  default: ({ url }: { url: string }) => <div data-testid='office-webview' data-url={url} />,
}));

vi.mock('react-i18next', () => {
  // Stable t identity: OfficeWatchViewer lists `t` in its start effect deps.
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});

import OfficeWatchViewer from '@/renderer/pages/conversation/Preview/components/viewers/OfficeWatchViewer';

const plan = {
  reason: 'missing',
  mode: 'download_asset',
  target_version: '1.0.165',
  source_url: 'https://d.officecli.ai/releases/download/v1.0.165/officecli.zip',
  fallback_url: 'https://github.com/iOfficeAI/OfficeCLI/releases/download/v1.0.165/officecli.zip',
  sha256: 'a'.repeat(64),
  size_bytes: 1234,
  install_path: '/opt/officecli',
};

const originalElectronApi = (window as Window & { electronAPI?: unknown }).electronAPI;

function setElectron(on: boolean): void {
  if (on) {
    Object.defineProperty(window, 'electronAPI', { configurable: true, writable: true, value: {} });
  } else {
    delete (window as Window & { electronAPI?: unknown }).electronAPI;
  }
}

const expectDialogHidden = () => {
  const body = screen.queryByTestId('officecli-install-dialog');
  if (body) expect(body).not.toBeVisible();
  const agree = screen.queryByTestId('officecli-install-dialog-agree');
  if (agree) expect(agree).not.toBeVisible();
  const noPlan = screen.queryByTestId('officecli-install-dialog-no-plan');
  if (noPlan) expect(noPlan).not.toBeVisible();
};

beforeEach(() => {
  setElectron(true);
  mocks.start.mockReset();
  mocks.stop.mockReset().mockResolvedValue(undefined);
  mocks.statusOn.mockReset().mockReturnValue(() => {});
  mocks.install.mockReset();
  mocks.openExternal.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
  Object.defineProperty(window, 'electronAPI', {
    configurable: true,
    writable: true,
    value: originalElectronApi,
  });
});

describe('OfficeWatchViewer BUG-125 consent flow', () => {
  it('auto-opens the consent dialog once for a consent-required code, keeps the panel after cancel, and reopens from the panel', async () => {
    mocks.start.mockResolvedValue({ url: '', error: 'OFFICECLI_INSTALL_CONSENT_REQUIRED', install_plan: plan });

    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);

    await waitFor(() => expect(screen.getByTestId('officecli-needs-install')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog')).toBeInTheDocument());
    expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent('preview.office.consent.title');
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(mocks.install).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('officecli-install-dialog-cancel'));
    await waitFor(() => expectDialogHidden());
    expect(screen.getByTestId('officecli-needs-install')).toBeInTheDocument();
    // Cancel alone does not re-open the dialog.
    expectDialogHidden();

    fireEvent.click(screen.getByTestId('officecli-needs-install-action'));
    expect(await screen.findByTestId('officecli-install-dialog-agree')).toBeInTheDocument();
    expect(mocks.install).not.toHaveBeenCalled();
  });

  it('shows the update variant and dialog title for UPDATE_CONSENT_REQUIRED', async () => {
    mocks.start.mockResolvedValue({
      url: '',
      error: 'OFFICECLI_UPDATE_CONSENT_REQUIRED',
      install_plan: { ...plan, reason: 'update', current_version: '0.9.1' },
    });

    render(<OfficeWatchViewer docType='ppt' file_path='/tmp/slides.pptx' />);

    await waitFor(() => expect(screen.getByTestId('officecli-needs-install')).toBeInTheDocument());
    expect(screen.getByTestId('officecli-needs-install')).toHaveAttribute('data-variant', 'update');
    await waitFor(() =>
      expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent(
        'preview.office.consent.titleUpdate'
      )
    );
  });

  it('maps legacy OFFICECLI_NOT_FOUND to the install panel without auto-opening the dialog', async () => {
    mocks.start.mockResolvedValue({ url: '', error: 'OFFICECLI_NOT_FOUND' });

    render(<OfficeWatchViewer docType='excel' file_path='/tmp/book.xlsx' />);

    await waitFor(() => expect(screen.getByTestId('officecli-needs-install')).toBeInTheDocument());
    expectDialogHidden();

    fireEvent.click(screen.getByTestId('officecli-needs-install-action'));
    expect(await screen.findByTestId('officecli-install-dialog-no-plan')).toBeInTheDocument();
  });

  it('installs on consent, then restarts the preview on continue', async () => {
    mocks.start
      .mockResolvedValueOnce({ url: '', error: 'OFFICECLI_INSTALL_CONSENT_REQUIRED', install_plan: plan })
      .mockResolvedValueOnce({ url: '/api/office-watch-proxy/59324' });
    mocks.install.mockResolvedValue({ ok: true, installed_version: '1.0.165', install_path: '/opt/officecli' });

    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);
    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog-agree')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    const success = await screen.findByTestId('officecli-install-dialog-success');
    expect(success).toBeInTheDocument();
    expect(mocks.install).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('officecli-install-dialog-continue'));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('office-webview')).toBeInTheDocument(), { timeout: 3000 });
    expectDialogHidden();
  });

  it('writes a dialog install failure back to the inline error page after closing the dialog', async () => {
    mocks.start.mockResolvedValue({ url: '', error: 'OFFICECLI_INSTALL_CONSENT_REQUIRED', install_plan: plan });
    mocks.install.mockResolvedValue({
      ok: false,
      error: 'OFFICECLI_INSTALL_VERIFICATION_FAILED',
      error_details: 'sha256 mismatch',
    });

    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);
    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog-agree')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    await screen.findByTestId('officecli-install-dialog-error');

    fireEvent.click(screen.getByTestId('officecli-install-dialog-close-footer'));
    await waitFor(() => expectDialogHidden());

    const errorPage = screen.getByTestId('officecli-status-error');
    expect(errorPage).toHaveAttribute('data-variant', 'install-error');
    expect(screen.getByTestId('officecli-status-error-message')).toHaveTextContent(
      'preview.office.errors.verificationFailed'
    );
    expect(screen.getByTestId('officecli-status-retry-install')).toBeInTheDocument();
    expect(screen.getByTestId('officecli-status-manual')).toBeInTheDocument();
  });

  it('retries install directly from the inline install-error page (no second consent) and then restarts preview', async () => {
    mocks.start
      .mockResolvedValueOnce({ url: '', error: 'OFFICECLI_INSTALL_FAILED', error_details: 'disk full' })
      .mockResolvedValueOnce({ url: '/api/word-preview/59324' });
    mocks.install.mockResolvedValue({ ok: true, installed_version: '1.0.165', install_path: '/opt/officecli' });

    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);
    await waitFor(() => expect(screen.getByTestId('officecli-status-retry-install')).toBeInTheDocument());
    expectDialogHidden();

    fireEvent.click(screen.getByTestId('officecli-status-retry-install'));
    await waitFor(() => expect(mocks.install).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('office-webview')).toBeInTheDocument(), { timeout: 3000 });
  });

  it('runs the needs-install panel actions: manual link opens the releases page and redetect restarts start', async () => {
    mocks.start.mockResolvedValue({ url: '', error: 'OFFICECLI_INSTALL_CONSENT_REQUIRED', install_plan: plan });
    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);
    await waitFor(() => expect(screen.getByTestId('officecli-needs-install-action')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('officecli-install-dialog-cancel'));
    await waitFor(() => expectDialogHidden());

    fireEvent.click(screen.getByTestId('officecli-needs-install-manual'));
    await waitFor(() =>
      expect(mocks.openExternal).toHaveBeenCalledWith('https://github.com/iOfficeAI/OfficeCLI/releases')
    );

    fireEvent.click(screen.getByTestId('officecli-needs-install-redetect'));
    await waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2));
  });

  it('web mode shows only the server install guide and never opens the dialog or calls install', async () => {
    setElectron(false);
    mocks.start.mockResolvedValue({ url: '', error: 'OFFICECLI_INSTALL_CONSENT_REQUIRED', install_plan: plan });

    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);

    await waitFor(() => expect(screen.getByTestId('officecli-server-guide')).toBeInTheDocument());
    expect(screen.getByTestId('officecli-status-error')).toHaveAttribute('data-variant', 'server-guide');
    expect(screen.queryByTestId('officecli-needs-install')).not.toBeInTheDocument();
    expectDialogHidden();
    expect(mocks.install).not.toHaveBeenCalled();
    expect(screen.getByTestId('officecli-status-retry')).toBeInTheDocument();
  });

  it('keeps generic error pages for timeout / sandbox errors without install actions', async () => {
    mocks.start.mockResolvedValue({ url: '', error: 'PATH_OUTSIDE_SANDBOX' });
    render(<OfficeWatchViewer docType='word' file_path='/tmp/report.docx' />);
    await waitFor(() => expect(screen.getByTestId('officecli-status-error')).toBeInTheDocument());
    expect(screen.getByTestId('officecli-status-error')).toHaveAttribute('data-variant', 'error');
    expect(screen.queryByTestId('officecli-status-retry-install')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officecli-status-retry')).not.toBeInTheDocument();
  });
});
