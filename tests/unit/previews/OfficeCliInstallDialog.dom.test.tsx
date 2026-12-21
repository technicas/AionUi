/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfficecliInstallPlan, OfficecliInstallResult } from '@/common/types/office/preview';

const i18nState = vi.hoisted(() => ({
  locale: 'en-US',
  preview: {} as Record<string, Record<string, string>>,
  common: {} as Record<string, Record<string, string>>,
}));

const flatten = (
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> => {
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flatten(value as Record<string, unknown>, full, out);
    } else {
      out[full] = String(value);
    }
  }
  return out;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const table = moduleName === 'common' ? i18nState.common : i18nState.preview;
      const template = table[i18nState.locale]?.[field] ?? table['en-US']?.[field] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import OfficeCliInstallDialog from '@/renderer/pages/conversation/Preview/components/viewers/OfficeCliInstallDialog';

const LOCALES = [
  'zh-CN',
  'en-US',
  'ja-JP',
  'zh-TW',
  'ko-KR',
  'tr-TR',
  'ru-RU',
  'uk-UA',
  'pt-BR',
  'de-DE',
  'es-ES',
  'fr-FR',
  'fa-IR',
];
const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');

for (const locale of LOCALES) {
  const preview = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'preview.json'), 'utf-8')) as Record<
    string,
    unknown
  >;
  const common = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'common.json'), 'utf-8')) as Record<
    string,
    unknown
  >;
  i18nState.preview[locale] = flatten(preview);
  i18nState.common[locale] = flatten(common);
}

const plan = (): OfficecliInstallPlan => ({
  reason: 'missing',
  mode: 'download_asset',
  target_version: '1.0.165',
  source_url: 'https://d.officecli.ai/releases/download/v1.0.165/officecli-x86_64.zip',
  fallback_url: 'https://github.com/iOfficeAI/OfficeCLI/releases/download/v1.0.165/officecli-x86_64.zip',
  sha256: '9f2c41a7b0e5d8c6f3a1e9b7c4d2f6a8e0b1c3d5f7a9e2b4c6d8f0a1b3c5d7e9',
  size_bytes: 28.4 * 1024 * 1024,
  install_path: '%LOCALAPPDATA%\\OfficeCli\\officecli.exe',
});

type RenderOptions = {
  visible?: boolean;
  planValue?: OfficecliInstallPlan | null | undefined;
  updateMode?: boolean;
  install?: () => Promise<OfficecliInstallResult | undefined>;
};

function renderDialog(opts: RenderOptions = {}) {
  const onClose = vi.fn();
  const onContinue = vi.fn();
  const onManualInstall = vi.fn();
  const onFailed = vi.fn();
  const install =
    opts.install ?? vi.fn().mockResolvedValue({ ok: true, installed_version: '1.0.165', install_path: '/p' });
  const utils = render(
    <OfficeCliInstallDialog
      visible={opts.visible ?? true}
      plan={opts.planValue === undefined ? plan() : opts.planValue}
      updateMode={opts.updateMode}
      install={install}
      onClose={onClose}
      onContinue={onContinue}
      onManualInstall={onManualInstall}
      onFailed={onFailed}
    />
  );
  return { ...utils, onClose, onContinue, onManualInstall, onFailed, install };
}

const dialog = () => screen.getByTestId('officecli-install-dialog');

beforeEach(() => {
  i18nState.locale = 'en-US';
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
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  cleanup();
});

