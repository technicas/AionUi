/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Button, Tooltip } from '@arco-design/web-react';
import { Copy, Refresh } from '@icon-park/react';
import React, { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuthQrState } from './useAuthQrState';

const QRCodeSVGLazy = React.lazy(async () => {
  const mod = await import('qrcode.react');
  return { default: mod.QRCodeSVG };
});

type AuthQrSectionProps = {
  qr: AuthQrState;
  onCopy: (text: string) => void;
  /** Render the leading divider (used when embedded in the desktop WebUI card). */
  divider?: boolean;
};

const AuthQrSection: React.FC<AuthQrSectionProps> = ({ qr, onCopy, divider = false }) => {
  const { t } = useTranslation();

  return (
    <>
      {divider && <div className='border-t border-line my-12px' />}
      <div className='text-14px font-500 mb-4px text-t-primary'>{t('settings.webui.qrLogin')}</div>
      <div className='text-12px text-t-tertiary mb-12px'>{t('settings.webui.qrAuthHint')}</div>

      {qr.phase === 'idle' && (
        <div className='flex justify-center'>
          <Button type='primary' size='small' data-testid='webui-qr-generate' onClick={qr.openConfirm}>
            {t('settings.webui.qrGenerate')}
          </Button>
        </div>
      )}

      {qr.phase === 'generated' && qr.qrUrl && (
        <div className='flex flex-col items-center gap-12px'>
          <div
            className='p-12px bg-fill-1 border border-line rd-10px'
            role='img'
            aria-label={t('settings.webui.qrLoginTitle')}
            aria-describedby='webui-qr-validity-hint'
          >
            <div className='p-8px bg-white rd-8px'>
              <Suspense
                fallback={
                  <div className='w-140px h-140px flex items-center justify-center'>
                    <span className='text-14px text-t-tertiary'>{t('common.loading')}</span>
                  </div>
                }
              >
                <QRCodeSVGLazy value={qr.qrUrl} size={140} level='M' />
              </Suspense>
            </div>
          </div>

          <div className='inline-flex items-center gap-6px max-w-full rd-100px border border-line bg-fill-1 px-10px py-4px'>
            <span className='font-mono text-12px text-t-secondary truncate max-w-260px' dir='ltr' title={qr.qrUrl}>
              {qr.qrUrl}
            </span>
            <Tooltip content={t('settings.webui.copyQrLink')}>
              <Button
                type='text'
                size='mini'
                className='rd-100px !px-6px inline-flex items-center !h-24px'
                aria-label={t('settings.webui.copyQrLink')}
                onClick={() => onCopy(qr.qrUrl ?? '')}
              >
                <Copy size={14} />
              </Button>
            </Tooltip>
          </div>

          <div className='flex items-center gap-8px'>
            <span
              className='text-12px text-t-tertiary font-mono'
              style={{ fontVariantNumeric: 'tabular-nums' }}
              aria-live='off'
              data-testid='webui-qr-countdown'
            >
              {t('settings.webui.qrExpiresIn', { time: qr.remainingText })}
            </span>
            <Tooltip content={t('settings.webui.refreshQr')}>
              <Button
                type='text'
                size='mini'
                className='rd-100px !px-6px inline-flex items-center !h-24px'
                aria-label={t('settings.webui.refreshQr')}
                onClick={qr.openConfirm}
              >
                <Refresh size={14} />
              </Button>
            </Tooltip>
          </div>

          <div id='webui-qr-validity-hint' className='text-12px text-t-tertiary'>
            {t('settings.webui.qrAuthValidityHint')}
          </div>
        </div>
      )}

      {qr.phase === 'expired' && (
        <div className='flex justify-center'>
          <div
            role='status'
            className='p-12px bg-fill-1 border border-line rd-10px w-164px min-h-164px flex flex-col items-center justify-center gap-8px text-center'
          >
            <div className='text-14px text-t-secondary'>{t('settings.webui.qrExpired')}</div>
            <div className='text-12px text-t-tertiary'>{t('settings.webui.qrExpiredDesc')}</div>
            <Button type='primary' size='small' onClick={qr.openConfirm}>
              {t('settings.webui.qrRegenerate')}
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default AuthQrSection;
