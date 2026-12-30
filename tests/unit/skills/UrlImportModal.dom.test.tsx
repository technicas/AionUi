import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { SkillImportUrlResponse } from '@/renderer/pages/settings/SkillsSettings/skillMarket/skillMarketTypes';

const { importSkillFromUrlMock } = vi.hoisted(() => ({
  importSkillFromUrlMock: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (!params) return key;
      const entries = Object.entries(params).filter(([k]) => k !== 'defaultValue');
      return entries.length ? `${key}(${entries.map(([k, v]) => `${k}=${v}`).join(',')})` : key;
    },
    i18n: { language: 'en' },
  }),
}));
vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      importSkillFromUrl: { invoke: (...args: unknown[]) => importSkillFromUrlMock(...args) },
    },
  },
}));
vi.mock('@/renderer/components/base/AionModal', () => ({
  default: ({
    visible,
    children,
    onCancel,
    header,
    maskClosable,
    escToExit,
  }: {
    visible?: boolean;
    children?: React.ReactNode;
    onCancel?: () => void;
    header?: { title?: React.ReactNode; showClose?: boolean };
    maskClosable?: boolean;
    escToExit?: boolean;
  }) =>
    visible ? (
      <div
        data-testid='mock-aion-modal'
        data-mask-closable={String(maskClosable)}
        data-esc-to-exit={String(escToExit)}
        data-show-close={String(header?.showClose)}
      >
        <h3>{header?.title}</h3>
        <button type='button' data-testid='mock-modal-close' onClick={onCancel}>
          close
        </button>
        {children}
      </div>
    ) : null,
}));

import UrlImportModal from '@/renderer/pages/settings/SkillsSettings/skillMarket/UrlImportModal';

const defaultProps = () => ({
  visible: true,
  onCancel: vi.fn(),
  onImported: vi.fn(),
  onViewSkill: vi.fn(),
});

const getInput = () => screen.getByTestId('url-import-input') as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  importSkillFromUrlMock.mockReset();
  importSkillFromUrlMock.mockResolvedValue({
    skill_name: 'demo-skill',
    skill_names: ['demo-skill'],
    skills: [{ name: 'demo-skill', has_scripts: false }],
  } satisfies SkillImportUrlResponse);
});

afterEach(cleanup);

