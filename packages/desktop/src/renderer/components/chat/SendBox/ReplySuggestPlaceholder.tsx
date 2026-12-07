/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Dropdown, Menu } from '@arco-design/web-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

type ReplySuggestPlaceholderProps = {
  suggestion: string;
  /** Clicking the placeholder focuses the real textarea without materialising it. */
  onFocusInput: () => void;
  /** Turn the suggestion into an editable draft; never sends on its own. */
  onMaterialize: () => void;
};

/**
 * Grey, read-only reply suggestion rendered over an empty composer.
 *
 * It mirrors a native placeholder visually but is a real element so it can own
 * a context menu: right click → "Turn into input" writes the text into the
 * textarea, after which the normal composer takes over. The placeholder only
 * exists while the draft is empty; typing removes it by definition.
 */
const ReplySuggestPlaceholder: React.FC<ReplySuggestPlaceholderProps> = ({
  suggestion,
  onFocusInput,
  onMaterialize,
}) => {
  const { t } = useTranslation();

  return (
    <Dropdown
      trigger='contextMenu'
      droplist={
        <Menu
          onClickMenuItem={(key: string) => {
            if (key === 'materializeReplySuggest') onMaterialize();
          }}
        >
          <Menu.Item key='materializeReplySuggest'>{t('conversation.sendbox.replySuggestMaterialize')}</Menu.Item>
        </Menu>
      }
    >
      <div
        data-testid='sendbox-reply-suggest'
        className='sendbox-reply-suggest text-14px'
        role='button'
        tabIndex={0}
        title={suggestion}
        onClick={onFocusInput}
        // Drag/drop lands on this strip when the pointer is over the first
        // line. Accept the drag and let the event bubble to the send box's
        // existing drop handler; never stop propagation.
        onDragOver={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onMaterialize();
        }}
      >
        {suggestion}
      </div>
    </Dropdown>
  );
};

export default ReplySuggestPlaceholder;
