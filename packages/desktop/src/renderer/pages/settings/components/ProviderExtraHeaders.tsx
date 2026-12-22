/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MAX_EXTRA_HEADERS,
  MAX_HEADER_NAME_LENGTH,
  MAX_HEADER_VALUE_LENGTH,
  createEmptyHeaderRow,
  isAuthOverrideHeaderName,
  isSensitiveHeaderName,
  validateHeaderRows,
  type ExtraHeaderRow,
  type HeaderErrorCode,
} from '@/common/utils/extraHeaders';
import { Form, Input, Tooltip } from '@arco-design/web-react';
import { DeleteFour, Info, Plus, PreviewClose, PreviewOpen } from '@icon-park/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './ProviderExtraHeaders.module.css';

type RefInputType = { focus: () => void; blur: () => void; dom: HTMLInputElement };

const normalizeRows = (value: unknown): ExtraHeaderRow[] => {
  if (!Array.isArray(value)) return [];
  return value.map((row, index) => {
    const record = (row && typeof row === 'object' ? row : {}) as Partial<ExtraHeaderRow>;
    return {
      id: typeof record.id === 'string' && record.id ? record.id : `extra-header-fallback-${index}`,
      name: typeof record.name === 'string' ? record.name : '',
      value: typeof record.value === 'string' ? record.value : '',
    };
  });
};

type EditorProps = {
  value?: ExtraHeaderRow[];
  onChange?: (rows: ExtraHeaderRow[]) => void;
};

