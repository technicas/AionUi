/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import classNames from 'classnames';
import React from 'react';
import { teamContentWidthMaxWidth, type TeamContentWidth } from '../hooks/useTeamContentWidth';

/**
 * P5-1434 / fork.80: centered max-width container for the team page's middle
 * content (board / single chat / parallel columns). `full` leaves no cap so
 * the layout matches the pre-fork.80 behavior. Flex-basis 0 + max-width +
 * margin-inline:auto lets the flex row absorb the leftover space as equal
 * side gutters; the parent background shows through (no card/edges).
 */
const TeamContentMeasure: React.FC<{
  width: TeamContentWidth;
  className?: string;
  children: React.ReactNode;
}> = ({ width, className, children }) => {
  const maxWidth = teamContentWidthMaxWidth(width);
  return (
    <div
      data-testid='team-content-measure'
      data-width-mode={width}
      data-max-width={maxWidth === null ? 'none' : String(maxWidth)}
      className={classNames('relative flex flex-col flex-1 h-full min-h-0 min-w-0', className)}
      style={{ maxWidth: maxWidth ?? undefined, marginInline: 'auto' }}
    >
      {children}
    </div>
  );
};

export default TeamContentMeasure;
