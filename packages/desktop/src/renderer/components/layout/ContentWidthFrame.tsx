/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ContentWidth } from '@/renderer/hooks/config/useContentWidth';
import { contentWidthMaxWidth } from '@/renderer/hooks/config/useContentWidth';
import classNames from 'classnames';
import React from 'react';

/**
 * P5-1434 / P5-1467 / P5-1593: centered max-width container for conversation
 * content. Since P5-1593 only standalone conversation pages and the team
 * single-chat view use it; the team parallel and board views render full width.
 * `full` leaves no cap so the layout matches the pre-fork.80 behavior. Flex-basis
 * 0 + max-width + margin-inline:auto lets the flex row absorb the leftover space
 * as equal side gutters; the parent background shows through (no card/edges).
 * `w-full` makes the frame take min(100%, tier) inside a flex-col parent.
 */
const ContentWidthFrame: React.FC<{
  width: ContentWidth;
  className?: string;
  testId?: string;
  children: React.ReactNode;
}> = ({ width, className, testId, children }) => {
  const maxWidth = contentWidthMaxWidth(width);
  return (
    <div
      data-testid={testId}
      data-width-mode={width}
      data-max-width={maxWidth === null ? 'none' : String(maxWidth)}
      className={classNames('relative flex flex-col flex-1 h-full min-h-0 min-w-0 w-full', className)}
      style={{ maxWidth: maxWidth ?? undefined, marginInline: 'auto' }}
    >
      {children}
    </div>
  );
};

export default ContentWidthFrame;
