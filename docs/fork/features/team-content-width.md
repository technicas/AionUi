# 内容宽度 4 档（所有会话）+ 设置入口（REQ-062）

关联：REQ-062（见 [ISSUES.md](../ISSUES.md#req-062)）、REQ-055（[team-autonomy.md](./team-autonomy.md)）、[team-runtime.md](./team-runtime.md)、BUG-213（团队页列身背景）、MT-223、MT-224。**状态：fixed（待验证；fork.80：AionUi `2ce93d5c4`（P5-1435；26 文件 +614/−30；团队页内容宽度 + 设置 → 系统；设计师验收 P5-1449 通过；门禁 P5-1455 PASS，push `7637ae710..b4c825620`；`2.2.2-fork.80` 起包含，安装包 sha256 `020aaf86…`）；fork.81：2026-12-25 语义扩展 P5-1486 AionUi `3f3c3d242`（`feat(chat): apply content width to all conversations and move setting to appearance (P5-1467)`；34 文件 +767/−373；内容宽度扩到所有会话 + 移至设置 → 外观 + `chat.contentWidth` 兼容读旧 `team.contentWidth`；设计 p1467 + 批复 §8；设计师验收 P5-1503 通过（P0=0/P1=0/P2=0/P3=3；复跑 7 文件 85 passed、回归 75 文件 765 passed；`%TEMP%\p1503\report.md`）；`2.2.2-fork.81` 起为「所有会话」版，fork.80 及更早为「仅团队页」版；未真机 MT-223/MT-224 pending）**。

## 1. 触发与默认行为

- **档位**：**窄 720 / 中 960（默认）/ 宽 1200 / 满宽（不限制）**（`CONTENT_WIDTH_PX`：`narrow=720`、`medium=960`、`wide=1200`；`full=null`；`useContentWidth.ts:13,19-23,32-33`）。
- **默认/旧键**：`resolveContentWidth(stored, legacy)` 新键合法优先 → 旧 `team.contentWidth` 合法 → `medium`（`useContentWidth.ts:36-37`）；缺省/非法/损坏一律 `medium`（`normalizeContentWidth` `:28-29`）。
- **范围（所有会话中间列）**：单聊 ACP / aionrs（`ChatConversation.tsx:260-277`、`:460` 两出口包 `ChatContentWidthFrame`，testId `chat-content-measure`）、活动摘要（同一消息容器）、团队成员聊天与团队页三视图（`TeamPage.tsx:1085-1092`、`:1103-1126`、`:1130-1213`，testId `team-content-measure`，`team-content-stage` 保留）、旧只读会话（`LegacyReadOnlyConversation.tsx:20,41` 补 `CHAT_SURFACE_CONTAINER_CLASS`，frame 内含 `.chat-surface-container`）。
- **限宽容器**：`ContentWidthFrame`（`components/layout/ContentWidthFrame.tsx`；`data-testid` `:29`、`data-width-mode` `:30`、`data-max-width` `:31`；`flex:1 1 0` + `max-width` + `margin-inline:auto`，两侧留白同 `--color-bg-1`，无边线/阴影/卡片）。
- **团队页三视图**（沿用 fork.80 语义）：看板控制条+列簇+列头成员行同宽（列仍 288px、超宽横向滚动条贴列）；单聊列；并行 scroller（`teamColumnStyle` 不变，列宽=`min(stage, 档位)` ÷ 可见列数）；并行重锚 active 列；`TeamTabs` 外层全宽、内层对齐 measure（`contentWidthMaxWidth`/`ContentWidth` 类型改名）。
- **响应式**：`min(100%, 档位)` 窄窗自动铺满；移动端 `isMobile ? 'full' : preference`（`ChatContentWidthFrame.tsx:17-19`；`TeamPage.tsx:581-582`）。
- **切换**：仅改 style，不 remount、无宽度过渡动画；单聊保 `scrollTop`；滚动条在限宽列右缘（不改 `-mx-20px` 与 `messages.css`）。
- **不动**：`ChatLayout` 标题行、App 左侧栏、右侧工作区/Explorer/Preview、看板列宽 288px、`teamColumnStyle`、`chat-surface-fluid`、后端（零代码；无 DB/迁移/协议/WS）。
- **相关修复（BUG-213）**：团队页列身统一 `bg-1`（去 4% 身份色混底，`TeamPage.tsx:460`；P5-1491 `851a4f951`）。

## 2. 配置与持久化

| 项       | 值                                                                                                                                                       | 说明                                                                                       |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 配置键   | `chat.contentWidth`（`configKeys.ts:57`，fork.81 新键）；旧 `team.contentWidth`（`configKeys.ts:38`）仅兼容读                                            | 类型 `'narrow' \| 'medium' \| 'wide' \| 'full' \| undefined`；缺省/非法→`medium`           |
| 读取     | `useContentWidth`（`hooks/config/useContentWidth.ts`）：`useConfig(CONTENT_WIDTH_CONFIG_KEY)` `:40` + `useConfig(LEGACY_CONTENT_WIDTH_CONFIG_KEY)` `:41` | 新键合法优先 → 旧键合法 → `medium`（`:36-37`）                                             |
| 写入     | `setStored(width)` → `GET/PUT /api/settings/client`；失败回退 `configService.setLocal(CONTENT_WIDTH_CONFIG_KEY, width)`（`:43-51`）                      | **只写新键**；旧键保留不删                                                                 |
| 选项     | `narrow` / `medium` / `wide` / `full`                                                                                                                    | `DEFAULT_CONTENT_WIDTH='medium'` `:13`；无独立「恢复默认」按钮（选项「中（默认）」即恢复） |
| 旧值升级 | fork.80 曾设 `team.contentWidth='wide'` 且无新键 → 仍按「宽」（1200）生效；点选后写新键                                                                  | `resolveContentWidth` 6 行矩阵（`useContentWidth.dom.test.ts`）                            |
| 生效     | 设置选中即写 → 订阅者同步更新                                                                                                                            | 即时生效；不 remount、无动画                                                               |

- 无环境变量/CLI 参数；不改 AionCore `config.toml`；`chat.contentWidth` 为前端 client preference。

## 3. 设置入口与 i18n

- **入口**：设置 → 外观（`AppearanceModalContent/index.tsx`，弹窗与 `/settings/appearance` 共用）：最下方「缩放」卡同卡第二行 `PreferenceRow label=settings.contentWidth`（`:118`；位于缩放行 `:115` 之后），`Radio.Group` 4 项（`:122-140`）：窄 / 中（默认）/ 宽 / 满宽；组 `data-testid='content-width'`（`:125`），单项 `content-width-narrow|medium|wide|full`（`:128/:131/:134/:137`）；系统 tab 该行已删（`SystemModalContent` 无 `Radio`）。
- **i18n**：**6 键 × 13 locale = 78 条**（flat `settings.contentWidth` / `settings.contentWidthDesc` / `settings.contentWidthNarrow` / `...Medium` / `...Wide` / `...Full`；`packages/desktop/src/renderer/services/i18n/locales/<13 locale>/settings.json`；`i18n-keys.d.ts:2418-2423`）；文案按 p1467 §4.3 逐格一致（zh-CN：`会话内容宽度`；en-US：`Conversation content width`）；旧 `settings.teamContentWidth*` 已删（仅测试负数断言残留）。
- 13 locale：zh-CN、zh-TW、en-US、de-DE、es-ES、fa-IR、fr-FR、ja-JP、ko-KR、pt-BR、ru-RU、tr-TR、uk-UA。

## 4. 代码地图（AionUi `3f3c3d242` 实测；P5-1503 复核）

| 层             | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 说明                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 档位/配置 hook | `packages/desktop/src/renderer/hooks/config/useContentWidth.ts`（`CONTENT_WIDTH_OPTIONS` `:11`、`DEFAULT_CONTENT_WIDTH` `:13`、`CONTENT_WIDTH_CONFIG_KEY` `:15`、`LEGACY_CONTENT_WIDTH_CONFIG_KEY` `:16-17`、`CONTENT_WIDTH_PX` `:19-23`、`normalizeContentWidth` `:28-29`、`contentWidthMaxWidth` `:32-33`、`resolveContentWidth` `:36-37`、`useContentWidth` `:39-54`）                                                                                              | 归一/取 px/双读新旧键/只写新键                                                          |
| 限宽容器       | `packages/desktop/src/renderer/components/layout/ContentWidthFrame.tsx`（props `width/className/testId/children`；`data-testid` `:29`、`data-width-mode` `:30`、`data-max-width` `:31`）                                                                                                                                                                                                                                                                               | 通用居中限宽 frame（`testId` 可传）                                                     |
| 单聊 frame     | `packages/desktop/src/renderer/pages/conversation/components/ChatContentWidthFrame.tsx`（`useContentWidth` `:17`、`isMobile` `:18`、`width` `:19`、`ContentWidthFrame testId='chat-content-measure'` `:21`）                                                                                                                                                                                                                                                           | 包 `ChatConversation` 两出口（`ChatConversation.tsx:260-277/460`）                      |
| 旧只读         | `packages/desktop/src/renderer/pages/conversation/platforms/legacy/LegacyReadOnlyConversation.tsx`（import `:20`、`CHAT_SURFACE_CONTAINER_CLASS` `:41`）                                                                                                                                                                                                                                                                                                               | 旧只读会话纳入限宽                                                                      |
| 团队页         | `packages/desktop/src/renderer/pages/team/TeamPage.tsx`（import `:31`、`useContentWidth` `:581-582`；三视图 `ContentWidthFrame testId='team-content-measure'` `:1085-1092/:1103-1126/:1130-1213`）；`TeamTabs.tsx`（`:16/:327` 改用 `contentWidthMaxWidth`/`ContentWidth`）                                                                                                                                                                                            | 三视图/响应式/重锚                                                                      |
| 设置入口       | `packages/desktop/src/renderer/components/settings/SettingsModal/contents/AppearanceModalContent/index.tsx`（`PreferenceRow` `:36`、`useContentWidth` `:72`、缩放行 `:115`、内容宽度行 `:118`、`data-testid='content-width'` `:125`、4 项 `:128-138`）                                                                                                                                                                                                                 | 设置 → 外观「缩放」卡第二行                                                             |
| config key     | `packages/desktop/src/common/config/configKeys.ts`（旧 `'team.contentWidth'` `:38` 兼容读；新 `'chat.contentWidth'` `:57`）                                                                                                                                                                                                                                                                                                                                            | 类型映射                                                                                |
| i18n           | 13 locale `settings.json`（6 键）；`i18n-keys.d.ts:2418-2423`                                                                                                                                                                                                                                                                                                                                                                                                          | 78 条 + 类型；旧 6 键已删                                                               |
| 测试           | `tests/unit/renderer/contentWidthFrame.dom.test.tsx`、`tests/unit/renderer/conversation/chatContentWidthFrame.dom.test.tsx`、`tests/unit/renderer/hooks/useContentWidth.dom.test.ts`、`tests/unit/settings/AppearanceModalContent.dom.test.tsx`、`tests/unit/settings/SystemModalContent.dom.test.tsx`、`tests/unit/settings/contentWidthLocales.test.ts`、`tests/unit/renderer/team/TeamTabs.dom.test.tsx`（P5-1503 复跑 7 文件 85 passed / 回归 75 文件 765 passed） | 旧 `teamContentMeasure`/`useTeamContentWidth`/`teamContentWidthLocales` 测试已改名/删除 |

## 5. 已知限制

- 影响所有会话中间列（单聊 ACP/aionrs、活动摘要、团队成员聊天、团队页三视图、旧只读）；`ChatLayout` 标题行、左右栏、看板列宽 288px、`teamColumnStyle`、`chat-surface-fluid` 不变。
- 旧键 `team.contentWidth` 仅兼容读、不再写入、不删除；旧键合法且新键缺失/非法时仍按旧值生效；写入失败回退内存值（不阻断视图更新）。
- 设置持久化走 `/api/settings/client`（一次请求往返）；移动端（<768 / `isMobile`）固定满宽；桌面窄窗 `min(100%, 档位)` 自动铺满。
- 滚动条在限宽列右缘（不改 `-mx-20px`）；切换无过渡动画。
- 团队页列身统一 `bg-1`（BUG-213，`851a4f951`；同时修复深色自定义主题偏红）。
- 未真机（MT-223/MT-224 pending；真机按 p1492 A 组 A-01..A-25 与 B 组 B-01..B-07）。
- 复发/回归判据：`chat-content-measure` 缺失或宽非 720/960/1200/中间列；外观无 `content-width` 或系统 tab 仍有该行；`team.contentWidth` 旧值未生效/被清；写入仍写旧键；旧只读会话行宽不一致；`contentWidth*` 文案残留「团队页」或 13 locale 缺键；`team-content-measure` 丢失或团队页出现第二个 measure。

## 6. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-223（4 档 / 所有会话 / 三视图 / TeamTabs / 移动端 / 切换）与 MT-224（设置 → 外观持久化 + 旧值保留 + 13 locale）（`2.2.2-fork.81` 起可验；pending；p1492 A 组）。
