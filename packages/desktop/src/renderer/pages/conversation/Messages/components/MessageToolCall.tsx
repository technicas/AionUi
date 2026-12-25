/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IMessageToolCall } from '@/common/chat/chatLib';
import { normalizeToolCall } from '@/common/chat/normalizeToolCall';
import { isClassicSubagentItem } from '@/common/chat/subagent';
import { formatToolLabel, formatToolProgress } from '@/common/chat/toolStepText';
import type { NormalizedToolStatus } from '@/common/chat/normalizeToolCall';
import FileChangesPanel from '@/renderer/components/base/FileChangesPanel';
import FilePreview from '@/renderer/components/media/FilePreview';
import { useConversationContextSafe } from '@/renderer/hooks/context/ConversationContext';
import { useDiffPreviewHandlers } from '@/renderer/hooks/file/useDiffPreviewHandlers';
import { isPathInsideWorkspace, resolveMessageFilePath } from './fileMarker';
import SubagentStatusCard from './Subagent/SubagentStatusCard';
import ToolOutputText from './ToolOutputText';
import { useOptionalLocalFilePreview } from '@/renderer/pages/conversation/Preview/hooks/useLocalFilePreview';
import { parseDiff } from '@/renderer/utils/file/diffUtils';
import { Badge } from '@arco-design/web-react';
import { IconDown, IconRight } from '@arco-design/web-react/icon';
import { createTwoFilesPatch } from 'diff';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BadgeProps } from '@arco-design/web-react';
import './MessageToolGroupSummary.css';

const statusToBadge = (status: NormalizedToolStatus): BadgeProps['status'] => {
  switch (status) {
    case 'completed':
      return 'success';
    case 'error':
      return 'error';
    case 'running':
      return 'processing';
    default:
      return 'default';
  }
};

const ReplacePreview: React.FC<{ message: IMessageToolCall }> = ({ message }) => {
  const file_path = message.content.args?.file_path || message.content.input?.file_path || '';
  const old_string = message.content.args?.old_string ?? message.content.input?.old_string ?? '';
  const new_string = message.content.args?.new_string ?? message.content.input?.new_string ?? '';

  const diffText = useMemo(() => {
    return createTwoFilesPatch(file_path, file_path, old_string, new_string, '', '', { context: 3 });
  }, [file_path, old_string, new_string]);

  const fileInfo = useMemo(() => parseDiff(diffText, file_path), [diffText, file_path]);
  const display_name = file_path.split(/[/\\]/).pop() || file_path;
  const { handleFileClick, handleDiffClick } = useDiffPreviewHandlers({ diffText, display_name, file_path });

  return (
    <FileChangesPanel
      title={fileInfo.file_name}
      files={[fileInfo]}
      onFileClick={handleFileClick}
      onDiffClick={handleDiffClick}
      defaultExpanded={true}
    />
  );
};

const MessageToolCall: React.FC<{ message: IMessageToolCall }> = ({ message }) => {
  const { t } = useTranslation();
  const { name } = message.content;
  const [expanded, setExpanded] = useState(false);
  const conversationContext = useConversationContextSafe();
  const handleLocalFileLink = useOptionalLocalFilePreview(conversationContext?.workspace);

  if (name === 'replace' || name === 'Edit') {
    return <ReplacePreview message={message} />;
  }

  const normalized = normalizeToolCall(message);
  if (!normalized) {
    return <div className='text-t-primary'>{name}</div>;
  }
  if (isClassicSubagentItem(normalized)) {
    return <SubagentStatusCard item={normalized} />;
  }

  /**
   * 直连工具结果的图片（AionCore `5c7c934a`；P5-1624 / BUG-218）：workspace 内路径渲染缩略图；
   * 后端生成且带 `source === 'tool_result'` 的图片（如受限 workspace 回退到受管目录的 managed
   * 绝对路径）同样渲染，读取端点仍按沙箱校验最终路径；其它 workspace 外路径降级为文本路径，
   * 不挂 FilePreview、不请求 `/api/fs/image-base64`（与 #4268 一致）。
   *
   * Direct tool-result images: render paths inside the workspace, plus backend-tagged
   * `source === 'tool_result'` images (e.g. persisted in a managed fallback dir outside a
   * read-only workspace; the read endpoint still validates the final path). Other
   * out-of-workspace paths degrade to text and never mount FilePreview or make a request.
   */
  const isBackendToolResultImage = normalized.imageSource === 'tool_result';
  const imagePath = normalized.imagePath
    ? resolveMessageFilePath(normalized.imagePath, conversationContext?.workspace)
    : undefined;
  const renderableImagePath =
    imagePath && (isPathInsideWorkspace(imagePath, conversationContext?.workspace) || isBackendToolResultImage)
      ? imagePath
      : undefined;
  const outsideImagePath = imagePath && !renderableImagePath ? imagePath : undefined;

  const formattedLabel = formatToolLabel(normalized.label, t);
  const formattedProgress = formatToolProgress(normalized.progress, t);
  const displayName = formattedLabel?.name ?? normalized.name;
  const displayDescription = formattedProgress?.description ?? formattedLabel?.description ?? normalized.description;
  const displayOutput = formattedProgress?.output ?? normalized.output;
  const hasDetail = normalized.input || displayOutput;

  return (
    <div className='flex flex-col'>
      <div className='flex flex-row text-t-tertiary gap-12px items-center'>
        <Badge
          status={statusToBadge(normalized.status)}
          className={normalized.status === 'running' ? 'badge-breathing' : ''}
        />
        <span
          className={
            'flex-1 min-w-0' +
            (expanded ? ' break-all' : ' truncate') +
            (hasDetail ? ' cursor-pointer hover:text-t-secondary' : '')
          }
          onClick={hasDetail ? () => setExpanded(!expanded) : undefined}
        >
          <span className='font-medium text-13px'>{displayName}</span>
          {displayDescription && <span className='m-l-4px opacity-80 text-13px'>{displayDescription}</span>}
        </span>
        {hasDetail && (
          <span
            className='flex-shrink-0 cursor-pointer hover:text-t-secondary transition-colors'
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <IconDown style={{ fontSize: 12 }} /> : <IconRight style={{ fontSize: 12 }} />}
          </span>
        )}
      </div>
      {renderableImagePath && (
        <div className='m-l-20px m-t-6px' data-testid='tool-call-image'>
          <FilePreview
            path={renderableImagePath}
            workspace={conversationContext?.workspace}
            onRemove={() => undefined}
            readonly
          />
        </div>
      )}
      {outsideImagePath && (
        <div
          className='m-l-20px m-t-4px text-12px text-t-secondary break-all'
          data-testid='tool-call-image-path'
          title={outsideImagePath}
        >
          {outsideImagePath}
        </div>
      )}
      {expanded && hasDetail && (
        <div className='tool-detail-panel m-l-20px m-t-4px'>
          {normalized.input && (
            <div className='tool-detail-section'>
              <div className='tool-detail-label'>{t('conversation.toolSteps.input', { defaultValue: 'Input' })}</div>
              <pre className='tool-detail-content'>{normalized.input}</pre>
            </div>
          )}
          {displayOutput && (
            <div className='tool-detail-section'>
              <div className='tool-detail-label'>{t('conversation.toolSteps.output', { defaultValue: 'Output' })}</div>
              <pre className='tool-detail-content'>
                <ToolOutputText text={displayOutput} onOpen={handleLocalFileLink} />
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MessageToolCall;
