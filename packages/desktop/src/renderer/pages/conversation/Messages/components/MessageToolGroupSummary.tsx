import type { BadgeProps } from '@arco-design/web-react';
import { Badge, Button, Message, Spin, Tooltip } from '@arco-design/web-react';
import { IconDown, IconRight } from '@arco-design/web-react/icon';
import { Checklist, Download, Right } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import { getAcpImageFileName } from '@/common/chat/acpToolCallOutput';
import type { NormalizedToolCall, NormalizedToolStatus, ToolMessage } from '@/common/chat/normalizeToolCall';
import { normalizeToolMessages, hasRunningToolMessages } from '@/common/chat/normalizeToolCall';
import { isClassicSubagentItem } from '@/common/chat/subagent';
import { formatToolGroupEntryProgress, formatToolLabel, formatToolProgress } from '@/common/chat/toolStepText';
import LocalImageView from '@/renderer/components/media/LocalImageView';
import { downloadFileFromPath } from '@/renderer/utils/file/download';
import { useConversationContextSafe } from '@/renderer/hooks/context/ConversationContext';
import { useOptionalLocalFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview';
import SubagentStatusCard from './Subagent/SubagentStatusCard';
import ToolOutputText from './ToolOutputText';
import './MessageToolGroupSummary.css';

const statusToBadge = (status: NormalizedToolStatus): BadgeProps['status'] => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'error':
      return 'error';
    case 'running':
      return 'processing';
    case 'canceled':
      return 'default';
    case 'pending':
    default:
      return 'default';
  }
};

