# 团队自动续跑与长程模式（REQ-055 Phase 1）

关联：REQ-055（见 [ISSUES.md](../ISSUES.md#req-055)）、BUG-190（转需求来源）、REQ-024（idle 回收/重建连续性，不同）、MT-193、MT-198。**状态：fixed（待验证；Phase 1 已实现：AionCore `b845e050`/`3a9de0e7`/`86fdfbf4` + AionUi `dcbccf87b`/`d8f3b8208`；`2.2.2-fork.66`起包含，`2.2.2-fork.65` 及更早不含；Phase 2 solo 显式 Goal 下一轮；状态入口自 `2.2.2-fork.70` 起并入团队标题栏：AionUi `6ab0320e4`/`8a79b3263`，见 §8，fork.69 及更早仍为旧横条 + 大卡；未真机，MT-193/MT-198 pending）**。设计稿：doc-center `01-oa-dev/reports/2026-12-23-req055-phase1-ui-design.md`（v2.2 R1–R7 对齐已归档，2026-12-23）；设计师验收 P5-1124b 通过（`%TEMP%\p1124b\report.md`）；标题栏状态改版设计 doc-center `01-oa-dev/reports/2026-12-23-p1172-autonomy-in-header-design.md`（`c2f3845`），验收 P5-1172c/P5-1172e 通过（`%TEMP%\p1172e\report.md`）。

## 1. 触发与默认行为

- **团队自动续跑（默认开启）**：团队会话 turn 正常终态（Finish）后，若任务板仍有 actionable `pending`/`in_progress` 项，团队层自动排下一轮（`WorkSource::AutoContinue`，Background 车道；`SendOrigin::AutoContinue`，wire `auto_continue`）。不弹桌面通知（通知过滤 `team_mailbox || auto_continue`）。
- **预算**：默认 50 轮 / 4 小时 / 无进展 3 次（设置可改，见 §2）；触发任一预算或任务板清空（`goal_complete`）即停止续跑。
- **Stop / 恢复**：状态条停止或取消运行 → `paused`（`user_stop`/`user_cancel`）；普通用户消息到达时清除 `paused`/`last_stop_reason` 并重置预算周期（保留 `enabled`/`long_running_mode`），该消息处理完后若任务板仍有未完成项则恢复续跑。
- **跳过条件**：有 pending 确认卡时跳过本次续跑；`enabled=false` 不续跑；`last_stop_reason` 已置（终态停止）不续跑。
- **idle cleanup 保护**：存在待自动续跑的团队会话时，idle scanner 不回收该团队运行时（`autonomy_protects_team_from_idle_cleanup`）。
- **长程模式（方案 A，用户 2026-12-23 选 A）**：用户在对话中表达「一直跑 / 别停 / 直到没有为止」意图时，模型调用 `team_request_long_running` → 前端在标题栏状态 pill 显示 pending（「长程模式等待确认」）并在其锚定弹层给出确认说明（预算与可 Stop；原 `MessageTeamLongRunConfirm` 大卡自 P5-1172 起删除）→ 用户同意（`POST /api/teams/{id}/autonomy/long-running/decision`）后开启 `long_running_mode`；开启后任务板为空不立即停（同预算/无进展/Stop 约束），界面 pill（running）与停止入口可见；`team_stop_long_running` 或 Stop 暂停并清除模式；拒绝（decline）不开启、不写 `last_stop_reason`（只发事件 + 本地 resolved；`d8f3b8208`）。
- 两种模式（团队任务板续跑默认开启、长程模式）共用同一状态机/预算。

## 2. 配置

| 配置键（`PUT /api/settings/client`）  | 默认   | 范围  | 说明                                  |
| ------------------------------------- | ------ | ----- | ------------------------------------- |
| `team.autoContinue.enabled`           | `true` | bool  | 团队自动续跑总开关（设置页 4 行之一） |
| `team.autoContinue.maxTurns`          | 50     | 1–500 | 续跑轮数预算                          |
| `team.autoContinue.maxWallClockHours` | 4      | 1–72  | 墙钟预算（小时）                      |
| `team.autoContinue.maxNoProgress`     | 3      | 1–20  | 无进展连续次数上限                    |

- 设置页路径：设置 → 团队（`SystemModalContent` 新增 4 行，`TeamAutoContinueNumberRow`）：主开关 + 三轮/小时/无进展预算数字行；前端归一化 + 越界钳制提示（`teamAutoContinueClamped` 等 48 键 ×13 locale）；服务端校验拒绝时回滚（`configService`）。
- 关闭开关后相关预算行禁用；后端 `team_autonomy_enabled_from_preferences` 缺省 true。

## 3. 状态机、API、事件与工具

- 持久化：迁移 049 `crates/aionui-db/migrations/049_add_team_autonomy_state.sql` 新增 additive 表 `team_autonomy_state`（每团队一行：`enabled`、`paused`、`pause_reason`、`long_running_mode`、`pending_long_running_request_id/reason/requested_at`、`turns_used`、`wall_clock_started_at`、`no_progress_count`、`last_progress_fingerprint`、`last_continue_at`、`last_stop_reason`、`updated_at`；缺行=默认 enabled/active/零预算）。
- 状态机：`crates/aionui-team/src/autonomy.rs`（决定继续/停止；`reset_epoch`/`resume_epoch`/`apply_stop`；停止原因枚举 `AutonomyStopReason` 在 `crates/aionui-api-types/src/team.rs:1247-1285`：`goal_complete`/`max_turns`/`max_wall_clock`/`no_progress`/`error_terminal`/`user_stop`/`user_cancel`/`long_running_declined`；暂停原因常量 `user_stop`/`user_cancel`）。
- 看门狗：`crates/aionui-team/src/service/autonomy.rs`（`spawn_autonomy_watchdog`，30s 默认 tick + immediate；每会话评估、续跑、idle cleanup 保护、用户消息恢复、cancel 暂停）。
- API（`crates/aionui-team/src/routes.rs:300-307`）：`GET/PATCH /api/teams/{id}/autonomy`、`POST /api/teams/{id}/autonomy/stop`、`POST /api/teams/{id}/autonomy/long-running/decision`。
- 事件（`crates/aionui-team/src/events.rs:50-57`）：`autonomy.continued`、`autonomy.stopped`、`autonomy.longRunningRequested`、`autonomy.stateChanged`。
- 团队工具（`crates/aionui-team/src/mcp/server.rs:616-617`，AnyTeamAgent）：`team_request_long_running`、`team_stop_long_running`（`mcp/tools.rs:164-167`）。
- 前端状态派生：`pages/team/hooks/teamAutonomyView.ts`（`deriveTeamAutonomyBarState` 八态：`hidden / pending / approved / running / paused / stopped / rejected / expired`，含 stopped 原因文案、dismiss 键 `confirmDismissKey`/`view.dismissKey`）；`hooks/useTeamAutonomy.ts`（订阅 4 事件、Stop/Resume、30s 倒计时刷新）；`TeamAutonomyStatus`（`pages/team/components/TeamAutonomyStatus.tsx`，挂在 `TeamPage.headerExtra` 首项，P5-1172 起取代旧 `TeamAutonomyBar`）：26px pill + 锚定弹层（Portal + `computePanelPosition`，8 态 / 三档密度 wide≥920 / compact 760–919 / icon<760（按 `.chat-layout-header` 边框盒宽）/ 停止、继续、待确认开启/暂不续跑、dismiss、预算 chips、live-region 播报；旧横条与 `MessageTeamLongRunConfirm` 大卡已删）。

## 4. 代码地图

| 层                      | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AionCore 状态机         | `crates/aionui-team/src/autonomy.rs`、`crates/aionui-api-types/src/team.rs`（DTO/预算/原因枚举 `:1121-1375`、`:1247-1285`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| AionCore 服务/看门狗    | `crates/aionui-team/src/service/autonomy.rs`、`session.rs`、`work_coordinator/{coordinator.rs,model.rs}`、`work_source.rs:44,65,118`、`event_loop.rs`、`routes.rs:300-307`                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| AionCore 存储/设置/起源 | `crates/aionui-db/migrations/049_add_team_autonomy_state.sql`、`repository/sqlite_team_autonomy.rs`、`crates/aionui-system/src/routes.rs`（client prefs 校验）、`crates/aionui-conversation/src/turn_delivery.rs:45,57,70`（`SendOrigin::AutoContinue`）                                                                                                                                                                                                                                                                                                                                                                                            |
| AionCore 工具/事件      | `crates/aionui-team/src/mcp/server.rs:616-617`、`mcp/tools.rs:164-167`、`aionui-team-prompts/src/tools.rs:97-98`、`events.rs:50-57`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| AionCore CLI 接线       | `crates/aionui-app/src/cli.rs`（`TeamCommand::RequestLongRunning`/`StopLongRunning`）、`crates/aionui-app/src/commands/cmd_team.rs`（分发 `request-long-running`/`stop-long-running`）；测试 `cli.rs` `every_registry_tool_has_a_wired_team_cli_subcommand`、`tests/team_cli_e2e.rs`、`commands/cmd_team_stdio.rs`                                                                                                                                                                                                                                                                                                                                  |
| AionUi UI               | `pages/team/components/TeamAutonomyStatus.tsx`（+`.module.css`，标题栏 pill + 弹层）、`pages/team/hooks/{teamAutonomyView.ts,useTeamAutonomy.ts,useTeamLongRunConfirm.ts,useTeamAutoContinueConfig.ts}`、`pages/team/TeamPage.tsx`、`pages/team/components/TeamChatView.tsx`（旧 `TeamAutonomyBar`/`MessageTeamLongRunConfirm` 已删）                                                                                                                                                                                                                                                                                                               |
| AionUi 设置/通知/i18n   | `components/settings/SettingsModal/contents/SystemModalContent/{index.tsx,TeamAutoContinueNumberRow.tsx}`、`hooks/system/notification/{browserNotificationCore.ts,useDesktopTurnNotification.ts}`、`common/config/configKeys.ts`、`common/adapter/ipcBridge.ts`、`common/types/team/teamTypes.ts`、48 键 ×13 locale                                                                                                                                                                                                                                                                                                                                 |
| 测试                    | AionCore：`crates/aionui-team/tests/session_service_integration.rs:9164-9552`（10 条）、`autonomy.rs` 单测、`aionui-api-types/src/team.rs` 单测、`aionui-system/src/routes.rs` 单测；AionUi：`TeamAutonomyStatus.dom.test.tsx`、`teamAutonomyLocales.test.ts`、`teamAutonomyView.test.ts`、`useTeamAutonomy.dom.test.ts`、`useTeamLongRunConfirm.dom.test.ts`、`useTeamAutoContinueConfig.dom.test.ts`、`teamAutoContinueConfig.test.ts`、`TeamAutoContinueNumberRow.dom.test.tsx`、`TeamPageWarmup.dom.test.tsx`、`TeamChatView.dom.test.tsx`、`useDesktopTurnNotification.dom.test.tsx`、`SystemModalContent.dom.test.tsx`（旧横条/大卡测试已删） |

## 5. 已知限制与未验证

- 范围：本轮仅 Phase 1（团队调度闭环 + 长程模式）；**solo 显式 Goal（Phase 2）未做**，下一轮。
- `2.2.2-fork.66` 起可验（AionCore `b845e050`/`3a9de0e7`/`86fdfbf4` 已 push `80fbabf6..86fdfbf4`）；未真机（MT-193 pending）。
- 未验证：跨进程重启后的状态恢复、挂起长程确认卡/过期处理、真实 watchdog tick（30s）、idle cleanup 真进程保护、真实模型触发 `team_request_long_running`、桌面通知过滤真机、13 locale/窄屏/RTL 真机表现。
- 自动续跑仅由任务板（pending/in_progress）与长程模式驱动，不对任务板为空且未开长程模式的团队续跑；桌面通知仅过滤 `team_mailbox || auto_continue`，其它回合不变。
- 长程模式确认卡状态驱动（`pending_long_running_request` 持久化），decline 不写 `last_stop_reason`（只发事件 + 本地 resolved）。
- P5-1172 标题栏状态改版（`2.2.2-fork.70` 起）：未真机 Electron 目验（920/919/760/759 实测 `data-density` 与拖动不翻档、hover 状态色、深色、RTL、窄屏/移动端 Portal icon 档、弹层锚定/上翻、键盘/读屏）；P2/观察 backlog：弹层首帧 `{left:8, top:60}` 再跳锚点（可选 `useLayoutEffect`）、`approved` 可能双播报（可见 pill `role='status'` + sr-only）、stopped dismiss 后空 `headerExtra` wrapper（无视觉影响）。旧 `TeamAutonomyBar`/`MessageTeamLongRunConfirm` 已删除，不再存在旧 UI。

## 6. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-193（`2.2.2-fork.66`起可验；pending）：团队自动续跑、预算停止、Stop→paused→用户消息恢复、idle 保护/通知、长程模式确认卡/同意/拒绝/停止工具、预算设置 4 行、状态条与两类文案、窄屏/深色/RTL/13 locale；标题栏状态 pill/弹层改版见 MT-198（`2.2.2-fork.70` 起可验；pending，替代 MT-193 的旧状态条/确认卡 UI 部分）。

## 7. 实现缺口与门禁修复记录（2026-12-23，fork.66）

- 范围：REQ-055 Phase 1 的 AionCore 已推范围 `80fbabf6..86fdfbf4` 共 3 提交：`b845e050`（实现，34 文件 +3086/−57）、`3a9de0e7`（测试期望 18→20 + stdio description 同步，3 文件 +5/−5）、`86fdfbf4`（CLI 接线，2 文件 +4）。
- 第 1 次门禁失败：`crates/aionui-app/tests/team_cli_e2e.rs:36` 断言团队工具数 18、实测 20（`team capabilities` 输出）——REQ-055 新增 `team_request_long_running`/`team_stop_long_running` 后测试期望过期（`cmd_team_stdio.rs:1033` 同 18）；修复 `3a9de0e7` `fix(test): sync team tool registry assertions and stdio descriptions to 20 tools`（`cmd_team_stdio.rs` 18→20 + 两条 stdio description 同步、`team_cli_e2e.rs` 18→20、`mcp_server_integration.rs` 测试名 `tools_list_returns_all_18_tools`→`tools_list_returns_all_20_tools`）。
- 第 2 次门禁失败：`crates/aionui-app/src/cli.rs:1191`（修复前版本行号）`cli::tests::every_registry_tool_has_a_wired_team_cli_subcommand` 断言失败（`` `{}` is advertised by tool {} but is not wired into TeamCommand ``）——两个新工具在共享 registry 声明了 `cli_command`（`request-long-running`/`stop-long-running`），但 `TeamCommand` 枚举与 `cmd_team.rs` 分发未接线（属 P5-1122 实现遗漏）；修复 `86fdfbf4` `fix(cli): wire team long-running subcommands into TeamCommand`（`cli.rs` +2 枚举、`cmd_team.rs` +2 分发 `call_tool`；2 文件 +4）。
- 上述两次失败均已修复并推送；本记录为赛后回写，未复跑门禁。

## 8. 状态入口并入团队标题栏（P5-1172 系列，fork.70 起）

- 范围：P5-1172（设计 v2，doc-center `2026-12-23-p1172-autonomy-in-header-design.md`，`c2f3845`）把自动续跑状态从 tabs 下的独立横条改为团队标题栏 pill + 锚定弹层；实现 AionUi 本地 `6ab0320e4`（31 文件 +2651/−1349）+ `8a79b3263`（3 文件 +72/−4：P1-1 边框盒密度阈值、P1-1 回退、P2-1 hover 状态色），未 push；`2.2.2-fork.70` 起包含，fork.69 及更早仍为旧横条 + 大卡。
- 变更要点：新增 `TeamAutonomyStatus.tsx`（+`.module.css`）挂 `TeamPage.headerExtra` 首项、无状态 `return null`；删除 `TeamAutonomyBar.{tsx,module.css}`、`MessageTeamLongRunConfirm.{tsx,module.css}` 与旧测试；`TeamChatView` 去掉大卡/确认卡分支；`useTeamLongRunConfirm.ts` 类型迁至 `teamAutonomyView.ts`；`teamAutonomyView.ts` 八态；三档密度按 `.chat-layout-header` 边框盒宽（wide ≥920 / compact 760–919 / icon <760）；弹层 Portal + `computePanelPosition`（RTL/上翻/夹紧）；dismiss 键与 toast 沿用；13 locale `team.autonomy` 32 键（+8）、`team.longRunConfirm.noteStop` 改文案；`i18n-keys.d.ts` +8。
- 验收：P5-1172c 有条件通过（P0=0/P1=1/P2=2/观察 3）；P5-1172e 复核通过（P0=0/P1=0/P2=1 未做可选 + 观察 2 未变）：headless 17 宽度 17/17 与设计一致（920→wide、919→compact、760→compact、759→icon），4 文件 97 passed（与实现方自报 34/97 一致）。
- 未验证：未真机 Electron 目验（宽度边界 `data-density`、拖动不翻档、hover、深色、RTL、窄屏/移动端 Portal、弹层锚定/首帧、键盘/读屏、对比度）；未跑 tsc/oxlint/oxfmt（P5-1172e 依实现方自报 + 静态核对）。
