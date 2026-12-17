/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Right } from '@icon-park/react';
import React from 'react';
import TeammateMessageAvatar from './TeammateMessageAvatar';
import styles from './TeammateFold.module.css';

type TurnFoldRowProps = {
  bodyId: string;
  senderName: string;
  senderConversationId?: string;
  backendLogo: string | null;
  identityColor?: string;
  excerpt: string;
  timeText?: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
};

/** Default state of a teammate message in the team timeline: a single-line bar. */
const TeammateFoldRow: React.FC<TurnFoldRowProps> = ({
  bodyId,
  senderName,
  senderConversationId,
  backendLogo,
  identityColor,
  excerpt,
  timeText,
  expanded,
  onToggle,
  children,
}) => {
  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim().length > 0) {
        return;
      }
    }
    event.preventDefault();
    onToggle();
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggle();
    }
  };
  const identityStyle = identityColor ? ({ '--tf-identity': identityColor } as React.CSSProperties) : undefined;

  return (
    <div className={styles.tfItem}>
      <div className={styles.tfShell} data-expanded={expanded ? 'true' : 'false'} style={identityStyle}>
        <div
          className={styles.tfToggle}
          role='button'
          tabIndex={0}
          aria-expanded={expanded}
          aria-controls={bodyId}
          data-testid='teammate-fold-toggle'
          onClick={handleClick}
          onKeyDown={handleKeyDown}
        >
          <span className={styles.tfAvatar} aria-hidden='true'>
            <TeammateMessageAvatar
              senderName={senderName}
              senderConversationId={senderConversationId}
              backendLogo={backendLogo}
            />
          </span>
          <span className={styles.tfName}>{senderName}</span>
          <span className={styles.tfExcerpt}>{excerpt}</span>
          {timeText && <span className={styles.tfTime}>{timeText}</span>}
          <span className={styles.tfChev} aria-hidden='true'>
            <Right size={16} theme='outline' strokeWidth={4} />
          </span>
        </div>
        <div
          id={bodyId}
          className={styles.tfBody}
          role='region'
          aria-label={senderName}
          data-testid='teammate-fold-body'
          hidden={!expanded}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default TeammateFoldRow;
