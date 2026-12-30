/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { isBackendHttpError } from '@/common/adapter/httpBridge';
import { Message } from '@arco-design/web-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSkillMarketInstallErrorMessage } from '../skillImportMessages';
import { skillMarketItemKey, type SkillMarketPending } from './skillMarketLogic';
import type { SkillMarketItem, SkillMarketListResponse } from './skillMarketTypes';

export type SkillMarketLoadError = {
  code?: string;
  message?: string;
};

const describeLoadError = (error: unknown): SkillMarketLoadError => {
  if (isBackendHttpError(error)) {
    return { code: error.code || undefined, message: error.backendMessage || error.message };
  }
  if (error instanceof Error && error.message) return { message: error.message };
  return {};
};

/**
 * REQ-056 skills market data + row actions (design §2.1–§2.4).
 *
 * - Initial load calls `GET /api/skills/market` without `refresh`; the Refresh
 *   button / stale-bar retry pass `refresh=true` (backend TTL/backoff owns the
 *   rest). A failed refresh keeps the old catalog and toasts; a failed first
 *   load surfaces an error block.
 * - Install/update/retry share one request body `{ name, source }` (no version;
 *   update = install again). Success refreshes the catalog + the caller's skill
 *   list; failure keeps a per-row `failed` overlay carrying the mapped error
 *   text for the retry Tooltip.
 * - Uninstall reuses `DELETE /api/skills/{name}` (`fs.deleteSkill`); failures
 *   return the row to its installed state without a failed overlay.
 */
export const useSkillMarket = (onSkillsChanged?: () => void | Promise<void>) => {
  const { t } = useTranslation();
  const [market, setMarket] = useState<SkillMarketListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<SkillMarketLoadError | null>(null);
  const [pending, setPending] = useState<Record<string, SkillMarketPending>>({});
  const marketRef = useRef<SkillMarketListResponse | null>(null);
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const tRef = useRef(t);
  tRef.current = t;
  const onSkillsChangedRef = useRef(onSkillsChanged);
  onSkillsChangedRef.current = onSkillsChanged;
  const loadSeqRef = useRef(0);

  const loadMarket = useCallback(async (refresh: boolean) => {
    const seq = ++loadSeqRef.current;
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await ipcBridge.fs.listSkillMarket.invoke(refresh ? { refresh: true } : {});
      if (seq !== loadSeqRef.current) return;
      marketRef.current = response;
      setMarket(response);
      setError(null);
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      if (marketRef.current) {
        // Any failure once a catalog is on screen is a refresh failure: keep the
        // catalog and toast instead of replacing it with an error block (P5-1760 ⑥).
        Message.error(
          tRef.current('settings.skillsHub.marketLoadErrorToast', {
            defaultValue: 'Failed to refresh the skills market',
          })
        );
      } else {
        setError(describeLoadError(err));
      }
    } finally {
      if (seq === loadSeqRef.current) {
        if (refresh) setRefreshing(false);
        else setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadMarket(false);
  }, [loadMarket]);

  const refreshMarket = useCallback(() => {
    void loadMarket(true);
  }, [loadMarket]);

  const retryLoad = useCallback(() => {
    void loadMarket(true);
  }, [loadMarket]);

  /** Re-read the catalog (used after a URL import while the market tab is mounted). */
  const reloadMarket = useCallback(() => {
    void loadMarket(false);
  }, [loadMarket]);

  const clearPending = useCallback((key: string) => {
    setPending((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const installSkill = useCallback(
    async (item: SkillMarketItem) => {
      const key = skillMarketItemKey(item);
      if (inFlightKeysRef.current.has(key)) return;
      inFlightKeysRef.current.add(key);
      setPending((prev) => ({ ...prev, [key]: { status: 'installing' } }));
      try {
        const response = await ipcBridge.fs.installMarketSkill.invoke({ name: item.name, source: item.source });
        const installedName = response?.skill_name || item.name;
        if (response?.overwritten) {
          Message.success(
            tRef.current('settings.skillsHub.marketInstallOverwritten', {
              name: installedName,
              defaultValue: `Updated skill: ${installedName}`,
            })
          );
        } else {
          Message.success(
            tRef.current('settings.skillsHub.marketInstallSuccess', {
              name: installedName,
              defaultValue: `Installed skill: ${installedName}`,
            })
          );
        }
        clearPending(key);
        await Promise.allSettled([loadMarket(false), Promise.resolve(onSkillsChangedRef.current?.())]);
      } catch (err) {
        console.warn('[SkillsMarket] install failed', { name: item.name, source: item.source, error: err });
        const errorText = getSkillMarketInstallErrorMessage(err, tRef.current);
        Message.error(
          tRef.current('settings.skillsHub.marketInstallFailedToast', {
            name: item.name,
            defaultValue: `Failed to install "${item.name}"`,
          })
        );
        setPending((prev) => ({ ...prev, [key]: { status: 'failed', error: errorText } }));
      } finally {
        inFlightKeysRef.current.delete(key);
      }
    },
    [clearPending, loadMarket]
  );

  const uninstallSkill = useCallback(
    async (item: SkillMarketItem) => {
      const key = skillMarketItemKey(item);
      if (inFlightKeysRef.current.has(key)) return;
      inFlightKeysRef.current.add(key);
      setPending((prev) => ({ ...prev, [key]: { status: 'uninstalling' } }));
      try {
        await ipcBridge.fs.deleteSkill.invoke({ skill_name: item.name });
        Message.success(
          tRef.current('settings.skillsHub.marketUninstallSuccess', {
            name: item.name,
            defaultValue: `Uninstalled skill: ${item.name}`,
          })
        );
        clearPending(key);
        await Promise.allSettled([loadMarket(false), Promise.resolve(onSkillsChangedRef.current?.())]);
      } catch (err) {
        console.warn('[SkillsMarket] uninstall failed', { name: item.name, error: err });
        Message.error(
          tRef.current('settings.skillsHub.marketUninstallFailedToast', {
            name: item.name,
            defaultValue: `Failed to uninstall "${item.name}"`,
          })
        );
        clearPending(key);
      } finally {
        inFlightKeysRef.current.delete(key);
      }
    },
    [clearPending, loadMarket]
  );

  return {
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
  };
};
