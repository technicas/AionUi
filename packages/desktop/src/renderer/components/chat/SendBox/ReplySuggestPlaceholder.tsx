/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

type ReplySuggestPlaceholderProps = {
  suggestion: string;
  /** Clicking the placeholder focuses the real textarea without adopting it. */
  onFocusInput: () => void;
};

/**
 * Grey, read-only reply suggestion rendered over an empty composer.
 *
 * It mirrors a native placeholder visually. Adoption is keyboard-first (press
 * ArrowRight in the empty textarea, matching Claude Desktop); this element only
 * displays the text and focuses the composer when clicked. No context menu.
 */
const ReplySuggestPlaceholder: React.FC<ReplySuggestPlaceholderProps> = ({ suggestion, onFocusInput }) => {
  return (
    <div
      data-testid='sendbox-reply-suggest'
      className='sendbox-reply-suggest text-14px'
      title={suggestion}
      onClick={onFocusInput}
      // Drag/drop lands on this strip while it covers the input area. Accept the
      // drag and let the event bubble to the send box's existing drop handler;
      // never stop propagation.
      onDragOver={(event) => event.preventDefault()}
    >
      {suggestion}
    </div>
  );
};

export default ReplySuggestPlaceholder;
