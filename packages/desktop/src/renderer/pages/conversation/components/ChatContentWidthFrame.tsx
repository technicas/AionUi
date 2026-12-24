/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import ContentWidthFrame from '@/renderer/components/layout/ContentWidthFrame';
import { useContentWidth, type ContentWidth } from '@/renderer/hooks/config/useContentWidth';
import { useLayoutContext } from '@/renderer/hooks/context/LayoutContext';
import React from 'react';

/**
 * P5-1467: caps and centers a standalone conversation's chat surface using the
 * shared global content-width tier. Mobile always uses `full`.
 */
const ChatContentWidthFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference] = useContentWidth();
  const isMobile = useLayoutContext()?.isMobile ?? false;
  const width: ContentWidth = isMobile ? 'full' : preference;
  return (
    <ContentWidthFrame width={width} testId='chat-content-measure'>
      {children}
    </ContentWidthFrame>
  );
};

export default ChatContentWidthFrame;
