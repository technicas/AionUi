/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import InlinePathCode from '@/renderer/components/Markdown/InlinePathCode';
import type { LocalFileLinkReference } from '@/renderer/components/Markdown/markdownUtils';
import { scanToolOutputPaths } from '@/renderer/utils/chat/toolOutputPaths';

type ToolOutputTextProps = {
  text: string;
  onOpen?: (path: string, reference?: LocalFileLinkReference) => void | Promise<void>;
};

/**
 * Expanded tool output with absolute local paths turned into the same clickable
 * chip used by inline code (`InlinePathCode`). Plain React text nodes only — no
 * `innerHTML` — and the scan/segmentation is memoized per output string.
 */
const ToolOutputText: React.FC<ToolOutputTextProps> = ({ text, onOpen }) => {
  const scan = useMemo(() => scanToolOutputPaths(text), [text]);

  return (
    <>
      {scan.segments.map((segment, index) => {
        if (segment.kind === 'text') {
          return <React.Fragment key={index}>{segment.text}</React.Fragment>;
        }

        const reference: LocalFileLinkReference | undefined =
          segment.line == null
            ? undefined
            : {
                filePath: segment.path,
                rawReference: `${segment.path}:${segment.line}${segment.column == null ? '' : `:${segment.column}`}`,
                line: segment.line,
                column: segment.column,
              };

        return (
          <InlinePathCode
            key={index}
            match={{ raw: segment.path, kind: 'absolute', isDirectory: segment.isDirectory }}
            onOpen={(path) => void onOpen?.(path, reference)}
          >
            {segment.text}
          </InlinePathCode>
        );
      })}
    </>
  );
};

export default ToolOutputText;
