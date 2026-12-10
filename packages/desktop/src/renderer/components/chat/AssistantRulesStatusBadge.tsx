/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tag, Tooltip } from '@arco-design/web-react';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useAssistantRulesStatus } from '@/renderer/hooks/assistant/useAssistantRulesStatus';

type Props = {
  conversationId?: string;
  assistantId?: string;
  className?: string;
};

/**
 * REQ-030: "saved, applies next turn / applied (revision N) / rebuild failed"
 * badge for a conversation header or the assistant rules editor. Renders
 * nothing when there is no runtime status to report.
 */
const AssistantRulesStatusBadge: React.FC<Props> = ({ conversationId, assistantId, className }) => {
  const { t } = useTranslation();
  const status = useAssistantRulesStatus(conversationId, assistantId);

  if (status.status === 'idle') return null;

  if (status.status === 'pending') {
    return (
      <Tag size='small' color='orange' className={className} data-testid='assistant-rules-status-badge'>
        {t('settings.assistantRulesStatus.pending', { defaultValue: 'Saved; applies next turn' })}
      </Tag>
    );
  }

  if (status.status === 'applied') {
    return (
      <Tag size='small' color='green' className={className} data-testid='assistant-rules-status-badge'>
        {t('settings.assistantRulesStatus.applied', {
          revision: status.revision,
          defaultValue: 'Applied (revision {{revision}})',
        })}
      </Tag>
    );
  }

  return (
    <Tooltip content={status.error}>
      <Tag size='small' color='red' className={className} data-testid='assistant-rules-status-badge'>
        {t('settings.assistantRulesStatus.failed', {
          defaultValue: 'Rebuild failed; previous rules still in use',
        })}
      </Tag>
    </Tooltip>
  );
};

export default AssistantRulesStatusBadge;
