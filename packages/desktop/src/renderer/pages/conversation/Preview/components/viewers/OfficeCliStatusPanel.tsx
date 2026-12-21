/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-125 presentational status panels for OfficeWatchViewer. Extracted as pure
 * components (no watch effects / IPC) so they can be DOM-tested directly.
 */

import type { OfficecliInstallPlan } from '@/common/types/office/preview';
import { Button } from '@arco-design/web-react';
import { Caution, Download } from '@icon-park/react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OFFICECLI_SERVER_INSTALL_COMMAND, type OfficeWatchErrorCode } from './officecliInstall';

export type OfficeCliNeedsInstallPanelProps = {
  variant: 'install' | 'update';
  plan?: OfficecliInstallPlan | null;
  onInstall: () => void;
  onManualInstall: () => void;
  onRedetect: () => void;
};

export const OfficeCliNeedsInstallPanel: React.FC<OfficeCliNeedsInstallPanelProps> = ({
  variant,
  plan,
  onInstall,
  onManualInstall,
  onRedetect,
}) => {
  const { t } = useTranslation();
  const update = variant === 'update';
  const current = plan?.current_version ?? '';
  const target = plan?.target_version ?? '';
  return (
    <div className='h-full w-full flex items-center justify-center bg-1'>
      <div className='text-center max-w-400px px-16px' data-testid='officecli-needs-install' data-variant={variant}>
        <Download theme='outline' size={32} className='mb-8px text-primary' fill='currentColor' aria-hidden='true' />
        <h3 className='m-0 text-16px font-600 text-t-primary' data-testid='officecli-needs-install-title'>
          {update ? t('preview.office.needsInstall.updateTitle') : t('preview.office.needsInstall.title')}
        </h3>
        <div className='text-13px text-t-secondary mt-8px mb-16px'>
          {update && (current || target)
            ? t('preview.office.needsInstall.updateBody', { current, target })
            : t('preview.office.needsInstall.body')}
        </div>
        <div className='flex flex-wrap justify-center gap-8px'>
          <Button type='primary' size='small' onClick={onInstall} data-testid='officecli-needs-install-action'>
            {update ? t('preview.office.needsInstall.update') : t('preview.office.needsInstall.install')}
          </Button>
          <Button type='text' size='small' onClick={onManualInstall} data-testid='officecli-needs-install-manual'>
            {t('preview.office.manualInstall')}
          </Button>
          <Button type='text' size='small' onClick={onRedetect} data-testid='officecli-needs-install-redetect'>
            {t('preview.office.needsInstall.redetect')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export type OfficeCliErrorPageProps = {
  variant: 'install-error' | 'server-guide' | 'error';
  message: string;
  code?: OfficeWatchErrorCode;
  details?: string;
  /** Generic fallback hint shown under the title when no code was recognized. */
  hint?: string;
  showRetryInstall: boolean;
  showManualLink: boolean;
  showServerInstallGuide: boolean;
  showRetry: boolean;
  onRetryInstall?: () => void;
  onManualInstall?: () => void;
  onRetry?: () => void;
};

export const OfficeCliErrorPage: React.FC<OfficeCliErrorPageProps> = ({
  variant,
  message,
  details,
  hint,
  showRetryInstall,
  showManualLink,
  showServerInstallGuide,
  showRetry,
  onRetryInstall,
  onManualInstall,
  onRetry,
}) => {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <div className='h-full w-full flex items-center justify-center bg-1'>
      <div className='text-center max-w-400px px-16px' data-testid='officecli-status-error' data-variant={variant}>
        {variant === 'install-error' ? (
          <Caution
            theme='outline'
            size={32}
            className='mb-8px text-danger'
            fill='currentColor'
            aria-hidden='true'
            data-testid='officecli-status-error-icon'
          />
        ) : null}
        <div className='text-16px text-danger mb-8px' data-testid='officecli-status-error-message'>
          {message}
        </div>
        {variant === 'error' && hint ? <div className='text-12px text-t-secondary mb-12px'>{hint}</div> : null}
        {details ? (
          <div className='mb-12px'>
            <button
              type='button'
              className='text-12px text-primary underline cursor-pointer bg-transparent border-none p-0'
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((open) => !open)}
              data-testid='officecli-status-details-toggle'
            >
              {t('common.error_details', { defaultValue: 'Error Details' })}
            </button>
            {detailsOpen ? (
              <pre
                className='text-start mt-8px mb-0 p-8px rd-8px bg-2 text-11px text-t-secondary font-mono whitespace-pre-wrap break-words'
                data-testid='officecli-status-details'
              >
                {details}
              </pre>
            ) : null}
          </div>
        ) : null}
        {showServerInstallGuide ? (
          <div className='text-start mb-12px' data-testid='officecli-server-guide'>
            <div className='text-12px text-t-secondary mb-8px'>{t('preview.office.serverInstall.hint')}</div>
            <code className='block select-all rounded-8px bg-2 px-10px py-8px text-12px text-t-primary'>
              {OFFICECLI_SERVER_INSTALL_COMMAND}
            </code>
            <div className='text-12px text-t-secondary mt-8px'>{t('preview.office.serverInstall.icuNote')}</div>
          </div>
        ) : null}
        {!showServerInstallGuide && (showRetryInstall || showManualLink || showRetry) ? (
          <div className='flex flex-wrap justify-center gap-8px'>
            {showRetryInstall && onRetryInstall ? (
              <Button size='small' type='primary' onClick={onRetryInstall} data-testid='officecli-status-retry-install'>
                {t('preview.office.consent.retryInstall')}
              </Button>
            ) : null}
            {showManualLink && onManualInstall ? (
              <Button size='small' type='text' onClick={onManualInstall} data-testid='officecli-status-manual'>
                {t('preview.office.manualInstall')}
              </Button>
            ) : null}
            {showRetry && onRetry ? (
              <Button size='small' type='primary' onClick={onRetry} data-testid='officecli-status-retry'>
                {t('common.retry', { defaultValue: 'Retry' })}
              </Button>
            ) : null}
          </div>
        ) : null}
        {showServerInstallGuide && showRetry && onRetry ? (
          <div className='flex justify-center'>
            <Button size='small' type='primary' onClick={onRetry} data-testid='officecli-status-retry'>
              {t('common.retry', { defaultValue: 'Retry' })}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
