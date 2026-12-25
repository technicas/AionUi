/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { CheckOne, CloseSmall, Crown, Edit, FileText, Peoples } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import styles from './TeamMembersPanel.module.css';

type TeamMemberContextMenuProps = {
  slotId: string;
  x: number;
  y: number;
  hasRename: boolean;
  renameDisabled: boolean;
  renameDisabledReason?: string;
  hasEditRules?: boolean;
  /** P5-1609: the member already has saved rules on the roster (persisted badge, not live status). */
  editRulesConfigured?: boolean;
  editRulesDisabled?: boolean;
  editRulesDisabledReason?: string;
  onEditRules?: () => void;
  hasSetLeader: boolean;
  setLeaderDisabled: boolean;
  setLeaderDisabledReason?: string;
  hasRemove: boolean;
  removeDisabled: boolean;
  removeDisabledReason?: string;
  onClose: (restoreFocus: boolean) => void;
  onOpenMembersPanel: () => void;
  onRename: () => void;
  onSetLeader: () => void;
  onRemove: () => void;
};

type MenuItemSpec = {
  key: string;
  testId: string;
  label: string;
  /** P5-1609: optional persisted-state badge shown at the end of the item (icon + accessible label). */
  badge?: string;
  icon: React.ReactNode;
  disabled: boolean;
  reason?: string;
  danger?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
};

/** Context menu for a member pill: right-click / long-press / ContextMenu / Shift+F10. */
const TeamMemberContextMenu: React.FC<TeamMemberContextMenuProps> = ({
  slotId,
  x,
  y,
  hasRename,
  renameDisabled,
  renameDisabledReason,
  hasEditRules = true,
  editRulesConfigured = false,
  editRulesDisabled = false,
  editRulesDisabledReason,
  onEditRules,
  hasSetLeader,
  setLeaderDisabled,
  setLeaderDisabledReason,
  hasRemove,
  removeDisabled,
  removeDisabledReason,
  onClose,
  onOpenMembersPanel,
  onRename,
  onSetLeader,
  onRemove,
}) => {
  const { t } = useTranslation();
  const menuRef = useRef<HTMLDivElement>(null);

  const items = useMemo<MenuItemSpec[]>(() => {
    const list: MenuItemSpec[] = [
      {
        key: 'all-members',
        testId: `team-tab-all-members-${slotId}`,
        label: t('team.activity.control.allMembers', { defaultValue: 'All members' }),
        icon: <Peoples theme='outline' size={15} fill='currentColor' />,
        disabled: false,
        onSelect: onOpenMembersPanel,
      },
    ];
    if (hasRename) {
      list.push({
        key: 'rename',
        testId: `team-tab-edit-${slotId}`,
        label: t('team.sider.rename', { defaultValue: 'Rename' }),
        icon: <Edit theme='outline' size={15} fill='currentColor' />,
        disabled: renameDisabled,
        reason: renameDisabled ? renameDisabledReason : undefined,
        onSelect: onRename,
      });
    }
    if (hasEditRules) {
      list.push({
        key: 'edit-rules',
        testId: `team-tab-edit-rules-${slotId}`,
        label: t('team.memberRules.edit', { defaultValue: 'Edit rules' }),
        badge: editRulesConfigured ? t('team.memberRules.configured', { defaultValue: 'Member rules set' }) : undefined,
        icon: <FileText theme='outline' size={15} fill='currentColor' />,
        disabled: editRulesDisabled,
        reason: editRulesDisabled ? editRulesDisabledReason : undefined,
        onSelect: onEditRules ?? (() => {}),
      });
    }
    if (hasSetLeader) {
      list.push({
        key: 'set-leader',
        testId: `team-tab-set-leader-${slotId}`,
        label: t('team.setLeader', { defaultValue: 'Make leader' }),
        icon: <Crown theme='outline' size={15} fill='currentColor' />,
        disabled: setLeaderDisabled,
        reason: setLeaderDisabled ? setLeaderDisabledReason : undefined,
        onSelect: onSetLeader,
      });
    }
    if (hasRemove) {
      list.push({
        key: 'remove',
        testId: `team-tab-remove-${slotId}`,
        label: t('common.remove', { defaultValue: 'Remove' }),
        icon: <CloseSmall theme='outline' size={15} fill='currentColor' />,
        disabled: removeDisabled,
        reason: removeDisabled ? removeDisabledReason : undefined,
        danger: true,
        separatorBefore: true,
        onSelect: onRemove,
      });
    }
    return list;
  }, [
    slotId,
    t,
    hasRename,
    renameDisabled,
    renameDisabledReason,
    hasEditRules,
    editRulesConfigured,
    editRulesDisabled,
    editRulesDisabledReason,
    onEditRules,
    hasSetLeader,
    setLeaderDisabled,
    setLeaderDisabledReason,
    hasRemove,
    removeDisabled,
    removeDisabledReason,
    onOpenMembersPanel,
    onRename,
    onSetLeader,
    onRemove,
  ]);

  const enabledItems = useCallback(
    () =>
      Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []).filter(
        (item) => item.getAttribute('aria-disabled') !== 'true'
      ),
    []
  );

  // Focus the first enabled item (always "All members") when the menu opens.
  useEffect(() => {
    const first = enabledItems()[0];
    first?.focus();
  }, [enabledItems]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
      onClose(false);
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
      onClose(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('focusin', handleFocusIn, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('focusin', handleFocusIn, true);
    };
  }, [onClose]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = enabledItems();
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      onClose(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (enabled.length === 0) return;
      const currentIndex = enabled.indexOf(document.activeElement as HTMLElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + delta + enabled.length) % enabled.length;
      enabled[nextIndex]?.focus();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      enabled[event.key === 'Home' ? 0 : enabled.length - 1]?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const current = document.activeElement as HTMLElement | null;
      if (current && menuRef.current?.contains(current) && current.getAttribute('role') === 'menuitem') {
        event.preventDefault();
        current.click();
      }
    }
  };

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 768;
  const left = Math.min(Math.max(8, x), Math.max(8, viewportWidth - 288));
  const top = Math.min(Math.max(8, y), Math.max(8, viewportHeight - 260));

  return createPortal(
    <div
      ref={menuRef}
      role='menu'
      aria-label={t('team.memberActions', { defaultValue: 'Member actions' })}
      data-testid='team-member-menu'
      className={styles.menu}
      style={{ left, top }}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      {items.map((item) => (
        <React.Fragment key={item.key}>
          {item.separatorBefore && <div className={styles.menuSeparator} role='separator' />}
          <button
            type='button'
            role='menuitem'
            data-testid={item.testId}
            aria-disabled={item.disabled ? 'true' : undefined}
            title={item.disabled ? item.reason : item.label}
            className={[styles.menuItem, item.danger ? styles.menuItemDanger : undefined].filter(Boolean).join(' ')}
            onClick={() => {
              if (item.disabled) return;
              item.onSelect();
            }}
          >
            <span className={styles.menuIcon} aria-hidden='true'>
              {item.icon}
            </span>
            <span>{item.label}</span>
            {item.badge ? (
              <span
                data-testid={`${item.testId}-configured`}
                className={styles.menuBadge}
                role='img'
                aria-label={item.badge}
                title={item.badge}
              >
                <CheckOne theme='outline' size={12} fill='currentColor' aria-hidden='true' />
              </span>
            ) : null}
          </button>
        </React.Fragment>
      ))}
    </div>,
    document.body
  );
};

export default TeamMemberContextMenu;
