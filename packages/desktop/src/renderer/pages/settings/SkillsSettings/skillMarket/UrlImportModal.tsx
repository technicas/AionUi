/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { getSkillUrlImportErrorMessage, type SkillUrlImportErrorInfo } from '../skillImportMessages';
import AionModal from '@/renderer/components/base/AionModal';
import { Button, Input } from '@arco-design/web-react';
import type { RefInputType } from '@arco-design/web-react/es/Input/interface';
import { Caution, CheckOne, Link } from '@icon-park/react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getImportedSkillUrlNames, validateSkillImportUrl, type SkillImportUrlErrorKey } from './skillMarketLogic';
import type { SkillImportUrlResponse } from './skillMarketTypes';

export type UrlImportModalProps = {
  visible: boolean;
  onCancel: () => void;
  /** Called once a successful import response arrives (refresh skills + market, clear search). */
  onImported: (names: string[]) => void | Promise<void>;
  /** Open the single imported skill's detail page (the parent closes the modal). */
  onViewSkill: (name: string) => void;
};

/**
 * REQ-056 "Import from URL" modal (design §3): form → importing → success,
 * with request failures shown inline (form stays editable and retry replays
 * the same URL). Server-side failures never close the dialog or raise a global
 * toast. Closing / mask / Esc are locked while the synchronous HTTP import is
 * in flight; reopening resets all state.
 */
