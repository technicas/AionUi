/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (relative: string): string => fs.readFileSync(path.resolve(process.cwd(), relative), 'utf-8');

const RENDERER = 'packages/desktop/src/renderer';

describe('BUG-171 custom-theme compatibility (no hardcoded theme colors)', () => {
  it('guid input / placeholder / assistant card follow theme tokens instead of dark literals', () => {
    const css = read(`${RENDERER}/pages/guid/index.module.css`);
    expect(css).not.toContain('#262626');
    expect(css).not.toContain('#3a3a3a');
    expect(css).not.toContain('#b4b5bc');
    expect(css).toMatch(/:global\(\[data-theme='dark'\]\) \.guidInputInner\s*\{[^}]*background:\s*var\(--bg-2\)/);
    expect(css).toMatch(
      /:global\(\[data-theme='dark'\]\) \.guidInputInner\s*\{[^}]*border-color:\s*var\(--border-base\)/
    );
    expect(css).toMatch(/\.lightPlaceholder::placeholder\s*\{[^}]*color:\s*var\(--text-disabled\)/);
    expect(css).toMatch(/\.lightPlaceholder :global\(textarea::placeholder\)\s*\{[^}]*color:\s*var\(--text-disabled\)/);
    expect(css).toMatch(/:global\(\[data-theme='dark'\]\) \.assistantCard\s*\{[^}]*background:\s*var\(--bg-2\)/);
  });

  it('guid send button and quick actions use semantic tokens', () => {
    const actionRow = read(`${RENDERER}/pages/guid/components/GuidActionRow.tsx`);
    expect(actionRow).not.toContain('#000000');
    expect(actionRow).not.toMatch(/fill='white'/);
    expect(actionRow).toContain("backgroundColor: isButtonDisabled ? undefined : 'var(--text-primary)'");
    expect(actionRow).toContain("borderColor: isButtonDisabled ? undefined : 'var(--text-primary)'");
    expect(actionRow).toContain("fill='var(--bg-base)'");

    const quickActions = read(`${RENDERER}/pages/guid/components/QuickActionButtons.tsx`);
    expect(quickActions).not.toContain('#2C7FFF');
    expect(quickActions).not.toContain('#FE9900');
    expect(quickActions).toContain('group-hover:text-[var(--primary)]');
    expect(quickActions).toContain('group-hover:text-[var(--warning)]');
  });

  it('input focus ring derives from theme tokens', () => {
    const hook = read(`${RENDERER}/hooks/chat/useInputFocusRing.ts`);
    expect(hook).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(hook).not.toMatch(/rgba?\(/);
    expect(hook).toContain('color-mix(in srgb, var(--brand)');
    expect(hook).toContain("inactiveBorderColor: 'var(--border-base)'");
  });

  it('overlays, search popover and collapsible fade gradients follow tokens', () => {
    const arco = read(`${RENDERER}/styles/arco-override.css`);
    expect(arco).toContain('--aion-overlay-bg: var(--bg-base);');
    expect(arco).toContain('--aion-overlay-text: var(--text-primary);');
    expect(arco).toContain('--aion-overlay-border: var(--border-base);');
    expect(arco).not.toContain('#e8f3ff');
    expect(arco).toMatch(/\.arco-message-success\s*\{[^}]*var\(--success\)/);

    const search = read(`${RENDERER}/pages/conversation/GroupedHistory/ConversationSearchPopover.css`);
    expect(search).not.toContain('#2563eb');
    expect(search).not.toContain('#93c5fd');
    expect(search).not.toContain('rgba(255, 255, 255, 0.72)');
    expect(search).toContain('--conversation-search-highlight-fg: var(--primary);');

    const collapsible = read(`${RENDERER}/components/chat/CollapsibleContent.tsx`);
    expect(collapsible).not.toContain('rgba(30, 30, 30');
    expect(collapsible).not.toContain('rgba(247, 248, 250');
    expect(collapsible).toContain('var(--bg-1)');
  });

  it('layout, titlebar and scrollbar overrides use text/background tokens', () => {
    const layout = read(`${RENDERER}/styles/layout.css`);
    expect(layout).not.toContain('#9098a1');
    expect(layout).toContain('color-mix(in srgb, var(--text-secondary) 72%, var(--bg-base))');

    const titlebar = read(`${RENDERER}/components/layout/Titlebar/titlebar.css`);
    expect(titlebar).not.toContain('rgba(255, 255, 255, 0.1)');
    expect(titlebar).not.toContain('rgba(255, 255, 255, 0.16)');
    expect(titlebar).toContain('color-mix(in srgb, var(--text-primary) 10%, transparent)');

    const base = read(`${RENDERER}/styles/themes/base.css`);
    expect(base).not.toContain('rgba(255, 255, 255, 0.2)');
    expect(base).not.toContain('rgba(255, 255, 255, 0.1)');
    expect(base).toContain('color-mix(in srgb, var(--text-primary) 20%, transparent)');
  });

  it('other themed components no longer hardcode dark-only literals', () => {
    const previewMenu = read(`${RENDERER}/pages/conversation/Preview/components/PreviewPanel/PreviewContextMenu.tsx`);
    expect(previewMenu).not.toContain('#1d1d1f');
    expect(previewMenu).toContain("backgroundColor: 'var(--bg-1)'");

    const messageThinking = read(`${RENDERER}/pages/conversation/Messages/components/MessageThinking.module.css`);
    expect(messageThinking).not.toContain('#86909c');
    expect(messageThinking).toContain('var(--text-secondary)');

    const toolCall = read(`${RENDERER}/pages/conversation/Messages/components/MessageToolCall.tsx`);
    expect(toolCall).not.toContain('color-#86909C');
    expect(toolCall).not.toContain('hover:color-#4E5969');

    const toolSummary = read(`${RENDERER}/pages/conversation/Messages/components/MessageToolGroupSummary.tsx`);
    expect(toolSummary).not.toContain('color-#86909C');
    expect(toolSummary).not.toContain('hover:color-#4E5969');

    const conversationRow = read(`${RENDERER}/pages/conversation/GroupedHistory/ConversationRow.tsx`);
    expect(conversationRow).not.toContain('#2C7FFF');

    const cronJobManager = read(`${RENDERER}/pages/cron/components/CronJobManager.tsx`);
    expect(cronJobManager).not.toContain('#f53f3f');
    expect(cronJobManager).not.toContain('#ff7d00');
    expect(cronJobManager).not.toContain('#00b42a');

    const scaleControl = read(`${RENDERER}/components/settings/ScaleControl.tsx`);
    expect(scaleControl).not.toContain('rgba(230, 232, 236');
    expect(scaleControl).not.toContain('rgba(78, 89, 105');
    expect(scaleControl).toContain("'var(--text-disabled)'");
  });
});