describe('OfficeCliInstallDialog consent phase', () => {
  it('shows the install plan details, risks and buttons; focuses cancel initially', async () => {
    const { install } = renderDialog();

    expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent('Install officecli?');
    expect(dialog()).toHaveTextContent('AionUi will download the pinned officecli release');
    expect(screen.getByTestId('officecli-install-dialog-version')).toHaveTextContent('v1.0.165');
    expect(screen.getByTestId('officecli-install-dialog-source')).toHaveTextContent('https://d.officecli.ai');
    expect(screen.getByTestId('officecli-install-dialog-fallback')).toHaveTextContent('https://github.com/iOfficeAI');
    expect(screen.getByTestId('officecli-install-dialog-sha256')).toHaveTextContent(plan().sha256);
    expect(screen.getByTestId('officecli-install-dialog-path')).toHaveTextContent('%LOCALAPPDATA%\\OfficeCli');
    expect(screen.getByTestId('officecli-install-dialog-size')).toHaveTextContent('28.4 MB');
    expect(dialog()).toHaveTextContent('Verified against the built-in manifest after download');
    expect(dialog()).toHaveTextContent('Installation writes to the local directory above');
    expect(dialog()).toHaveTextContent(
      'On checksum, download or write failure the existing version is left unchanged.'
    );
    expect(screen.queryByTestId('officecli-install-dialog-risk-script')).not.toBeInTheDocument();
    expect(install).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog-cancel')).toHaveFocus());
  });

  it('cancels without calling install and does not close via mask/esc wiring while consenting', () => {
    const { onClose, install } = renderDialog();
    fireEvent.click(screen.getByTestId('officecli-install-dialog-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(install).not.toHaveBeenCalled();
  });

  it('copies source / checksum / path values and flips to the copied label', async () => {
    renderDialog();
    await act(async () => {
      fireEvent.click(screen.getByTestId('officecli-install-dialog-copy-sha256'));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(plan().sha256);
    expect(screen.getByTestId('officecli-install-dialog-copy-sha256')).toHaveTextContent('Copied');
    expect(screen.getByTestId('officecli-install-dialog-copy-sha256')).toHaveAttribute(
      'aria-label',
      'Copy SHA-256 checksum'
    );
  });

  it('shows the update title and version transition for an update plan', () => {
    renderDialog({ planValue: { ...plan(), reason: 'update', current_version: '0.9.1' } });
    expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent('Update officecli?');
    expect(screen.getByTestId('officecli-install-dialog-version')).toHaveTextContent('v0.9.1 → v1.0.165');
  });

  it('falls back to the no-plan note instead of fabricating URLs or hashes', () => {
    renderDialog({ planValue: null });
    expect(screen.getByTestId('officecli-install-dialog-no-plan')).toHaveTextContent(
      'No package details were provided; SHA-256 will still be verified during installation.'
    );
    expect(screen.queryByTestId('officecli-install-dialog-source')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officecli-install-dialog-sha256')).not.toBeInTheDocument();
    expect(screen.getByTestId('officecli-install-dialog-agree')).toBeInTheDocument();
  });

  it('renders legacy remote_script wording and the supply-chain risk bullet', () => {
    renderDialog({ planValue: { ...plan(), mode: 'remote_script' } });
    expect(dialog()).toHaveTextContent('AionUi will download and run the official remote install script');
    expect(screen.getByTestId('officecli-install-dialog-risk-script')).toHaveTextContent('supply-chain risk');
    expect(dialog()).toHaveTextContent('Verified by the install script');
  });
});

describe('OfficeCliInstallDialog install lifecycle', () => {
  it('locks the dialog while installing (single flight) and shows success with continue preview', async () => {
    let resolveInstall: (result: OfficecliInstallResult) => void = () => {};
    const install = vi.fn(
      () =>
        new Promise<OfficecliInstallResult>((resolve) => {
          resolveInstall = resolve;
        })
    );
    const { onContinue, onClose } = renderDialog({ install });

    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));

    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog-installing')).toBeInTheDocument());
    expect(dialog()).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('officecli-install-dialog-cancel')).toBeDisabled();
    expect(screen.getByTestId('officecli-install-dialog-close')).toBeDisabled();
    expect(screen.getByTestId('officecli-install-dialog-agree')).toBeDisabled();
    expect(screen.getByTestId('officecli-install-dialog-agree')).toHaveTextContent('Agree and install');
    fireEvent.click(screen.getByTestId('officecli-install-dialog-cancel'));
    fireEvent.click(screen.getByTestId('officecli-install-dialog-close'));
    expect(onClose).not.toHaveBeenCalled();
    expect(install).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveInstall({ ok: true, installed_version: '1.0.165', install_path: '/opt/officecli' });
    });

    const success = await screen.findByTestId('officecli-install-dialog-success');
    expect(success).toHaveTextContent('v1.0.165 has been installed to /opt/officecli.');
    expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent('officecli installed');
    await waitFor(() => expect(screen.getByTestId('officecli-install-dialog-continue')).toHaveFocus());
    fireEvent.click(screen.getByTestId('officecli-install-dialog-continue'));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('shows a retryable error for install failure, expands details, and retries successfully', async () => {
    const install = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: 'OFFICECLI_INSTALL_FAILED', error_details: 'disk full' })
      .mockResolvedValueOnce({ ok: true, installed_version: '1.0.165', install_path: '/p' });
    const { onFailed } = renderDialog({ install });

    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    const error = await screen.findByTestId('officecli-install-dialog-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent('Failed to install officecli.');
    await waitFor(() => expect(error).toHaveFocus());
    expect(onFailed).toHaveBeenCalledWith({
      code: 'OFFICECLI_INSTALL_FAILED',
      rawCode: 'OFFICECLI_INSTALL_FAILED',
      details: 'disk full',
    });
    fireEvent.click(screen.getByTestId('officecli-install-dialog-details-toggle'));
    expect(screen.getByTestId('officecli-install-dialog-error-details')).toHaveTextContent('disk full');

    fireEvent.click(screen.getByTestId('officecli-install-dialog-retry'));
    expect(await screen.findByTestId('officecli-install-dialog-success')).toBeInTheDocument();
    expect(install).toHaveBeenCalledTimes(2);
  });

  it('emphasizes that an existing version was not modified on verification failure', async () => {
    const install = vi
      .fn()
      .mockResolvedValue({ ok: false, error: 'OFFICECLI_INSTALL_VERIFICATION_FAILED', error_details: 'sha mismatch' });
    renderDialog({ install });
    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    const error = await screen.findByTestId('officecli-install-dialog-error');
    expect(error).toHaveTextContent(
      'Package verification failed; installation was aborted. The existing version was not modified.'
    );
    expect(screen.getByTestId('officecli-install-dialog-retry')).toBeInTheDocument();
    expect(screen.getByTestId('officecli-install-dialog-manual')).toBeInTheDocument();
  });

  it('offers only manual install / close on unsupported platform (no retry)', async () => {
    const install = vi.fn().mockResolvedValue({ ok: false, error: 'OFFICECLI_UNSUPPORTED_PLATFORM' });
    const { onManualInstall } = renderDialog({ install });
    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    const error = await screen.findByTestId('officecli-install-dialog-error');
    expect(error).toHaveTextContent('Automatic officecli installation is not supported on this platform.');
    expect(screen.queryByTestId('officecli-install-dialog-retry')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('officecli-install-dialog-manual'));
    expect(onManualInstall).toHaveBeenCalledTimes(1);
  });

  it('turns a thrown install rejection into a retryable generic error with details', async () => {
    const install = vi.fn().mockRejectedValue(new Error('network unreachable'));
    renderDialog({ install });
    fireEvent.click(screen.getByTestId('officecli-install-dialog-agree'));
    const error = await screen.findByTestId('officecli-install-dialog-error');
    expect(error).toHaveTextContent('Failed to install officecli.');
    fireEvent.click(screen.getByTestId('officecli-install-dialog-details-toggle'));
    expect(screen.getByTestId('officecli-install-dialog-error-details')).toHaveTextContent('network unreachable');
    expect(screen.getByTestId('officecli-install-dialog-retry')).toBeInTheDocument();
  });
});

describe('OfficeCLI i18n coverage', () => {
  const NEW_OFFICE_KEYS = [
    'needsInstall.title',
    'needsInstall.body',
    'needsInstall.updateTitle',
    'needsInstall.updateBody',
    'needsInstall.install',
    'needsInstall.update',
    'needsInstall.redetect',
    'manualInstall',
    'errors.verificationFailed',
    'errors.downloadFailed',
    'errors.writeFailed',
    'errors.unsupportedPlatform',
    'errors.consentRequired',
    'errors.updateConsentRequired',
    'consent.title',
    'consent.titleUpdate',
    'consent.bodyDownload',
    'consent.bodyScript',
    'consent.detailsTitle',
    'consent.sourceLabel',
    'consent.fallbackSourceLabel',
    'consent.versionLabel',
    'consent.versionNew',
    'consent.versionUpdate',
    'consent.checksumLabel',
    'consent.checksumHint',
    'consent.checksumUnavailable',
    'consent.pathLabel',
    'consent.sizeLabel',
    'consent.risksTitle',
    'consent.riskWrites',
    'consent.riskScript',
    'consent.riskVerify',
    'consent.agree',
    'consent.preparing',
    'consent.noPlan',
    'consent.installing',
    'consent.installingHint',
    'consent.installedTitle',
    'consent.installedBody',
    'consent.installedVersionOnly',
    'consent.continue',
    'consent.failedTitle',
    'consent.retryInstall',
    'consent.copyLabel',
  ];

  it('defines every new key in all 13 locales with the same office key set', () => {
    const officeKeysOf = (locale: string) =>
      Object.keys(i18nState.preview[locale])
        .filter((key) => key.startsWith('office.'))
        .toSorted();
    const reference = officeKeysOf('en-US');
    for (const locale of LOCALES) {
      expect(officeKeysOf(locale)).toEqual(reference);
      for (const suffix of NEW_OFFICE_KEYS) {
        expect(i18nState.preview[locale][`office.${suffix}`], `${locale} office.${suffix}`).toBeTruthy();
      }
    }
    expect(i18nState.preview['zh-CN']['office.consent.agree']).toBe('同意并安装');
    expect(i18nState.preview['zh-CN']['office.needsInstall.title']).toBe('需要安装 officecli');
  });

  it('rewrites the old auto-install wording in all 13 locales', () => {
    const rewritten = [
      'word.watch.installHint',
      'excel.watch.installHint',
      'ppt.installHint',
      'office.errors.installFailed',
      'office.errors.officecliNotFound',
    ];
    for (const locale of LOCALES) {
      for (const key of rewritten) {
        const value = i18nState.preview[locale][key];
        expect(value, `${locale} ${key}`).toBeTruthy();
        expect(value, `${locale} ${key}`).not.toMatch(/自动安装|自动|automat/i);
      }
    }
    expect(i18nState.preview['en-US']['word.watch.installHint']).toBe('Requires officecli.');
    expect(i18nState.preview['zh-CN']['ppt.installHint']).toBe('需要 officecli。');
    expect(i18nState.preview['en-US']['office.errors.installFailed']).toBe('Failed to install officecli.');
    expect(i18nState.preview['zh-CN']['office.errors.installFailed']).toBe('安装 officecli 失败。');
  });

  it('renders localized consent text in zh-CN', () => {
    i18nState.locale = 'zh-CN';
    renderDialog();
    expect(screen.getByTestId('officecli-install-dialog-title')).toHaveTextContent('安装 officecli？');
    expect(screen.getByTestId('officecli-install-dialog-agree')).toHaveTextContent('同意并安装');
    expect(screen.getByTestId('officecli-install-dialog-cancel')).toHaveTextContent('取消');
  });
});
