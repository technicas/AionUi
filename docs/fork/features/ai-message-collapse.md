# AI 间回复默认折叠（REQ-039，设计 v1.5 §4.15）

关联：REQ-039（见 [ISSUES.md](../ISSUES.md#req-039)）；设计依据 `D:\doc-center\01-oa-dev\plans\2026-12-17-req037-activity-display-design.md` v1.5 §4.15（P5-853/P5-864）与 mockup v2.4 `2026-12-17-req037-activity-display-mockup.html`；实现 P5-867（AionUi 前端，2026-12-17）；状态：**已实施（fixed，待验证 MT-140；需含本功能的新包 `2.2.2-fork.50` 起包含，fork.49 及更早不含）**。

## 1. 触发与范围

- 对象：team 会话内 teammate 消息，即 `message.type === 'text'`、`message.position === 'left'` 且 `content.teammateMessage === true`。
- 经典模式与活动摘要模式**规则一致**（折叠发生在 `MessageText` 渲染层，与过程展示模式无关）；看板 `team/activity/MessageCard.tsx` 不变。
- 不折叠（保持既有渲染）：
  - `senderName === 'team_system'` 的系统提示（`team.systemNotice.*` 文案原样）；
  - 纯文本且 `≤ 96 字符`、无换行、无块级 Markdown 的短单行；
  - 含附件（workspace 内 `[[AION_FILES]]` 图片）、`cronMeta`、JSON 对象（`CollapsibleContent` 分支）的消息；
  - 不完整消息（`status === 'pending'` 或 `'work'`）；
  - 本地 AI 文本回复/流式正文（无 `teammateMessage` 标记）；teammate 消息到达即完整，不参与本地流式。
- 判定：`> 96 字符`，或含换行，或含块级 Markdown（标题 `#`、无序/有序列表、表格行、代码围栏、引用 `>`）→ 折叠为单行条，默认收起。

## 2. 折叠态与展开态

- 折叠条（默认）：`--ta-rest` 静置底 + 1px `--ta-border` + 圆角 12 + 左侧 3px 身份色导轨（`--tf-rail` = identity 55% 混透明，RTL 镜像）；单行网格 `20px max-content minmax(0,1fr) auto 16px`（头像 / 发送者名 / 摘要 / 时间 / 箭头），`min-height: 36px`，`padding: 8px 10px 8px 12px`。
- 头像复用 `TeammateMessageAvatar`（20px）；发送者名 12/600 `--tf-name = color-mix(identity 66%, text-1)`，`max-width: 144px`（窄容器 96px）；摘要 13px 单行省略（`buildTeammateExcerpt` 取首个非空纯文本行、去 Markdown 标记、压缩空白，仅供展示不进入复制）；时间 `formatMessageTime` 11.5px `--ta-meta`；箭头 `Right` 16px，展开旋转 90°（RTL 镜像）。
- 展开态：壳层 `--ta-surface` + 阴影；头部保留、摘要隐藏、箭头旋转、头部底 1px `--ta-rule`；正文 `.tf-body`（`padding: 10px 14px 12px 40px`，窄容器 `8px 12px 10px 16px`）用既有 `MarkdownView` 原样渲染（不重写/不截断）；无高度动画。
- 主题：全部使用语义 token / `color-mix`，无硬编码 hex；`--ta-*` / `--ta-code-bg` 在 `.tfShell` 局部定义（与 Turn Ledger v2 §4.2 同公式；§4.14/`BUG-162` 暂停中尚未在仓库定义全局 `--ta-rest`，局部定义避免依赖未落地提交）。
- 窄容器 `@container (max-width: 430px)`：隐藏时间列、名字 `max-width: 96px`、正文内边距回落；`prefers-reduced-motion: reduce` 关闭过渡。

## 3. 交互与无障碍

- 头部 `div role="button" tabIndex=0` + `aria-expanded` / `aria-controls` 指向正文 id（`teammate-fold-body-<id>`）；点击整条或 `Enter` / `Space` 切换；`window.getSelection()` 非空且非折叠时不触发切换。
- 焦点在切换后留在头部（DOM 节点不卸载，仅切 `hidden` 与 `data-expanded`）；正文 `role="region"` + `aria-label={senderName}`，折叠时 `hidden`。
- 既有 hover 复制行（复制 / fork / 时间）保留在折叠壳层外，`handleCopy`、`showCopyRow`、`collectAiCopyRows` 不改；复制始终为全文（含 `turnTexts`），摘要不进入复制；流式期间最后回合复制行扣留规则不变。
- 现有 `data-testid`（`message-text-content`、`message-fork-button`、`message-status-badge`）保留；新增仅增量：`teammate-fold-toggle`、`teammate-fold-body`、`teammate-fold-toolbar`、`teammate-fold-all`。
- 批量控制：可见时间线中可折叠 teammate 行 ≥ 2 时，在第一条可折叠行之前渲染 slim 工具栏（`height 24px` 原生 `<button>`）；混合态/未全展开显示 `conversation.turnActivity.expandAll`（展开全部 / Show all），全部已展开显示 `common.collapse`（收起 / Collapse）；`aria-controls` 为全部可折叠正文 id 的空格分隔列表；点击后焦点留在按钮；仅作用于可折叠 teammate 行（不触碰 Turn Ledger 活动头/工具详情/`team_system`/短回复/看板）。
- 展开状态由 `MessageList` 以 `message.id` 为键持有；新消息、重排、主题/语言/方向切换不重置；新到达的 teammate 行默认折叠，不自动展开、不抢焦点。
- i18n：**无新增 key**（复用 `conversation.turnActivity.expandAll` 与 `common.collapse`，13 locale 无需改）。

## 4. 实现落点

| 文件                                                                                    | 改动                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/desktop/src/renderer/pages/conversation/Messages/utils/teammateFold.ts`（新） | `TEAMMATE_FOLD_THRESHOLD = 96`、`hasBlockMarkdown`、`isTeammateFoldPending`、`isCollapsibleTeammateMessage(message, workspace)`、`buildTeammateExcerpt`、`collectFoldableTeammateIds`、`teammateFoldBodyId`；纯函数 |
| `.../Messages/components/TeammateFoldRow.tsx`（新）                                     | 折叠条头部 + 正文 region；选区保护、键盘、焦点保持；复用 `TeammateMessageAvatar`、`Right`                                                                                                                           |
| `.../Messages/components/TeammateFoldToolbar.tsx`（新）                                 | 展开全部 / 收起按钮；复用既有 i18n 键                                                                                                                                                                               |
| `.../Messages/components/TeammateFold.module.css`（新）                                 | `.tfShell`/`.tfToggle`/`.tfAvatar`/`.tfName`/`.tfExcerpt`/`.tfTime`/`.tfChev`/`.tfBody`/`.tfBulk`/`.tfBulkBtn`/`.tfLegacyName` + 容器查询 + reduced-motion                                                          |
| `.../Messages/components/MessageText.tsx`                                               | 可折叠 teammate 分支渲染 `TeammateFoldRow`（支持受控 `foldOpen`/`onFoldToggle` 与否内部状态回退）；旧气泡发送者名改用 `--tf-name` 混色；复制/fork/复制行逻辑与 body 渲染内容不变                                    |
| `.../Messages/MessageList.tsx`                                                          | `openTeammateIds` 状态与 `toggleTeammateFold`；从 `processedList`（含 `turn_activity_tail` 嵌套）派生可折叠 id 与首条位置；≥2 时插入 `TeammateFoldToolbar`；`MessageItem` memo 比较增加 `foldOpen`/`onFoldToggle`   |

未改动：`teamTimelineGrouping.ts`（BUG-159 分组）、`team/activity/MessageCard.tsx`、`turnCopy.ts`、`Messages/hooks.ts`、`useAcpMessage.ts`、活动摘要 `TurnActivity/*`、AionCore。

## 5. 限制与待确认

1. **96 字符阈值待产品确认**：短单行阈值遵循设计 v1.5 §4.15.2（`TEAMMATE_FOLD_THRESHOLD = 96`，按 Unicode code point 计）；如产品调整只改常量。
2. **浅色成员名对比度**：`--tf-name` 按设计 66% identity + text-1 混色（设计 verify 实测浅 ≤4.90–6.03:1 / 深 7.87–9.61:1），本次未用对比度工具复测；旧气泡发送者名也改为同一混色。
3. **展开状态不持久化**：按 `message.id` 存于会话级内存；刷新/重开恢复默认折叠（设计未要求持久化）。
4. **折叠条 `--ta-rest` 为局部 token**：Turn Ledger v2 §4.14（BUG-162/P5-850）暂停中，全局 `--ta-rest` 尚未落地；本模块在 `.tfShell` 局部定义同公式变量，未来全局落地后可去重。
5. **真机/视觉未验证**：仅单测 + DOM/CSS 结构断言；未 WebUI/真机截图验证浅/深/自定义主题、RTL、360px 窄屏、中/英文案。
6. **长文本摘要在 CSS 层省略**：`buildTeammateExcerpt` 返回首行原文，不截断字符数；极长单行由 `text-overflow: ellipsis` 处理，DOM 文本仍为完整首行。

## 6. 验证与关联

- 单测：`tests/unit/renderer/team/teammateFold.test.ts`、`teammateFoldCss.test.ts`；DOM：`tests/unit/chat/teammateFold.dom.test.tsx`、`tests/unit/renderer/teammateFoldMessageList.dom.test.tsx`。
- 关联：REQ-037（Turn Activity 双展示模式）、BUG-153~161（活动摘要面板）、BUG-162（折叠主条目可见性，暂停）、BUG-164（频繁 Autocompact）、P5-853/P5-864（设计）、P5-867（实现）、MT-140、fork.49（不含）、`2.2.2-fork.50` 起包含。