const ExtraHeadersEditor: React.FC<EditorProps> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const rows = useMemo(() => normalizeRows(value), [value]);
  const validation = useMemo(() => validateHeaderRows(rows), [rows]);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [touched, setTouched] = useState<Record<string, { name?: boolean; value?: boolean }>>({});
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [pendingFocusAdd, setPendingFocusAdd] = useState(false);
  const nameRefs = useRef<Map<string, RefInputType>>(new Map());
  const addBtnRef = useRef<HTMLButtonElement | null>(null);

  const errorText = (row: ExtraHeaderRow, code: HeaderErrorCode): string => {
    switch (code) {
      case 'nameRequired':
        return t('settings.extraHeadersErrNameRequired');
      case 'nameInvalid':
        return t('settings.extraHeadersErrNameInvalid');
      case 'nameReserved':
        return t('settings.extraHeadersErrNameReserved', { name: row.name.trim() });
      case 'nameTooLong':
        return t('settings.extraHeadersErrNameTooLong', { max: MAX_HEADER_NAME_LENGTH });
      case 'valueRequired':
        return t('settings.extraHeadersErrValueRequired');
      case 'valueInvalid':
        return t('settings.extraHeadersErrValueInvalid');
      case 'valueTooLong':
        return t('settings.extraHeadersErrValueTooLong', { max: MAX_HEADER_VALUE_LENGTH });
      case 'duplicateName':
        return t('settings.extraHeadersErrDuplicate');
      case 'tooMany':
        return t('settings.extraHeadersErrTooMany', { max: MAX_EXTRA_HEADERS });
      default:
        return t('settings.extraHeadersErrFix');
    }
  };

  const commitRows = (next: ExtraHeaderRow[]) => {
    onChange?.(next);
  };

  const updateRow = (id: string, patch: Partial<Pick<ExtraHeaderRow, 'name' | 'value'>>) => {
    commitRows(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const filledRowCount = rows.filter((row) => row.name.trim() !== '' || row.value.trim() !== '').length;

  const handleAdd = () => {
    if (filledRowCount >= MAX_EXTRA_HEADERS) return;
    const row = createEmptyHeaderRow();
    commitRows([...rows, row]);
    setPendingFocusAdd(false);
    setPendingFocusId(row.id);
  };

  const removeRow = (id: string) => {
    const index = rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    const next = rows.filter((row) => row.id !== id);
    commitRows(next);
    const nextRow = next[index];
    const prevRow = next[index - 1];
    if (nextRow) {
      setPendingFocusAdd(false);
      setPendingFocusId(nextRow.id);
    } else if (prevRow) {
      setPendingFocusAdd(false);
      setPendingFocusId(prevRow.id);
    } else {
      setPendingFocusId(null);
      setPendingFocusAdd(true);
    }
    setTouched((prevTouched) => {
      const nextTouched = { ...prevTouched };
      delete nextTouched[id];
      return nextTouched;
    });
  };

  const handleBlur = (id: string, field: 'name' | 'value') => {
    const row = rows.find((item) => item.id === id);
    setTouched((prevTouched) => ({
      ...prevTouched,
      [id]: { ...prevTouched[id], [field]: true },
    }));
    if (!row) return;
    const trimmed = row[field].trim();
    if (trimmed !== row[field]) updateRow(id, { [field]: trimmed });
  };

  const toggleReveal = (id: string) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Drop reveal state when a row disappears or is no longer sensitive.
  useEffect(() => {
    setRevealed((prev) => {
      if (prev.size === 0) return prev;
      const keep = new Set<string>();
      for (const row of rows) {
        if (prev.has(row.id) && isSensitiveHeaderName(row.name)) keep.add(row.id);
      }
      return keep.size === prev.size ? prev : keep;
    });
  }, [rows]);

  useEffect(() => {
    if (!pendingFocusId) return;
    const ref = nameRefs.current.get(pendingFocusId);
    if (!ref) return;
    ref.focus();
    setPendingFocusId(null);
  }, [rows, pendingFocusId]);

  useEffect(() => {
    if (!pendingFocusAdd) return;
    if (rows.length > 0) return;
    addBtnRef.current?.focus();
    setPendingFocusAdd(false);
  }, [rows, pendingFocusAdd]);

  const tooManyText = t('settings.extraHeadersErrTooMany', { max: MAX_EXTRA_HEADERS });
  const atLimit = filledRowCount >= MAX_EXTRA_HEADERS;

  const addButton = (
    <Tooltip content={atLimit ? tooManyText : undefined} disabled={!atLimit}>
      <button
        ref={addBtnRef}
        type='button'
        className={styles.addBtn}
        data-testid='extra-headers-add'
        disabled={atLimit}
        title={atLimit ? tooManyText : undefined}
        onClick={handleAdd}
      >
        <Plus size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
        <span>{t('settings.extraHeadersAdd')}</span>
      </button>
    </Tooltip>
  );

  if (rows.length === 0) {
    return (
      <div className={styles.root} data-testid='provider-extra-headers'>
        <div className={styles.empty} data-testid='extra-headers-empty'>
          <p className={styles.emptyText}>{t('settings.extraHeadersEmpty')}</p>
          {addButton}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root} data-testid='provider-extra-headers'>
      {validation.tooMany && (
        <p className={styles.sectionError} data-testid='extra-headers-too-many'>
          {tooManyText}
        </p>
      )}
      <ul className={styles.list} role='list' aria-label={t('settings.extraHeaders')}>
        {rows.map((row) => {
          const sensitive = isSensitiveHeaderName(row.name);
          const authOverride = isAuthOverrideHeaderName(row.name);
          const isRevealed = sensitive && revealed.has(row.id);
          const rowErrors = validation.errors[row.id] ?? {};
          const nameCode = rowErrors.name;
          const valueCode = rowErrors.value;
          const nameErr = nameCode === 'nameRequired' ? Boolean(touched[row.id]?.name) : Boolean(nameCode);
          const valueErr = valueCode === 'valueRequired' ? Boolean(touched[row.id]?.value) : Boolean(valueCode);
          const deleteLabel = row.name.trim() ? `${t('common.remove')} ${row.name.trim()}` : t('common.remove');
          const nameErrorId = `eh-${row.id}-name`;
          const valueErrorId = `eh-${row.id}-value`;
          return (
            <li
              key={row.id}
              className={styles.row}
              role='listitem'
              data-testid='extra-header-row'
              data-sensitive={sensitive ? 'true' : undefined}
              data-invalid={nameErr || valueErr ? 'true' : undefined}
            >
              <div
                className={styles.nameWrap}
                data-invalid={nameErr ? 'true' : undefined}
                data-sensitive={sensitive ? 'true' : undefined}
              >
                <Input
                  ref={(element) => {
                    if (element) nameRefs.current.set(row.id, element as unknown as RefInputType);
                    else nameRefs.current.delete(row.id);
                  }}
                  value={row.name}
                  dir='ltr'
                  autoComplete='off'
                  spellCheck={false}
                  inputMode='text'
                  placeholder={t('settings.extraHeadersNamePlaceholder')}
                  aria-label={t('settings.extraHeadersNamePlaceholder')}
                  aria-invalid={nameErr ? true : undefined}
                  aria-describedby={nameErr ? nameErrorId : undefined}
                  status={nameErr ? 'error' : undefined}
                  onChange={(next) => updateRow(row.id, { name: typeof next === 'string' ? next : '' })}
                  onBlur={() => handleBlur(row.id, 'name')}
                />
                {/* BUG-186: render the badge outside Arco Input. Toggling Input's
                    `suffix` switches its root from InputComponent to a wrapper div,
                    remounting the focused <input> and dropping subsequent keys. */}
                {sensitive && (
                  <span
                    className={styles.sensitiveBadge}
                    title={t('settings.extraHeadersSensitiveHint')}
                    aria-label={t('settings.extraHeadersSensitiveHint')}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      nameRefs.current.get(row.id)?.focus();
                    }}
                  >
                    <Info size={11} theme='outline' strokeWidth={4} aria-hidden='true' />
                    <span>{t('settings.extraHeadersSensitiveTag')}</span>
                  </span>
                )}
              </div>
              <div className={styles.valueWrap} data-invalid={valueErr ? 'true' : undefined}>
                <Input
                  value={row.value}
                  dir='ltr'
                  autoComplete='off'
                  spellCheck={false}
                  inputMode='text'
                  type={sensitive && !isRevealed ? 'password' : 'text'}
                  placeholder={t('settings.extraHeadersValuePlaceholder')}
                  aria-label={t('settings.extraHeadersValuePlaceholder')}
                  aria-invalid={valueErr ? true : undefined}
                  aria-describedby={valueErr ? valueErrorId : undefined}
                  status={valueErr ? 'error' : undefined}
                  suffix={
                    sensitive ? (
                      <button
                        type='button'
                        className={styles.eyeBtn}
                        aria-label={
                          isRevealed ? t('settings.extraHeadersHideValue') : t('settings.extraHeadersShowValue')
                        }
                        aria-pressed={isRevealed}
                        onClick={() => toggleReveal(row.id)}
                      >
                        {isRevealed ? (
                          <PreviewClose size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
                        ) : (
                          <PreviewOpen size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
                        )}
                      </button>
                    ) : undefined
                  }
                  onChange={(next) => updateRow(row.id, { value: typeof next === 'string' ? next : '' })}
                  onBlur={() => handleBlur(row.id, 'value')}
                />
              </div>
              <button
                type='button'
                className={styles.removeBtn}
                data-testid='extra-header-remove'
                aria-label={deleteLabel}
                onClick={() => removeRow(row.id)}
              >
                <DeleteFour size={14} theme='outline' strokeWidth={4} aria-hidden='true' />
              </button>
              {nameErr && nameCode && (
                <p className={styles.rowError} id={nameErrorId} data-testid='extra-header-name-error'>
                  {errorText(row, nameCode)}
                </p>
              )}
              {valueErr && valueCode && (
                <p className={styles.rowError} id={valueErrorId} data-testid='extra-header-value-error'>
                  {errorText(row, valueCode)}
                </p>
              )}
              {authOverride && (
                <p className={styles.rowHint} data-testid='extra-header-auth-hint'>
                  <Info size={11} theme='outline' strokeWidth={4} aria-hidden='true' />
                  <span>{t('settings.extraHeadersOverrideAuthHint')}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className={styles.addRow}>{addButton}</div>
    </div>
  );
};

/**
 * Shared provider-form field for custom HTTP headers (BUG-094). Must be rendered
 * inside an Arco `<Form>`; the Form owns the `extra_headers` row array.
 */
const ProviderExtraHeaders: React.FC = () => {
  const { t } = useTranslation();
  const watched = Form.useWatch('extra_headers');
  const rows = normalizeRows(watched);
  const count = rows.length;

  return (
    <Form.Item
      label={
        <span className={styles.labelRow}>
          <span>{t('settings.extraHeaders')}</span>
          {count > 0 && (
            <span className={styles.countPill} data-testid='extra-headers-count'>
              {t('settings.extraHeadersCount', { count })}
            </span>
          )}
        </span>
      }
      field='extra_headers'
      extra={
        <div className={styles.help}>
          <div>{t('settings.extraHeadersScope')}</div>
          <div>{t('settings.extraHeadersReservedHint')}</div>
          <div>{t('settings.extraHeadersSecurityTip')}</div>
        </div>
      }
      rules={[
        {
          validator: (value, callback) => {
            const currentRows = normalizeRows(value);
            const result = validateHeaderRows(currentRows);
            if (!result.blockSubmit) {
              callback();
              return;
            }
            if (result.first) {
              const row = currentRows.find((item) => item.id === result.first?.id);
              if (row) {
                const code = result.first.code;
                const params = result.first.params ?? {};
                const keyByCode: Record<HeaderErrorCode, string> = {
                  nameRequired: 'settings.extraHeadersErrNameRequired',
                  nameInvalid: 'settings.extraHeadersErrNameInvalid',
                  nameReserved: 'settings.extraHeadersErrNameReserved',
                  nameTooLong: 'settings.extraHeadersErrNameTooLong',
                  valueRequired: 'settings.extraHeadersErrValueRequired',
                  valueInvalid: 'settings.extraHeadersErrValueInvalid',
                  valueTooLong: 'settings.extraHeadersErrValueTooLong',
                  duplicateName: 'settings.extraHeadersErrDuplicate',
                  tooMany: 'settings.extraHeadersErrTooMany',
                };
                callback(t(keyByCode[code], { ...params }));
                return;
              }
            }
            callback(t('settings.extraHeadersErrTooMany', { max: MAX_EXTRA_HEADERS }));
          },
        },
      ]}
    >
      <ExtraHeadersEditor />
    </Form.Item>
  );
};

export default ProviderExtraHeaders;
