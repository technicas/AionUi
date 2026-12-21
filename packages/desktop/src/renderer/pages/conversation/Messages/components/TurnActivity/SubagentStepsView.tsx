/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TurnActivityBlock } from '@/common/chat/turnActivity';
import { SUBAGENT_STEPS_VISIBLE, omittedCount, visibleSteps } from '@/common/chat/subagent';
import { Button } from '@arco-design/web-react';
import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TurnActivity.module.css';

type SubagentStepsViewProps = {
  steps: TurnActivityBlock[];
  stepsTotal?: number;
  name: string;
  renderStep: (step: TurnActivityBlock) => React.ReactNode;
};

/** Nested step area under a subagent row: omitted note, role=list, >30 fold. */
const SubagentStepsView: React.FC<SubagentStepsViewProps> = ({ steps, stepsTotal, name, renderStep }) => {
  const { t } = useTranslation();
  const reactId = useId();
  const listId = `subagent-steps-list-${reactId.replace(/[^\w-]/g, '')}`;
  const [showAll, setShowAll] = useState(false);
  if (steps.length === 0) return null;

  const omitted = omittedCount(stepsTotal, steps.length);
  const limit = visibleSteps(steps.length, showAll);
  const visible = steps.slice(0, limit);
  const remaining = Math.max(0, steps.length - SUBAGENT_STEPS_VISIBLE);
  const hasMore = steps.length > SUBAGENT_STEPS_VISIBLE;
  const ariaLabel = t('conversation.turnActivity.subagentStepsAria', {
    name,
    defaultValue: `Steps of ${name}`,
  });

  return (
    <div className={styles.subagentSteps} data-testid='subagent-steps'>
      {omitted > 0 && (
        <div className={styles.subagentStepsOmitted} role='note' data-testid='subagent-steps-omitted'>
          <span aria-hidden='true'>…</span>
          <span>
            {t('conversation.turnActivity.subagentStepsOmitted', {
              count: omitted,
              defaultValue: `${omitted} more steps not included`,
            })}
          </span>
        </div>
      )}
      <div id={listId} className={styles.children} role='list' aria-label={ariaLabel} data-testid='subagent-steps-list'>
        {visible.map((step) => (
          <React.Fragment key={step.id}>{renderStep(step)}</React.Fragment>
        ))}
      </div>
      {hasMore && (
        <Button
          size='mini'
          type='text'
          className={`${styles.more} ${styles.subagentStepsMore}`}
          aria-expanded={showAll}
          aria-controls={listId}
          data-testid='subagent-steps-more'
          onClick={() => setShowAll((value) => !value)}
        >
          {showAll
            ? t('conversation.turnActivity.subagentStepsShowLess', { defaultValue: 'Show fewer steps' })
            : t('conversation.turnActivity.subagentStepsMore', {
                count: remaining,
                defaultValue: `Show ${remaining} more steps`,
              })}
        </Button>
      )}
    </div>
  );
};

export default React.memo(SubagentStepsView);
