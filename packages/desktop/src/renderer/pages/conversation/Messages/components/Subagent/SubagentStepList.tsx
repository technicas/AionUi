/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ClassicSubagentStep } from '@/common/chat/subagent';
import {
  SUBAGENT_STEPS_VISIBLE,
  formatClassicStepName,
  omittedCount,
  toolNameToLabelKind,
  visibleSteps,
} from '@/common/chat/subagent';
import { formatElapsedDuration } from '@/common/chat/turnActivity';
import { Button } from '@arco-design/web-react';
import { CheckOne, Close, Tool } from '@icon-park/react';
import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TOOL_LABEL_ICON_MAP } from '../TurnActivity/TurnActivityRow';
import styles from './SubagentStatusCard.module.css';

type SubagentStepListProps = {
  steps: ClassicSubagentStep[];
  stepsTotal?: number;
  name: string;
};

/** Classic-mode subagent steps: icon + localized tool name + status + duration; never args. */
const SubagentStepList: React.FC<SubagentStepListProps> = ({ steps, stepsTotal, name }) => {
  const { t } = useTranslation();
  const reactId = useId();
  const listId = `subagent-step-list-${reactId.replace(/[^\w-]/g, '')}`;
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
  const failedText = t('conversation.turnActivity.failed', { defaultValue: 'Failed' });
  const doneText = t('conversation.turnActivity.done', { defaultValue: 'Done' });
  const runningText = t('conversation.turnActivity.running', { defaultValue: 'Running' });
  const pendingText = t('conversation.turnActivity.blocked', { defaultValue: 'Blocked' });

  return (
    <div className={styles.steps} data-testid='subagent-steps'>
      {omitted > 0 && (
        <div className={styles.stepsOmitted} role='note' data-testid='subagent-steps-omitted'>
          <span aria-hidden='true'>…</span>
          <span>
            {t('conversation.turnActivity.subagentStepsOmitted', {
              count: omitted,
              defaultValue: `${omitted} more steps not included`,
            })}
          </span>
        </div>
      )}
      <ul id={listId} role='list' aria-label={ariaLabel} className={styles.stepList} data-testid='subagent-step-list'>
        {visible.map((step, index) => {
          const stepState = step.status === 'error' ? 'failed' : step.status;
          const stepName = formatClassicStepName(step, t);
          const kind = step.label?.kind ?? toolNameToLabelKind(step.tool_name);
          const StepIcon = (kind ? TOOL_LABEL_ICON_MAP[kind] : undefined) ?? Tool;
          const statusText =
            stepState === 'failed'
              ? failedText
              : stepState === 'done'
                ? doneText
                : stepState === 'running'
                  ? runningText
                  : pendingText;
          const stepAriaLabel = t('conversation.turnActivity.subagentStepAria', {
            tool: stepName.text,
            status: statusText,
            defaultValue: `${stepName.text} · ${statusText}`,
          });
          const durationText =
            typeof step.elapsed_ms === 'number' && Number.isFinite(step.elapsed_ms) && step.elapsed_ms >= 0
              ? formatElapsedDuration(step.elapsed_ms, t)
              : undefined;
          return (
            <li
              key={`${step.step_index}:${index}`}
              className={styles.step}
              data-testid='subagent-step-row'
              data-step-status={stepState}
              aria-label={stepAriaLabel}
            >
              <span
                className={styles.stepIcon}
                data-tone={stepState === 'running' ? 'info' : undefined}
                aria-hidden='true'
              >
                <StepIcon size={14} theme='outline' strokeWidth={4} />
              </span>
              <span
                className={styles.stepName}
                data-verbatim={stepName.verbatim ? 'true' : 'false'}
                title={stepName.text}
              >
                {stepName.text}
              </span>
              <span className={styles.stepMeta}>
                {stepState === 'failed' ? (
                  <>
                    <span className={styles.stepGlyph} data-state='failed' aria-hidden='true'>
                      <Close size={12} theme='outline' strokeWidth={4} />
                    </span>
                    <span className={styles.stepFailed}>{statusText}</span>
                  </>
                ) : stepState === 'done' ? (
                  <>
                    <span className={styles.stepGlyph} data-state='done' aria-hidden='true'>
                      <CheckOne size={12} theme='outline' strokeWidth={4} />
                    </span>
                    <span className={styles.srOnly}>{statusText}</span>
                  </>
                ) : stepState === 'running' ? (
                  <>
                    <span className={styles.stepPulse} aria-hidden='true' />
                    <span className={styles.srOnly}>{statusText}</span>
                  </>
                ) : (
                  <>
                    <span className={styles.stepDot} aria-hidden='true' />
                    <span className={styles.srOnly}>{statusText}</span>
                  </>
                )}
                {durationText && (
                  <span className={styles.stepElapsed}>
                    <bdi dir='ltr'>{durationText}</bdi>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {hasMore && (
        <Button
          size='mini'
          type='text'
          className={styles.stepsMore}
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

export default React.memo(SubagentStepList);
