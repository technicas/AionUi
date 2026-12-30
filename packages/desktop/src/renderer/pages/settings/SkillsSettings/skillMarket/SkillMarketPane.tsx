/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatDateTime } from '@/renderer/services/i18n/format';
import { openExternalUrl } from '@/renderer/utils/platform';
import { Button, Modal, Select, Spin, Tooltip } from '@arco-design/web-react';
import { Caution, Download, Info, LinkOut, Refresh } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  deriveSkillMarketRowState,
  filterSkillMarketItems,
  getSkillAvatarColorClass,
  getSkillMarketSourceLink,
  isSkillMarketItemUpdateAvailable,
  normalizeSkillTestId,
  skillMarketItemKey,
  skillMarketSourceSeparator,
  skillSourceKindKey,
  stripUrlProtocol,
  type SkillMarketInstalledFilter,
} from './skillMarketLogic';
import type { SkillMarketItem } from './skillMarketTypes';
import { useSkillMarket } from './useSkillMarket';

export type SkillMarketPaneProps = {
  searchQuery: string;
  /** Open an installed skill's detail page (state carries `skillsTab: 'market'`). */
  onOpenSkill: (name: string) => void;
  /** Refresh the caller's skill list/counts after install/uninstall. */
  onSkillsChanged: () => void | Promise<void>;
  /** Open the shared "Import from URL" modal from the empty/error block CTA. */
  onImportUrl: () => void;
  /** Incremented by the parent after a successful URL import to re-read the catalog. */
  reloadToken?: number;
};

const CHIP_BASE = 'inline-flex items-center rounded-4px border px-6px py-1px text-11px leading-4';
const CHIP_NEUTRAL = 'border-arco-2 bg-fill-1 text-t-secondary';
const CHIP_SUCCESS =
  'border-[rgba(var(--success-6),0.3)] bg-[rgba(var(--success-6),0.08)] text-[rgb(var(--success-6))]';
const CHIP_WARNING =
  'border-[rgba(var(--warning-6),0.3)] bg-[rgba(var(--warning-6),0.08)] text-[rgb(var(--warning-6))]';

/**
 * REQ-056 skills market tab pane (design §2): catalog hint + client-side
 * source/installed/query filters + Refresh, stale/warnings banner, initial
 * loading / error / empty / no-results states, and per-row install / update /
 * retry / uninstall actions with local pending overlays.
 */
