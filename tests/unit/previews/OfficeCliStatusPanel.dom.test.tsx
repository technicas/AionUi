/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const i18nState = vi.hoisted(() => ({
  locale: 'en-US',
  preview: {} as Record<string, Record<string, string>>,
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
      if (moduleName === 'common') {
        return options?.defaultValue ?? key;
      }
      const field = rest.join('.');
      const template = i18nState.preview[i18nState.locale]?.[field] ?? i18nState.preview['en-US']?.[field] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import {
  OfficeCliErrorPage,
  OfficeCliNeedsInstallPanel,
} from '@/renderer/pages/conversation/Preview/components/viewers/OfficeCliStatusPanel';
import { OFFICECLI_SERVER_INSTALL_COMMAND } from '@/renderer/pages/conversation/Preview/components/viewers/officecliInstall';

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
  i18nState.preview[locale] = flatten(preview);
}

beforeEach(() => {
  i18nState.locale = 'en-US';
});

afterEach(() => {
  cleanup();
});

describe('OfficeCliNeedsInstallPanel', () => {
  it('renders the install variant with install / manual / re-check actions', () => {
    const onInstall = vi.fn();
    const onManualInstall = vi.fn();
    const onRedetect = vi.fn();
    render(
      <OfficeCliNeedsInstallPanel
        variant='install'
        plan={null}
        onInstall={onInstall}
        onManualInstall={onManualInstall}
        onRedetect={onRedetect}
      />
    );
    expect(screen.getByTestId('officecli-needs-install')).toHaveAttribute('data-variant', 'install');
    expect(screen.getByTestId('officecli-needs-install-title')).toHaveTextContent('officecli is required');
    expect(screen.getByTestId('officecli-needs-install')).toHaveTextContent(
      'AionUi does not download or run remote install scripts automatically.'
    );
    fireEvent.click(screen.getByTestId('officecli-needs-install-action'));
    fireEvent.click(screen.getByTestId('officecli-needs-install-manual'));
    fireEvent.click(screen.getByTestId('officecli-needs-install-redetect'));
    expect(onInstall).toHaveBeenCalledTimes(1);
    expect(onManualInstall).toHaveBeenCalledTimes(1);
    expect(onRedetect).toHaveBeenCalledTimes(1);
  });

  it('renders the update variant with current/target versions', () => {
    render(
      <OfficeCliNeedsInstallPanel
        variant='update'
        plan={{
          reason: 'update',
          current_version: '0.9.1',
          target_version: '1.0.165',
          source_url: 'https://e.test/a.zip',
          sha256: 'a'.repeat(64),
        }}
        onInstall={vi.fn()}
        onManualInstall={vi.fn()}
        onRedetect={vi.fn()}
      />
    );
    expect(screen.getByTestId('officecli-needs-install')).toHaveAttribute('data-variant', 'update');
    expect(screen.getByTestId('officecli-needs-install-title')).toHaveTextContent(
      'A new officecli version is available'
    );
    expect(screen.getByTestId('officecli-needs-install')).toHaveTextContent(
      'Current version v0.9.1, latest version v1.0.165.'
    );
    expect(screen.getByTestId('officecli-needs-install-action')).toHaveTextContent('Update officecli…');
  });
});

describe('OfficeCliErrorPage', () => {
  it('renders the desktop install-error variant with retry install, manual link and collapsible details', () => {
    const onRetryInstall = vi.fn();
    const onManualInstall = vi.fn();
    render(
      <OfficeCliErrorPage
        variant='install-error'
        message='Package verification failed; installation was aborted. The existing version was not modified.'
        details='sha256 mismatch: expected aaa'
        showRetryInstall
        showManualLink
        showServerInstallGuide={false}
        showRetry={false}
        onRetryInstall={onRetryInstall}
        onManualInstall={onManualInstall}
      />
    );
    expect(screen.getByTestId('officecli-status-error')).toHaveAttribute('data-variant', 'install-error');
    expect(screen.getByTestId('officecli-status-error-icon')).toBeInTheDocument();
    expect(screen.getByTestId('officecli-status-error-message')).toHaveTextContent('existing version was not modified');
    expect(screen.queryByTestId('officecli-status-details')).not.toBeInTheDocument();
    const toggle = screen.getByTestId('officecli-status-details-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByTestId('officecli-status-details')).toHaveTextContent('sha256 mismatch: expected aaa');
    fireEvent.click(screen.getByTestId('officecli-status-retry-install'));
    fireEvent.click(screen.getByTestId('officecli-status-manual'));
    expect(onRetryInstall).toHaveBeenCalledTimes(1);
    expect(onManualInstall).toHaveBeenCalledTimes(1);
  });

  it('omits the retry install action for unsupported platforms', () => {
    render(
      <OfficeCliErrorPage
        variant='install-error'
        message='Automatic officecli installation is not supported on this platform.'
        showRetryInstall={false}
        showManualLink
        showServerInstallGuide={false}
        showRetry={false}
        onRetryInstall={vi.fn()}
        onManualInstall={vi.fn()}
      />
    );
    expect(screen.queryByTestId('officecli-status-retry-install')).not.toBeInTheDocument();
    expect(screen.getByTestId('officecli-status-manual')).toBeInTheDocument();
  });

  it('renders the web server-guide variant with the copyable command and retry, without local install actions', () => {
    const onRetry = vi.fn();
    render(
      <OfficeCliErrorPage
        variant='server-guide'
        message='officecli is not installed. Office documents cannot be previewed.'
        showRetryInstall={false}
        showManualLink={false}
        showServerInstallGuide
        showRetry
        onRetry={onRetry}
      />
    );
    expect(screen.getByTestId('officecli-status-error')).toHaveAttribute('data-variant', 'server-guide');
    expect(screen.getByTestId('officecli-server-guide')).toHaveTextContent('AionUi is running on a server.');
    expect(screen.getByTestId('officecli-server-guide')).toHaveTextContent(OFFICECLI_SERVER_INSTALL_COMMAND);
    expect(screen.getByTestId('officecli-server-guide')).toHaveTextContent('libicu-dev');
    expect(screen.queryByTestId('officecli-status-retry-install')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officecli-status-manual')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('officecli-status-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders the generic error variant with optional hint and retry only when allowed', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <OfficeCliErrorPage
        variant='error'
        message='Preview service started but did not become ready in time. Retry.'
        hint='Requires officecli.'
        showRetryInstall={false}
        showManualLink={false}
        showServerInstallGuide={false}
        showRetry
        onRetry={onRetry}
      />
    );
    expect(screen.getByTestId('officecli-status-error')).toHaveAttribute('data-variant', 'error');
    expect(screen.getByTestId('officecli-status-error')).toHaveTextContent('Requires officecli.');
    fireEvent.click(screen.getByTestId('officecli-status-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <OfficeCliErrorPage
        variant='error'
        message='This file is outside the current project sandbox.'
        showRetryInstall={false}
        showManualLink={false}
        showServerInstallGuide={false}
        showRetry={false}
      />
    );
    expect(screen.queryByTestId('officecli-status-retry')).not.toBeInTheDocument();
    expect(screen.queryByTestId('officecli-status-error-icon')).not.toBeInTheDocument();
  });
});
