# 团队页内容宽度 4 档 + 设置入口（REQ-062）

关联：REQ-062（见 [ISSUES.md](../ISSUES.md#req-062)）、REQ-055（[team-autonomy.md](./team-autonomy.md)）、[team-runtime.md](./team-runtime.md)、MT-223、MT-224。**状态：fixed（待验证；AionUi `2ce93d5c4`（P5-1435；26 文件 +614/−30；设计 `D:\AionUi\design-drafts\p1434\design.md` + Lead 批复 §9）；设计师验收 P5-1449 通过（P0=0/P1=0/P2=0/P3=5；定向 vitest 199 passed/0 failed；`%TEMP%\p1449\report.md`；无独立代码复核）；门禁 P5-1455 PASS（日志 `%TEMP%\aionui-gate-AionUi\gate-20261225-005831.log`：`Test Files 730 passed (730)`、`Tests 7591 passed | 3 skipped (7594)`、`138.03s`；push `7637ae710..b4c825620`；run 00:58:31→01:01:06，约 2m35s）；`2.2.2-fork.80` 起包含（已出包 `2.2.2-fork.80`（安装包 sha256 `020aaf86…`）），fork.79 及更早不含；未真机 MT-223/MT-224 pending）**。

## 1. 触发与默认行为

- **档位**：团队页中间内容（活动看板与成员对话）套一个居中限宽列；档位值 **窄 720 / 中 960（默认）/ 宽 1200 / 满宽（不限制）**（`TEAM_CONTENT_WIDTH_PX`：`narrow=720`、`medium=960`、`wide=1200`；`full=null`）。
- **默认**：未配置/非法/损坏值一律归一为 **`medium`（960）**（`normalizeTeamContentWidth`）；`full` 与 fork.79 现状完全一致（无上限）。
- **限宽容器**：`TeamContentMeasure`（`data-testid='team-content-measure'`、`data-width-mode={tier}`、`data-max-width={720|960|1200|none}`）：`flex: 1 1 0` + `max-width` + `margin-inline: auto`，两侧留白沿用同 `--color-bg-1`（无边线/阴影/卡片化）。
- **三视图同限宽**（`TeamPage`）：看板 `TeamActivityView`（控制条 + 列簇 + 列头成员行同宽；列仍固定 288px，超宽横向滚动条贴列）；单聊 `AssistantChatSlot` 聊天列；并行视图 scroller（`teamColumnStyle` 不变 → 列宽 = `min(stage, 档位)` ÷ 可见列数）。并行视图在 `contentWidth` 变化时重锚 active 成员列（`scrollColumnIntoView`）。
- **TeamTabs**：外层 bar 背景/边框保持全宽；内层成员标签行对齐 measure（`maxWidth` + `marginInline:auto` + `width:100%`；未传 `contentWidth` prop 时保持原全宽）。
- **响应式**：`min(100%, 档位)` 在 stage 小于档位时自然铺满；**移动端（`isMobile` / <768）强制 `full`**；无额外断点。
- **切换**：仅改 style，不 remount、无 width 过渡动画；单聊保 `scrollTop`、并行重锚 active 列、筛选/排序/成员选择/viewMode 不重置。
- **不动**：标题行（团队名 + 长程 pill + 技能 + 视图切换）、App 左侧栏、右侧工作区/Explorer/Preview、看板列宽 288px、`teamColumnStyle` 公式、`chat-surface-fluid` 规则、普通会话/项目会话、TeamViewMode 记忆、后端。
- **AionCore / AionUi 后端**：零代码（纯前端；`/api/settings/client` 既有接口；无 DB/迁移/协议/WS 变化）。

## 2. 配置与持久化

| 项     | 值                                                                                                                 | 说明                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| 配置键 | `team.contentWidth`（`configKeys.ts:38`）                                                                          | 类型 `'narrow' \| 'medium' \| 'wide' \| 'full' \| undefined`；缺省/非法→`medium` |
| 读取   | `useConfig('team.contentWidth')`（新 hook `useTeamContentWidth`）                                                  | 订阅者：`TeamPage`、`TeamTabs`（`contentWidth` prop）、`SystemModalContent`      |
| 写入   | `setStored(width)` → `GET/PUT /api/settings/client`；失败回退 `configService.setLocal('team.contentWidth', width)` | 与 `team.parallelColumns`/`team.autoContinue.*` 同机制；非 localStorage 直存     |
| 选项   | `narrow` / `medium` / `wide` / `full`                                                                              | 默认 `medium`；无独立「恢复默认」按钮（选项「中（默认）」即恢复）                |
| 生效   | 设置选中即写 → 订阅者同步更新                                                                                      | 即时生效；不 remount、无动画                                                     |

- 无环境变量/CLI 参数；不改 AionCore `config.toml`；`team.contentWidth` 为前端 client preference。

## 3. 设置入口与 i18n

- **入口**：设置 → 系统，`PreferenceRow`（`SystemModalContent` `preferenceItems`）位于 `crossSessionMessage`（`:491`）与 `teamParallelColumns`（`:525`）之间；`Radio.Group type='button' size='small'` 4 项（`:509-520`）：窄 / 中（默认）/ 宽 / 满宽；组 `data-testid='team-content-width'`（`:507`），单项 `team-content-width-narrow|medium|wide|full`（`SystemModalContent/index.tsx:497-523`）。
- **i18n**：新增 **6 键 × 13 locale = 78 条**（flat `settings.teamContentWidth` / `settings.teamContentWidthDesc` / `settings.teamContentWidthNarrow` / `...Medium` / `...Wide` / `...Full`；`packages/desktop/src/renderer/services/i18n/locales/<13 locale>/settings.json`；`i18n-keys.d.ts:3222-3227` 由 `generate-i18n-types.js` 更新）；文案按 p1434 §3.4 逐字（zh-CN：`团队页内容宽度` / `窄` / `中（默认）` / `宽` / `满宽`；en-US：`Team page content width` / `Narrow` / `Medium (default)` / `Wide` / `Full width`）。
- 13 locale：zh-CN、zh-TW、en-US、de-DE、es-ES、fa-IR、fr-FR、ja-JP、ko-KR、pt-BR、ru-RU、tr-TR、uk-UA。

## 4. 代码地图（AionUi `2ce93d5c4` 实测）

| 层            | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 说明                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 档位常量/hook | `packages/desktop/src/renderer/pages/team/hooks/useTeamContentWidth.ts`（`TEAM_CONTENT_WIDTH_OPTIONS` `:11`、`DEFAULT_TEAM_CONTENT_WIDTH='medium'` `:13`、`TEAM_CONTENT_WIDTH_PX` `:15-19`、`normalizeTeamContentWidth` `:22-25`、`teamContentWidthMaxWidth` `:28-29`、`useTeamContentWidth` `:31-45`；`useConfig('team.contentWidth')` `:32`、失败回退 `configService.setLocal` `:38`）                                                                             | 归一/取 px/读写 `team.contentWidth`                  |
| 限宽容器      | `packages/desktop/src/renderer/pages/team/components/TeamContentMeasure.tsx`（`data-testid='team-content-measure'` `:26`、`data-width-mode` `:27`、`data-max-width` `:28`；`className` `flex-1` `:29`、`style` `:30`）                                                                                                                                                                                                                                               | 居中 `flex:1 1 0` + `maxWidth` + `marginInline:auto` |
| 团队页        | `packages/desktop/src/renderer/pages/team/TeamPage.tsx`（`useTeamContentWidth()` `:581`、`isMobile ? 'full' : contentWidthPref` `:582`；stage `data-testid='team-content-stage'` `:1080`、`data-width-mode={contentWidth}` `:1081`；三视图包 `TeamContentMeasure` `:1085/:1103/:1130`；并行重锚 effect 依赖 `contentWidth` `:950`；`TeamTabs contentWidth={contentWidth}` `:990`）                                                                                   | 三视图/响应式/重锚                                   |
| TeamTabs      | `packages/desktop/src/renderer/pages/team/components/TeamTabs.tsx`（`contentWidth?: TeamContentWidth` `:327`、解构 `:349`；内层行 style `:645-646`）                                                                                                                                                                                                                                                                                                                 | 内层对齐 measure、外层全宽                           |
| 设置入口      | `packages/desktop/src/renderer/components/settings/SettingsModal/contents/SystemModalContent/index.tsx`（`useTeamContentWidth` `:86`、`key: 'teamContentWidth'` `:497`、`data-testid='team-content-width'` `:507`、4 项 `:509-520`）                                                                                                                                                                                                                                 | 设置 → 系统 — 团队显示项                             |
| config key    | `packages/desktop/src/common/config/configKeys.ts`（`'team.contentWidth'` `:38`）                                                                                                                                                                                                                                                                                                                                                                                    | 类型映射                                             |
| i18n          | 13 locale `settings.json`（6 键）；`i18n-keys.d.ts`（`settings.teamContentWidth*` 6 行 `:3222-3227`）                                                                                                                                                                                                                                                                                                                                                                | 78 条 + 类型                                         |
| 测试          | `tests/unit/renderer/team/teamContentMeasure.dom.test.tsx`、`tests/unit/renderer/team/useTeamContentWidth.dom.test.ts`、`tests/unit/settings/teamContentWidthLocales.test.ts`、`tests/unit/settings/SystemModalContent.dom.test.tsx`、`tests/unit/renderer/team/TeamTabs.dom.test.tsx`、`tests/unit/renderer/team/TeamPageWarmup.dom.test.tsx`（6 文件，随 `2ce93d5c4` 新增/改动；P5-1449 复跑定向 vitest 199 passed/0 failed（14 文件；`%TEMP%\p1449\report.md`）） | T1–T10（p1434 §5）                                   |

## 5. 已知限制

- 仅影响团队页中间列；会话内普通聊天/项目会话、标题行、左右栏不受影响；看板列宽仍 288px、`teamColumnStyle` 不变。
- 设置持久化走 `/api/settings/client`（与 `teamParallelColumns` 一致：点选后需一次请求往返，团队页随即更新；失败回退 `setLocal` 内存值）。
- 移动端（<768）固定满宽；桌面窄窗时 `min(stage, 档位)` 自动铺满，不出现横向溢出。
- 切换无过渡动画（瞬时重排，reduced-motion 天然满足）；不改 `chat-surface-fluid` 容器查询。
- 看板横向滚动条贴列；并行两端箭头在 measure 两缘；空状态同宽。
- 未真机（MT-223/MT-224 pending）；真机按 p1434 §6 A1–A16。
- 复发/回归判据：档位不生效/宽度非 720/960/1200/满宽；默认非「中」；刷新或重启后设置丢失；非法值导致空/错位而非回退 medium；移动端未满宽或桌面窄窗溢出；切换后滚动位/筛选/视图被重置；13 locale 缺失键或显示键名；TeamTabs 外层被裁边或内层未对齐。

## 6. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-223（4 档/三视图/TeamTabs/移动端/切换）与 MT-224（设置持久化 + 13 locale）（`2.2.2-fork.80` 起可验；pending）。