const UrlImportModal: React.FC<UrlImportModalProps> = ({ visible, onCancel, onImported, onViewSkill }) => {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [fieldError, setFieldError] = useState<SkillImportUrlErrorKey | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<SkillImportUrlResponse | null>(null);
  const [submitError, setSubmitError] = useState<SkillUrlImportErrorInfo | null>(null);
  const [lastSubmittedUrl, setLastSubmittedUrl] = useState('');
  const importingRef = useRef(false);
  const wasVisibleRef = useRef(false);
  const inputRef = useRef<RefInputType | null>(null);

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setUrl('');
      setFieldError(null);
      setImporting(false);
      setSubmitError(null);
      setResult(null);
      setLastSubmittedUrl('');
      importingRef.current = false;
      requestAnimationFrame(() => inputRef.current?.focus?.());
    }
    wasVisibleRef.current = visible;
  }, [visible]);

  const handleChange = useCallback((value: string) => {
    setUrl(value);
    setFieldError((prev) => (prev ? null : prev));
    // Editing the URL dismisses a stale submit error (P5-1760 ④).
    setSubmitError((prev) => (prev ? null : prev));
  }, []);

  const handleBlur = useCallback(() => {
    if (importingRef.current) return;
    const validation = validateSkillImportUrl(url);
    setFieldError(validation.status === 'invalid' ? validation.errorKey : null);
  }, [url]);

  const submit = useCallback(
    async (rawUrl?: string) => {
      if (importingRef.current) return;
      const candidate = rawUrl ?? url;
      const validation = validateSkillImportUrl(candidate);
      if (validation.status === 'empty') return;
      if (validation.status === 'invalid') {
        setFieldError(validation.errorKey);
        return;
      }
      setFieldError(null);
      setSubmitError(null);
      setLastSubmittedUrl(validation.url);
      importingRef.current = true;
      setImporting(true);
      try {
        const response = await ipcBridge.fs.importSkillFromUrl.invoke({ url: validation.url });
        setResult(response ?? {});
        const names = getImportedSkillUrlNames(response ?? {});
        void onImported(names);
      } catch (error) {
        setSubmitError(getSkillUrlImportErrorMessage(error, t));
      } finally {
        importingRef.current = false;
        setImporting(false);
      }
    },
    [onImported, t, url]
  );

  const handleCancel = useCallback(() => {
    if (importingRef.current) return;
    onCancel();
  }, [onCancel]);

  const names = result ? getImportedSkillUrlNames(result) : [];
  const isSingleSuccess = names.length === 1;
  const hasScripts = result?.skills?.some((skill) => skill.has_scripts) ?? false;
  const canSubmit = url.trim().length > 0 && !fieldError && !importing;

  return (
    <AionModal
      variant='standard'
      header={{ title: t('settings.skillsHub.urlImportTitle'), showClose: !importing }}
      visible={visible}
      onCancel={handleCancel}
      footer={null}
      autoFocus={false}
      focusLock
      maskClosable={!importing}
      escToExit={!importing}
      style={{ width: 520, maxWidth: '96vw' }}
    >
      <div data-testid='url-import-modal' className='flex flex-col gap-12px' aria-busy={importing ? 'true' : undefined}>
        {result ? (
          <div data-testid='url-import-success' className='flex flex-col gap-12px'>
            <div className='flex items-start gap-12px'>
              <div className='flex h-40px w-40px shrink-0 items-center justify-center rounded-full bg-[rgba(var(--success-6),0.12)] text-[rgb(var(--success-6))]'>
                <CheckOne size={20} fill='currentColor' />
              </div>
              <div className='min-w-0 flex-1'>
                <div
                  className='break-words text-14px font-600 leading-relaxed text-t-primary'
                  title={names.join(', ')}
                  data-testid='url-import-success-title'
                >
                  {isSingleSuccess
                    ? t('settings.skillsHub.urlImportSuccessTitle', { name: names[0] })
                    : t('settings.skillsHub.importSuccessDetailed', {
                        count: names.length,
                        names: names.join(', '),
                      })}
                </div>
                {hasScripts ? (
                  <div
                    className='mt-6px text-12px leading-relaxed text-[rgb(var(--warning-6))]'
                    data-testid='url-import-success-scripts'
                  >
                    {t('settings.skillsHub.marketScriptBadgeTitle')}
                  </div>
                ) : null}
                <div className='mt-6px text-12px leading-relaxed text-t-secondary'>
                  {t('settings.skillsHub.urlImportSuccessNote')}
                </div>
              </div>
            </div>
            <div className='flex flex-wrap justify-end gap-8px'>
              {isSingleSuccess ? (
                <Button
                  type='primary'
                  size='small'
                  data-testid='btn-url-import-view-detail'
                  onClick={() => onViewSkill(names[0])}
                >
                  {t('settings.skillsHub.marketOpenDetails')}
                </Button>
              ) : null}
              <Button size='small' data-testid='btn-url-import-done' onClick={handleCancel}>
                {t('settings.skillsHub.urlImportDone')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {importing ? (
              <span className='sr-only' role='status' aria-live='polite'>
                {t('settings.skillsHub.urlImportImporting')}
              </span>
            ) : null}
            <p className='m-0 text-13px leading-relaxed text-t-secondary'>
              {t('settings.skillsHub.urlImportDescription')}
            </p>
            <div
              className='flex items-start gap-8px rounded-8px border border-[rgba(var(--warning-6),0.3)] bg-[rgba(var(--warning-6),0.08)] px-10px py-8px text-12px leading-relaxed text-t-secondary'
              role='status'
            >
              <Caution size={14} className='mt-1px shrink-0 text-[rgb(var(--warning-6))]' />
              <span>{t('settings.skillsHub.thirdPartyWarning')}</span>
            </div>
            <div>
              <Input
                ref={inputRef}
                value={url}
                onChange={handleChange}
                onBlur={handleBlur}
                onPressEnter={() => void submit()}
                allowClear={!importing}
                disabled={importing}
                status={fieldError ? 'error' : undefined}
                placeholder={t('settings.skillsHub.urlImportPlaceholder')}
                aria-label={t('settings.skillsHub.urlImportTitle')}
                aria-describedby={fieldError ? 'url-import-error' : 'url-import-helper'}
                data-testid='url-import-input'
                prefix={<Link size={14} className='text-t-tertiary' />}
                dir='ltr'
                inputMode='url'
                autoCapitalize='off'
                spellCheck={false}
              />
              {fieldError ? (
                <div
                  id='url-import-error'
                  role='alert'
                  className='mt-6px text-12px text-[rgb(var(--danger-6))]'
                  data-testid='url-import-field-error'
                >
                  {t(fieldError)}
                </div>
              ) : (
                <div id='url-import-helper' className='mt-6px text-12px text-t-tertiary'>
                  {t('settings.skillsHub.urlImportOverwriteHint')}
                </div>
              )}
            </div>
            {submitError ? (
              <div
                className='flex items-start gap-8px rounded-8px border border-[rgba(var(--danger-6),0.3)] bg-[rgba(var(--danger-6),0.08)] px-10px py-8px text-12px leading-relaxed text-t-secondary'
                role='alert'
                data-testid='url-import-error-box'
              >
                <Caution size={14} className='mt-1px shrink-0 text-[rgb(var(--danger-6))]' />
                <div className='min-w-0 flex-1'>
                  <div>{submitError.message}</div>
                  {submitError.detail ? (
                    <div className='mt-2px break-words text-12px text-t-tertiary' data-testid='url-import-error-detail'>
                      {submitError.detail}
                    </div>
                  ) : null}
                </div>
                <Button
                  size='mini'
                  type='text'
                  disabled={importing}
                  onClick={() => void submit(lastSubmittedUrl || url)}
                  data-testid='btn-url-import-retry'
                >
                  {t('common.retry', { defaultValue: 'Retry' })}
                </Button>
              </div>
            ) : null}
            <div className='flex flex-wrap justify-end gap-8px'>
              <Button size='small' disabled={importing} onClick={handleCancel} data-testid='btn-url-import-cancel'>
                {t('common.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button
                type='primary'
                size='small'
                loading={importing}
                disabled={!canSubmit}
                onClick={() => void submit()}
                data-testid='btn-url-import-submit'
              >
                {importing ? t('settings.skillsHub.urlImportImporting') : t('settings.skillsHub.urlImportAction')}
              </Button>
            </div>
          </>
        )}
      </div>
    </AionModal>
  );
};

export default UrlImportModal;