const ToolItemDetail: React.FC<{ item: NormalizedToolCall }> = ({ item }) => {
  const { t } = useTranslation();
  const conversationContext = useConversationContextSafe();
  const handleLocalFileLink = useOptionalLocalFilePreview(conversationContext?.workspace);
  const [expanded, setExpanded] = useState(false);
  const [fullItem, setFullItem] = useState<NormalizedToolCall | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const displayItem = fullItem ?? item;
  const formattedLabel = formatToolLabel(displayItem.label, t);
  const formattedProgress = formatToolProgress(displayItem.progress, t);
  const formattedEntryProgress = formatToolGroupEntryProgress(displayItem.groupEntryProgress, t);
  const displayName = formattedLabel?.name ?? displayItem.name;
  const displayDescription =
    formattedProgress?.description ??
    formattedEntryProgress?.description ??
    formattedLabel?.description ??
    displayItem.description;
  const displayOutput = formattedProgress?.output ?? displayItem.output;
  const hasDetail = displayItem.input || displayOutput || item.truncated || item.imagePath;
  const [messageApi, messageContext] = Message.useMessage();
  const handleDownloadImage = useCallback(
    async (path: string) => {
      try {
        await downloadFileFromPath(path, getAcpImageFileName(path));
        messageApi.success(t('acp.image.download_success'));
      } catch (error) {
        console.error('[MessageToolGroupSummary] Failed to download image:', error);
        messageApi.error(t('acp.image.download_error'));
      }
    },
    [messageApi, t]
  );

  const loadFullItem = async () => {
    if (!item.truncated || fullItem || loadingFull || !item.conversationId || !item.messageId) return;
    setLoadingFull(true);
    setLoadError(false);
    try {
      const message = await ipcBridge.database.getConversationMessage.invoke({
        conversation_id: item.conversationId,
        message_id: item.messageId,
      });
      const next = normalizeToolMessages([message as ToolMessage], t).find((candidate) => candidate.key === item.key);
      if (next) setFullItem(next);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingFull(false);
    }
  };

  const toggleExpanded = () => {
    const nextExpanded = !expanded;
    setExpanded(nextExpanded);
    if (nextExpanded) void loadFullItem();
  };

  if (isClassicSubagentItem(displayItem)) {
    return <SubagentStatusCard item={displayItem} />;
  }

  return (
    <div className='flex flex-col'>
      {messageContext}
      <div className='flex flex-row text-t-tertiary gap-12px items-center'>
        <Badge status={statusToBadge(item.status)} className={item.status === 'running' ? 'badge-breathing' : ''} />
        <span
          className={
            'flex-1 min-w-0' +
            (expanded ? ' break-all' : ' truncate') +
            (hasDetail ? ' cursor-pointer hover:text-t-secondary' : '')
          }
          onClick={hasDetail ? toggleExpanded : undefined}
        >
          <span className='font-medium text-13px'>{displayName}</span>
          {displayDescription && displayDescription !== displayName && (
            <span className='m-l-4px opacity-80 text-13px'>{displayDescription}</span>
          )}
        </span>
        {hasDetail && (
          <span
            className='flex-shrink-0 cursor-pointer hover:text-t-secondary transition-colors'
            onClick={toggleExpanded}
          >
            {expanded ? <IconDown style={{ fontSize: 12 }} /> : <IconRight style={{ fontSize: 12 }} />}
          </span>
        )}
      </div>
      {expanded && hasDetail && (
        <div className='tool-detail-panel m-l-20px m-t-4px'>
          {loadingFull && (
            <div className='tool-detail-label'>
              {t('conversation.toolSteps.loading', { defaultValue: 'Loading...' })}
            </div>
          )}
          {loadError && (
            <div className='tool-detail-label'>
              {t('conversation.toolSteps.loadFailed', { defaultValue: 'Failed to load full output' })}
            </div>
          )}
          {displayItem.input && (
            <div className='tool-detail-section'>
              <div className='tool-detail-label'>{t('conversation.toolSteps.input', { defaultValue: 'Input' })}</div>
              <pre className='tool-detail-content'>{displayItem.input}</pre>
            </div>
          )}
          {displayOutput && (
            <div className='tool-detail-section'>
              <div className='tool-detail-label'>{t('conversation.toolSteps.output', { defaultValue: 'Output' })}</div>
              <pre className='tool-detail-content'>
                <ToolOutputText text={displayOutput ?? ''} onOpen={handleLocalFileLink} />
              </pre>
            </div>
          )}
        </div>
      )}
      {item.imagePath && (
        <div className='group relative m-l-20px m-t-8px overflow-hidden rounded border bg-1 p-2 max-w-280px'>
          <LocalImageView
            src={item.imagePath}
            alt={getAcpImageFileName(item.imagePath)}
            className='max-w-full max-h-320px object-contain rounded'
          />
          <Tooltip content={t('acp.image.download')}>
            <Button
              aria-label={t('acp.image.download_aria')}
              className='!absolute end-10px top-10px !h-28px !w-28px !p-0 opacity-0 shadow-sm transition-opacity group-hover:opacity-90 focus:opacity-100'
              type='secondary'
              size='mini'
              shape='circle'
              icon={<Download theme='outline' size='14' />}
              onClick={() => void handleDownloadImage(item.imagePath)}
            />
          </Tooltip>
        </div>
      )}
    </div>
  );
};

const MessageToolGroupSummary: React.FC<{ messages: ToolMessage[] }> = ({ messages }) => {
  const { t } = useTranslation();
  const hasRunning = hasRunningToolMessages(messages);
  const [showMore, setShowMore] = useState(hasRunning);

  useEffect(() => {
    if (hasRunning) setShowMore(true);
  }, [hasRunning]);

  const tools = useMemo(() => normalizeToolMessages(messages, t), [messages, t]);

  return (
    <div className='tool-group-summary'>
      <div className='tool-group-summary__header' onClick={() => setShowMore(!showMore)}>
        <span className='tool-group-summary__icon'>
          {hasRunning ? <Spin size={12} /> : <Checklist theme='outline' size='14' />}
        </span>
        <span className='tool-group-summary__label'>
          {tools.length > 0
            ? t('conversation.toolSteps.viewStepsCount', {
                count: tools.length,
                defaultValue: `View Steps · ${tools.length}`,
              })
            : t('conversation.toolSteps.viewSteps', { defaultValue: 'View Steps' })}
        </span>
        <span className={`tool-group-summary__arrow${showMore ? ' tool-group-summary__arrow--open' : ''}`}>
          <Right theme='outline' size='12' />
        </span>
      </div>
      {showMore && (
        <div className='tool-group-summary__body'>
          {tools.map((item) => (
            <ToolItemDetail key={item.key} item={item} />
          ))}
        </div>
      )}
    </div>
  );
};

export default React.memo(MessageToolGroupSummary);