const SkillMarketPane: React.FC<SkillMarketPaneProps> = ({
  searchQuery,
  onOpenSkill,
  onSkillsChanged,
  onImportUrl,
  reloadToken = 0,
}) => {
  const { t, i18n } = useTranslation();
  const {
    market,
    loading,
    refreshing,
    error,
    pending,
    installSkill,
    uninstallSkill,
    refreshMarket,
    retryLoad,
    reloadMarket,
  } = useSkillMarket(onSkillsChanged);
  const [sourceFilter, setSourceFilter] = useState('');
  const [installedFilter, setInstalledFilter] = useState<SkillMarketInstalledFilter>('all');

  const lastReloadTokenRef = useRef(reloadToken);
  useEffect(() => {
    if (reloadToken !== lastReloadTokenRef.current) {
      lastReloadTokenRef.current = reloadToken;
      reloadMarket();
    }
  }, [reloadMarket, reloadToken]);

  const items = market?.items ?? [];
  const sources = market?.sources ?? [];
  const warnings = market?.warnings ?? [];

  useEffect(() => {
    if (sourceFilter && market && !market.sources.some((source) => source.id === sourceFilter)) {
      setSourceFilter('');
    }
  }, [market, sourceFilter]);

  const visibleItems = useMemo(
    () => filterSkillMarketItems(items, { query: searchQuery, source: sourceFilter, installed: installedFilter }),
    [installedFilter, items, searchQuery, sourceFilter]
  );

  const handleUninstall = useCallback(
    (item: SkillMarketItem) => {
      Modal.confirm({
        title: t('settings.skillsHub.marketUninstallConfirmTitle'),
        content: t('settings.skillsHub.marketUninstallConfirmContent', { name: item.name }),
        okButtonProps: { status: 'danger' },
        okText: t('settings.skillsHub.marketUninstall'),
        cancelText: t('common.cancel', { defaultValue: 'Cancel' }),
        onOk: () => uninstallSkill(item),
        wrapClassName: 'modal-delete-skill',
      });
    },
    [t, uninstallSkill]
  );

  const sourceNames = sources.map((source) => source.name).join(skillMarketSourceSeparator(i18n.language));
  const fetchedTime =
    market?.fetched_at !== null && market?.fetched_at !== undefined
      ? formatDateTime(market.fetched_at, i18n.language)
      : null;
  const hintText =
    fetchedTime !== null
      ? t('settings.skillsHub.marketHint', { count: sources.length, sources: sourceNames, time: fetchedTime })
      : t('settings.skillsHub.marketHintNoTime', { count: sources.length, sources: sourceNames });

  const renderRow = (item: SkillMarketItem) => {
    const key = skillMarketItemKey(item);
    const itemPending = pending[key];
    const rowState = deriveSkillMarketRowState(item, itemPending);
    const rowBusy = itemPending?.status === 'installing' || itemPending?.status === 'uninstalling';
    const rowClickable = item.installed && !rowBusy;
    const testIdName = normalizeSkillTestId(item.name);
    const kindKey = skillSourceKindKey(item.source_kind);
    const linkTarget = getSkillMarketSourceLink(item);
    const updateAvailable = isSkillMarketItemUpdateAvailable(item);

    const uninstallButton = (
      <Button
        size='small'
        type='text'
        status='danger'
        className='!h-24px !px-8px !text-12px'
        onClick={(event) => {
          event.stopPropagation();
          handleUninstall(item);
        }}
        data-testid={`btn-market-uninstall-${testIdName}`}
      >
        {t('settings.skillsHub.marketUninstall')}
      </Button>
    );

    let actions: React.ReactNode;
    switch (rowState) {
      case 'installing':
        actions = (
          <Button
            type='primary'
            size='small'
            loading
            disabled
            aria-busy='true'
            data-testid={`btn-market-${item.installed ? 'update' : 'install'}-${testIdName}`}
          >
            {t('settings.skillsHub.marketInstalling')}
          </Button>
        );
        break;
      case 'uninstalling':
        actions = (
          <Button
            size='small'
            type='secondary'
            loading
            disabled
            aria-busy='true'
            data-testid={`btn-market-uninstall-${testIdName}`}
          >
            {t('settings.skillsHub.marketUninstalling')}
          </Button>
        );
        break;
      case 'not_installed':
        actions = (
          <Button
            type='primary'
            size='small'
            icon={<Download size={14} />}
            title={t('settings.skillsHub.installNoRunHint')}
            onClick={(event) => {
              event.stopPropagation();
              void installSkill(item);
            }}
            data-testid={`btn-market-install-${testIdName}`}
          >
            {t('settings.skillsHub.marketInstall')}
          </Button>
        );
        break;
      case 'installed':
        actions = (
          <>
            <Button size='small' type='secondary' disabled>
              {t('settings.installed', { defaultValue: 'Installed' })}
            </Button>
            {uninstallButton}
          </>
        );
        break;
      case 'update_available':
        actions = (
          <>
            <Button
              type='primary'
              size='small'
              icon={<Download size={14} />}
              title={t('settings.skillsHub.installNoRunHint')}
              onClick={(event) => {
                event.stopPropagation();
                void installSkill(item);
              }}
              data-testid={`btn-market-update-${testIdName}`}
            >
              {t('settings.skillsHub.marketUpdate')}
            </Button>
            {uninstallButton}
          </>
        );
        break;
      case 'install_failed':
      default: {
        const tooltip =
          itemPending?.status === 'failed' && itemPending.error
            ? itemPending.error
            : t('settings.skillsHub.marketInstallFailed');
        actions = (
          <>
            <Tooltip content={tooltip}>
              <Button
                status='danger'
                size='small'
                icon={<Refresh size={14} />}
                aria-label={tooltip}
                onClick={(event) => {
                  event.stopPropagation();
                  void installSkill(item);
                }}
                data-testid={`btn-market-retry-${testIdName}`}
              >
                {t('common.retry', { defaultValue: 'Retry' })}
              </Button>
            </Tooltip>
            {item.installed ? uninstallButton : null}
          </>
        );
        break;
      }
    }

    return (
      <div
        key={key}
        data-testid={`market-skill-row-${testIdName}`}
        onClick={rowClickable ? () => onOpenSkill(item.name) : undefined}
        className={`group flex flex-col gap-12px border rd-12px p-14px transition-colors sm:flex-row ${
          rowClickable ? 'cursor-pointer ' : ''
        }border-transparent bg-base hover:border-arco-2`}
      >
        <div className='flex shrink-0 items-start sm:mt-2px'>
          <div
            className={`flex h-40px w-40px items-center justify-center rounded-10px text-16px font-bold shadow-sm text-transform-uppercase ${getSkillAvatarColorClass(item.name)}`}
          >
            {item.name.charAt(0).toUpperCase()}
          </div>
        </div>

        <div className='flex min-w-0 flex-1 flex-col justify-center gap-4px'>
          <div className='flex min-w-0 flex-wrap items-center gap-x-6px gap-y-4px'>
            {item.installed ? (
              <button
                type='button'
                disabled={rowBusy}
                title={t('settings.skillsHub.marketOpenDetails')}
                aria-label={t('settings.skillsHub.marketOpenDetails')}
                onClick={(event) => {
                  event.stopPropagation();
                  if (!rowBusy) onOpenSkill(item.name);
                }}
                className='max-w-full cursor-pointer truncate border-0 bg-transparent p-0 text-start text-14px font-semibold text-t-primary disabled:cursor-default'
              >
                {item.name}
              </button>
            ) : (
              <span className='max-w-full truncate text-14px font-semibold text-t-primary'>{item.name}</span>
            )}
            {item.version != null ? (
              <span className='text-11px text-t-tertiary tabular-nums'>{`v${item.version}`}</span>
            ) : null}
            <span className='inline-flex flex-wrap items-center gap-6px'>
              {kindKey ? (
                <span
                  className={`${CHIP_BASE} ${item.source_kind === 'security' ? CHIP_WARNING : CHIP_NEUTRAL}`}
                  data-testid={`market-skill-kind-${testIdName}`}
                >
                  {t(kindKey)}
                </span>
              ) : null}
              {item.installed && !updateAvailable ? (
                <span className={`${CHIP_BASE} ${CHIP_SUCCESS}`} data-testid={`market-skill-installed-${testIdName}`}>
                  {t('settings.installed', { defaultValue: 'Installed' })}
                </span>
              ) : null}
              {item.installed && updateAvailable ? (
                <span className={`${CHIP_BASE} ${CHIP_WARNING}`} data-testid={`market-skill-update-${testIdName}`}>
                  {t('settings.skillsHub.marketUpdateAvailable')}
                </span>
              ) : null}
              {item.has_scripts ? (
                <span
                  className={`${CHIP_BASE} ${CHIP_WARNING}`}
                  title={t('settings.skillsHub.marketScriptBadgeTitle')}
                  data-testid={`market-skill-scripts-${testIdName}`}
                >
                  {t('settings.skillsHub.marketScriptBadge')}
                </span>
              ) : null}
            </span>
          </div>
          {item.description ? (
            <p className='m-0 text-13px leading-relaxed text-t-secondary line-clamp-2' title={item.description}>
              {item.description}
            </p>
          ) : null}
          {linkTarget ? (
            <a
              href={linkTarget}
              role='link'
              rel='noopener noreferrer'
              aria-label={t('settings.skillsHub.marketOpenSource')}
              title={item.source_ref ? `${linkTarget}\n${item.source_ref}` : linkTarget}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                void openExternalUrl(linkTarget).catch((err) => console.error('[SkillsMarket] open link failed', err));
              }}
              className='inline-flex max-w-full items-center gap-2px text-12px text-t-tertiary hover:text-primary-6'
            >
              <LinkOut size={12} className='shrink-0' />
              <span className='shrink-0'>{item.source_name}</span>
              <span className='max-w-260px truncate' dir='ltr'>
                {stripUrlProtocol(linkTarget)}
              </span>
            </a>
          ) : null}
        </div>

        <div className='flex shrink-0 flex-wrap items-center justify-end gap-8px ps-4px sm:self-center'>{actions}</div>
      </div>
    );
  };

  const loadingBlock = (
    <div
      role='status'
      data-testid='market-loading'
      className='flex flex-col items-center justify-center gap-8px py-64px text-13px text-t-secondary'
    >
      <Spin size={16} />
      <span>{t('settings.skillsHub.marketLoading')}</span>
    </div>
  );

  const errorBlock = (
    <div
      role='status'
      data-testid='market-error'
      className='rounded-12px border border-dashed border-arco-2 bg-fill-1 px-16px py-40px text-center'
    >
      <Caution size={20} className='mx-auto text-[rgb(var(--warning-6))]' />
      <div className='mt-8px text-13px text-t-secondary'>{t('settings.skillsHub.marketLoadError')}</div>
      <div className='mt-6px text-12px leading-relaxed text-t-tertiary'>{t('settings.skillsHub.marketEmptyHint')}</div>
      {error?.code === 'SKILL_MARKET_UNAVAILABLE' && error.message ? (
        <div
          className='mx-auto mt-6px max-w-560px break-words text-12px text-t-tertiary line-clamp-3'
          title={error.message}
          data-testid='market-error-detail'
        >
          {error.message}
        </div>
      ) : null}
      <div className='mt-12px flex flex-wrap items-center justify-center gap-8px'>
        <Button
          type='primary'
          size='small'
          loading={refreshing}
          onClick={retryLoad}
          data-testid='btn-market-error-retry'
        >
          {t('common.retry', { defaultValue: 'Retry' })}
        </Button>
        <Button size='small' onClick={onImportUrl} data-testid='btn-market-error-import-url'>
          {t('settings.skillsHub.urlImportButton')}
        </Button>
      </div>
    </div>
  );

  const emptyBlock = (
    <div
      role='status'
      data-testid='market-empty'
      className='rounded-12px border border-dashed border-arco-2 bg-fill-1 px-16px py-40px text-center'
    >
      <Info size={20} className='mx-auto text-t-tertiary' />
      <div className='mt-8px text-13px text-t-secondary'>{t('settings.skillsHub.marketEmpty')}</div>
      <div className='mt-6px text-12px leading-relaxed text-t-tertiary'>{t('settings.skillsHub.marketEmptyHint')}</div>
      <div className='mt-12px flex flex-wrap items-center justify-center gap-8px'>
        <Button size='small' loading={refreshing} onClick={refreshMarket} data-testid='btn-market-empty-refresh'>
          {t('settings.skillsHub.marketRefresh')}
        </Button>
        <Button size='small' onClick={onImportUrl} data-testid='btn-market-empty-import-url'>
          {t('settings.skillsHub.urlImportButton')}
        </Button>
      </div>
    </div>
  );

  const listBlock = (
    <div
      data-testid='market-list'
      className='flex flex-col gap-8px rounded-12px border border-arco-2 bg-2 p-8px md:rounded-16px md:p-10px'
    >
      {visibleItems.length === 0 ? (
        <div className='rounded-12px border border-dashed border-arco-2 bg-fill-1 px-12px py-32px text-center text-13px text-t-secondary'>
          {t('settings.skillsHub.noSearchResults', { defaultValue: 'No matching skills.' })}
        </div>
      ) : (
        visibleItems.map((item) => renderRow(item))
      )}
    </div>
  );

  const showCatalogHeader = market !== null;
  const showWarningBar = market !== null && items.length > 0 && (market.stale || warnings.length > 0);
  const initialLoading = loading && items.length === 0;

  let body: React.ReactNode;
  if (items.length > 0) body = listBlock;
  else if (initialLoading) body = loadingBlock;
  else if (error) body = errorBlock;
  else if (market) body = emptyBlock;
  else body = loadingBlock;

  return (
    <div
      data-testid='skill-market-pane'
      aria-busy={initialLoading ? 'true' : undefined}
      className='flex flex-col gap-12px'
    >
      {showCatalogHeader ? (
        <div className='flex flex-wrap items-start justify-between gap-12px'>
          <p className='m-0 min-w-0 flex-1 text-12px leading-relaxed text-t-tertiary' data-testid='market-hint'>
            {hintText}
          </p>
          <div className='flex flex-wrap items-center gap-8px'>
            {sources.length > 1 ? (
              // Arco's Select drops aria-label (it only forwards data-* and a few handlers),
              // so the accessible name lives on a wrapping group instead (P5-1760 ①).
              <span role='group' aria-label={t('settings.skillsHub.marketFilterAllSources')}>
                <Select
                  size='small'
                  value={sourceFilter}
                  onChange={(value) => setSourceFilter(String(value ?? ''))}
                  style={{ width: 140 }}
                  aria-label={t('settings.skillsHub.marketFilterAllSources')}
                  data-testid='market-filter-source'
                  options={[
                    { label: t('settings.skillsHub.marketFilterAllSources'), value: '' },
                    ...sources.map((source) => ({ label: source.name, value: source.id })),
                  ]}
                />
              </span>
            ) : null}
            <span role='group' aria-label={t('settings.skillsHub.marketFilterAll')}>
              <Select
                size='small'
                value={installedFilter}
                onChange={(value) => setInstalledFilter(value as SkillMarketInstalledFilter)}
                style={{ width: 120 }}
                aria-label={t('settings.skillsHub.marketFilterAll')}
                data-testid='market-filter-installed'
                options={[
                  { label: t('settings.skillsHub.marketFilterAll'), value: 'all' },
                  { label: t('settings.skillsHub.marketFilterInstalled'), value: 'installed' },
                  { label: t('settings.skillsHub.marketFilterNotInstalled'), value: 'not_installed' },
                ]}
              />
            </span>
            <Button
              size='mini'
              type='text'
              loading={refreshing}
              icon={refreshing ? undefined : <Refresh size={12} />}
              onClick={refreshMarket}
              className='!h-24px !px-8px !text-12px !text-t-secondary hover:!text-t-primary'
              data-testid='btn-market-refresh'
            >
              {refreshing ? t('settings.skillsHub.marketRefreshing') : t('settings.skillsHub.marketRefresh')}
            </Button>
          </div>
        </div>
      ) : null}

      {showWarningBar ? (
        <div
          role='status'
          data-testid='market-warning-bar'
          className='flex items-start gap-8px rounded-8px border border-[rgba(var(--warning-6),0.3)] bg-[rgba(var(--warning-6),0.08)] px-10px py-8px text-12px leading-relaxed text-t-secondary'
        >
          <Caution size={14} className='mt-1px shrink-0 text-[rgb(var(--warning-6))]' />
          <div className='min-w-0 flex-1'>
            <div className='flex items-start justify-between gap-8px'>
              <span>{t('settings.skillsHub.marketStaleCached')}</span>
              <Button
                size='mini'
                type='text'
                loading={refreshing}
                onClick={refreshMarket}
                data-testid='btn-market-warning-retry'
              >
                {t('common.retry', { defaultValue: 'Retry' })}
              </Button>
            </div>
            {warnings.map((warning, index) => (
              <div
                key={`${index}-${warning}`}
                className='mt-2px break-words line-clamp-3'
                title={warning}
                dir='auto'
                lang='en'
                data-testid='market-warning-item'
              >
                {warning}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {body}
    </div>
  );
};

export default SkillMarketPane;