describe('UrlImportModal', () => {
  it('renders the form with the persistent third-party warning, helper hint and disabled submit when empty', () => {
    render(<UrlImportModal {...defaultProps()} />);
    expect(screen.getByText('settings.skillsHub.urlImportTitle')).toBeInTheDocument();
    expect(screen.getByTestId('url-import-modal')).toHaveTextContent('settings.skillsHub.urlImportDescription');
    expect(screen.getByTestId('url-import-modal')).toHaveTextContent('settings.skillsHub.thirdPartyWarning');
    expect(screen.getByText('settings.skillsHub.urlImportOverwriteHint')).toBeInTheDocument();
    expect(screen.getByTestId('btn-url-import-submit')).toBeDisabled();
    expect(screen.getByTestId('btn-url-import-submit')).toHaveTextContent('settings.skillsHub.urlImportAction');
    expect(screen.getByTestId('mock-aion-modal')).toHaveAttribute('data-show-close', 'true');
  });

  it('validates on blur (not while typing), shows role=alert field errors and disables submit', () => {
    render(<UrlImportModal {...defaultProps()} />);
    const input = getInput();
    fireEvent.change(input, { target: { value: 'http://example.com/skill.zip' } });
    expect(screen.queryByTestId('url-import-field-error')).toBeNull();
    expect(screen.getByTestId('btn-url-import-submit')).toBeEnabled();

    fireEvent.blur(input);
    const error = screen.getByTestId('url-import-field-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(error).toHaveTextContent('settings.skillsHub.urlImportErrorHttps');
    expect(screen.queryByText('settings.skillsHub.urlImportOverwriteHint')).toBeNull();
    expect(screen.getByTestId('btn-url-import-submit')).toBeDisabled();

    // Editing clears the field error (input is not interrupted).
    fireEvent.change(input, { target: { value: 'https://192.168.1.1/x.zip' } });
    expect(screen.queryByTestId('url-import-field-error')).toBeNull();
    fireEvent.blur(input);
    expect(screen.getByTestId('url-import-field-error')).toHaveTextContent(
      'settings.skillsHub.urlImportErrorPrivateHost'
    );

    fireEvent.change(input, { target: { value: 'https://github.com/owner/repo/tree/main/skills/pdf' } });
    fireEvent.blur(input);
    expect(screen.getByTestId('url-import-field-error')).toHaveTextContent(
      'settings.skillsHub.urlImportErrorUnsupportedUrl'
    );

    fireEvent.change(input, { target: { value: 'https://user:pass@github.com/a/b' } });
    fireEvent.blur(input);
    expect(screen.getByTestId('url-import-field-error')).toHaveTextContent('settings.skillsHub.urlImportErrorInvalid');
  });

  it('shows importing state with locked close/cancel/input and resolves to the single-skill success panel', async () => {
    let resolveImport: (value: SkillImportUrlResponse) => void = () => {};
    importSkillFromUrlMock.mockImplementationOnce(
      () =>
        new Promise<SkillImportUrlResponse>((resolve) => {
          resolveImport = resolve;
        })
    );
    const props = defaultProps();
    render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://github.com/owner/repo' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));

    expect(importSkillFromUrlMock).toHaveBeenCalledWith({ url: 'https://github.com/owner/repo' });
    const submit = screen.getByTestId('btn-url-import-submit');
    expect(submit).toHaveTextContent('settings.skillsHub.urlImportImporting');
    expect(submit).toBeDisabled();
    expect(screen.getByTestId('url-import-modal')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('mock-aion-modal')).toHaveAttribute('data-show-close', 'false');
    expect(screen.getByTestId('mock-aion-modal')).toHaveAttribute('data-mask-closable', 'false');
    expect(screen.getByTestId('mock-aion-modal')).toHaveAttribute('data-esc-to-exit', 'false');
    expect(getInput()).toBeDisabled();
    expect(screen.getByTestId('btn-url-import-cancel')).toBeDisabled();

    // Close attempts are ignored while the synchronous import is in flight.
    fireEvent.click(screen.getByTestId('mock-modal-close'));
    expect(props.onCancel).not.toHaveBeenCalled();

    await act(async () => {
      resolveImport({
        skill_name: 'demo-skill',
        skill_names: ['demo-skill'],
        skills: [{ name: 'demo-skill', has_scripts: true }],
      });
    });

    expect(screen.getByTestId('url-import-success-title')).toHaveTextContent(
      'settings.skillsHub.urlImportSuccessTitle(name=demo-skill)'
    );
    expect(screen.getByTestId('url-import-success-scripts')).toHaveTextContent(
      'settings.skillsHub.marketScriptBadgeTitle'
    );
    expect(screen.getByTestId('url-import-modal')).toHaveTextContent('settings.skillsHub.urlImportSuccessNote');
    expect(props.onImported).toHaveBeenCalledWith(['demo-skill']);

    fireEvent.click(screen.getByTestId('btn-url-import-view-detail'));
    expect(props.onViewSkill).toHaveBeenCalledWith('demo-skill');

    fireEvent.click(screen.getByTestId('btn-url-import-done'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it('multi-skill success uses importSuccessDetailed and offers only Done', async () => {
    importSkillFromUrlMock.mockResolvedValueOnce({
      skill_name: 'pdf',
      skill_names: ['pdf', 'officecli-docx'],
      skills: [
        { name: 'pdf', has_scripts: false },
        { name: 'officecli-docx', has_scripts: false },
      ],
    } satisfies SkillImportUrlResponse);
    const props = defaultProps();
    render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://github.com/owner/repo' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('url-import-success-title')).toHaveTextContent(
        'settings.skillsHub.importSuccessDetailed(count=2,names=pdf, officecli-docx)'
      )
    );
    expect(props.onImported).toHaveBeenCalledWith(['pdf', 'officecli-docx']);
    expect(screen.queryByTestId('btn-url-import-view-detail')).toBeNull();
    expect(screen.getByTestId('btn-url-import-done')).toBeInTheDocument();
  });

  it('keeps the form on failure, shows the inline error with 413 details, and retries the same URL', async () => {
    importSkillFromUrlMock
      .mockRejectedValueOnce(
        new BackendHttpError({
          method: 'POST',
          path: '/api/skills/import-url',
          status: 413,
          body: {
            code: 'SKILL_IMPORT_URL_TOO_LARGE',
            error: 'Skill download exceeds the size limit.',
            details: { actual_bytes: 2 * 1024 * 1024, limit_bytes: 1024 * 1024 },
          },
        })
      )
      .mockResolvedValueOnce({
        skill_name: 'demo-skill',
        skill_names: ['demo-skill'],
        skills: [{ name: 'demo-skill', has_scripts: false }],
      } satisfies SkillImportUrlResponse);
    const props = defaultProps();
    render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: '  https://example.com/big.zip  ' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));

    const errorBox = await screen.findByTestId('url-import-error-box');
    expect(errorBox).toHaveAttribute('role', 'alert');
    expect(errorBox).toHaveTextContent('settings.skillsHub.urlImportErrorTooLarge');
    expect(screen.getByTestId('url-import-error-detail')).toHaveTextContent('2.0 MB / 1.0 MB');
    expect(screen.queryByTestId('url-import-success')).toBeNull();
    expect(getInput()).toHaveValue('  https://example.com/big.zip  ');
    expect(props.onImported).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('btn-url-import-retry'));
    await waitFor(() => expect(importSkillFromUrlMock).toHaveBeenCalledTimes(2));
    expect(importSkillFromUrlMock).toHaveBeenNthCalledWith(2, { url: 'https://example.com/big.zip' });
    expect(await screen.findByTestId('url-import-success')).toBeInTheDocument();
  });

  it('clears the inline submit error when the URL is edited and allows a fresh submit', async () => {
    importSkillFromUrlMock
      .mockRejectedValueOnce(
        new BackendHttpError({
          method: 'POST',
          path: '/api/skills/import-url',
          status: 502,
          body: { code: 'SKILL_IMPORT_URL_FETCH_FAILED', error: 'fetch failed' },
        })
      )
      .mockResolvedValueOnce({
        skill_name: 'other-skill',
        skill_names: ['other-skill'],
        skills: [{ name: 'other-skill', has_scripts: false }],
      } satisfies SkillImportUrlResponse);
    const props = defaultProps();
    render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://example.com/big.zip' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));

    expect(await screen.findByTestId('url-import-error-box')).toBeInTheDocument();
    // Editing the URL dismisses the stale submit error (P5-1760 ④).
    fireEvent.change(getInput(), { target: { value: 'https://example.com/other.zip' } });
    expect(screen.queryByTestId('url-import-error-box')).toBeNull();

    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    expect(await screen.findByTestId('url-import-success')).toBeInTheDocument();
    expect(importSkillFromUrlMock).toHaveBeenNthCalledWith(2, { url: 'https://example.com/other.zip' });
  });

  it('maps shared import errors (disallowed file type detail, timeout, unknown fallback)', async () => {
    importSkillFromUrlMock.mockRejectedValueOnce(
      new BackendHttpError({
        method: 'POST',
        path: '/api/skills/import-url',
        status: 400,
        body: { code: 'SKILL_IMPORT_DISALLOWED_FILE_TYPE', error: 'bad', details: { error_path: 'bin/tool.exe' } },
      })
    );
    const props = defaultProps();
    const { unmount } = render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://example.com/skill.zip' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    expect(await screen.findByTestId('url-import-error-box')).toHaveTextContent(
      'settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE'
    );
    expect(screen.getByTestId('url-import-error-detail')).toHaveTextContent('bin/tool.exe');
    unmount();

    importSkillFromUrlMock.mockRejectedValueOnce(
      new BackendHttpError({
        method: 'POST',
        path: '/api/skills/import-url',
        status: 504,
        body: { code: 'SKILL_IMPORT_URL_TIMEOUT', error: 'timeout' },
      })
    );
    render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://example.com/skill.zip' } });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    expect(await screen.findByTestId('url-import-error-box')).toHaveTextContent(
      'settings.skillsHub.urlImportErrorTimeout'
    );
  });

  it('resets all state when reopened (visible false → true)', () => {
    const props = defaultProps();
    const { rerender } = render(<UrlImportModal {...props} />);
    fireEvent.change(getInput(), { target: { value: 'https://github.com/owner/repo' } });
    fireEvent.blur(getInput());
    fireEvent.click(screen.getByTestId('btn-url-import-cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);

    rerender(<UrlImportModal {...props} visible={false} />);
    rerender(<UrlImportModal {...props} visible={true} />);
    expect(getInput()).toHaveValue('');
    expect(screen.queryByTestId('url-import-field-error')).toBeNull();
    expect(screen.getByTestId('btn-url-import-submit')).toBeDisabled();
  });
});
