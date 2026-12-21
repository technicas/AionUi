# 内置 aionrs 后台任务 / 长命令（REQ-044）

关联：REQ-044（见 [ISSUES.md](../ISSUES.md#req-044)）、REQ-043（todo 清单卡）、MT-158。**状态：partial（aionrs `v0.2.21` `a92f8b6`（实现 `1994eae`）+ AionCore `890a662c`/`9c9cc320` + AionUi `f5747bca8`；`2.2.2-fork.60` 起包含，`2.2.2-fork.59` 及更早不含（当时 AionCore pin aionrs `v0.2.20`）；待真机 MT-158；P5-1080 跨 turn 回写已实施 AionCore `c747cc43`（8 文件 +1116/−9，未 push/未真机/未出包））**。

## 1. 触发与默认行为

- 内置 aionrs 后端会话中，模型可用以下内置工具：
  - `ExecCommand` 带 `run_in_background`：后台执行，不受默认 120s/最大 600s 前台超时限制；返回 `Command running in background with ID: <id>`。
  - `BashOutput`：按 `bash_id` 增量读取/等待（`wait`）后台输出。
  - `KillShell`：终止后台任务进程树；结果前缀 `Task ID:` / `Status:` / `Killed background task <id>` / `Background task <id> is not running:`。
  - `ListBackgroundTasks`：列出运行中/已结束任务及状态（`running`/`completed`/`failed`/`killed`）。
- AionCore 将工具结果文本桥接为 `WorkflowProgress` `background_task`（`WorkflowCard::new_background` + `ToolProgress::BackgroundTask`），`backend_output_sink.rs` 发射并保持启动调用结果为 `Running`；`LiveBackgroundTask` 让 idle scanner 在 `live_background_tasks() > 0` 时保护不回收会话。
- AionUi 经典模式工具步骤行与活动摘要块显示 background task 标题/图标/时钟/状态；跨 turn 结算产生的 `tool_group` + `background_task` 块在 `TurnActivityRow.tsx` 使用 `conversation.turnActivity.backgroundTask` 标题与对应图标。
- `2.2.2-fork.60` 起包含；`2.2.2-fork.59` 及更早不含。

## 2. 配置

无新增设置项、环境变量或开关；内置 aionrs 工具自动可用。

## 3. 代码地图

| 层                    | 位置                                                                                                                                                                                              | 说明                                                                                                                                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 工具           | `crates/aion-tools/src/{exec_command,background,background_tools}.rs`（v0.2.21 `a92f8b6`，实现 `1994eae`）                                                                                        | `run_in_background`、`BashOutput`、`KillShell`、`ListBackgroundTasks`；任务状态 running/completed/failed/killed；`aion-agent/src/bootstrap.rs` 注册                                                                                                                                                                  |
| AionCore 桥接         | `crates/aionui-ai-agent/src/capability/background_task_bridge.rs`、`backend_output_sink.rs`、`manager/aionrs/agent.rs`（`890a662c`）                                                              | 解析工具结果文本→`WorkflowProgressData`；启动调用保持 Running；error/cancel/kill/`kill_and_wait` 时 `settle_all`；`live_background_tasks()` 统计                                                                                                                                                                     |
| AionCore 跨 turn 回写 | `crates/aionui-conversation/src/{background_stream,turn_activity_persistence,turn_activity}.rs`、`crates/aionui-db/src/repository/{turn_activity,sqlite_turn_activity}.rs`（`c747cc43`，P5-1080） | `handle_card_refresh` 两分支写回旧 turn 活动快照（`find_by_block_ref` owner-scoped `instr` 匹配、只改 status/ended_at、recount、revision+1、stale/owner 不符不广播、无匹配不新建），广播 `message.turnActivity` snapshot（旧 turn；`origin="rest"` 缺省、`msg_id=assistant_msg_id`、`backend_turn_id` 省略；未真机） |
| AionCore 依赖         | `Cargo.toml`/`Cargo.lock`（`9c9cc320`）                                                                                                                                                           | 6 个 aionrs 依赖升级至 `v0.2.21`（`a92f8b6`，含 `1994eae`）                                                                                                                                                                                                                                                          |
| AionCore idle 保护    | `crates/aionui-ai-agent/src/task_manager.rs`                                                                                                                                                      | `live_background_tasks() > 0` 时 idle scanner 保护（`LiveBackgroundTask`）                                                                                                                                                                                                                                           |
| AionUi 前端           | `packages/desktop/src/renderer/pages/conversation/Messages/components/TurnActivity/TurnActivityRow.tsx`（`f5747bca8`）                                                                            | 跨 turn 结算的 `background_task` group 块标题 `/ backgroundTask` 与图标；经典模式走既有 `tool_call` 合并与 `formatToolProgress` 本地化（`backgroundTaskCard.test.ts` 覆盖）                                                                                                                                          |
| i18n                  | `conversation.turnActivity.backgroundTask`、`conversation.toolSteps.workflow.bgTask` 等（13 locale，既有键）                                                                                      | 后台任务标题/进度文案                                                                                                                                                                                                                                                                                                |

## 4. 已知限制

- **无后台进程退出主动通知**：桥接只在 `BashOutput`/`KillShell`/`ListBackgroundTasks` 结果或 error/cancel/kill/`kill_and_wait` 的 `settle_all` 时结算卡片；正常回合结束不结算，卡保持 `running`（时钟停在最后一帧 `elapsed_ms`）直到下次相关工具调用或 cancel/error。
- **idle 保护可能滞留**：若后台进程自行退出且模型不再调用上述工具，`live_count()` 保持 >0，idle scanner 持续按 `LiveBackgroundTask` 保护不回收该会话（推断自源码；未真机）。
- **旧 turn 活动快照回写（P5-1080，2026-12-21，AionCore `c747cc43`，未 push/未真机/未出包）**：原「每 turn 独立 tracker，旧 turn 活动摘要仍 running」已由 `background_stream.rs` `handle_card_refresh`（settle_only 与常规分支）调用 `write_back_card_refresh` 写回旧 turn persisted snapshot 并广播 `message.turnActivity`（kind=snapshot、turn_id=旧 turn、`hidden=false`；`origin="rest"` 缺省、`msg_id=assistant_msg_id`、`backend_turn_id` 省略）；块 ref 同时匹配 `card.call_id` 与 `bg:{task_id}`。边界：`TurnActivityTracker::finish(Done)` 的 `close_open_tool_calls` 可能已把 Running 块置 Done（终态变更仍改 Failed/Stopped 并重算 counts）；未真机前端渲染/重载一致性/断线重连 resync。
- **manager Drop / 重启重建未覆盖**：`Drop for AionrsAgentManager` 仅释放 MCP 连接，不结算后台卡/不终止子进程；bridge 状态在内存，manager 重建后原任务与卡片不恢复（未验证）。
- 未真机验证：真实 aionrs 帧经 AionCore 投影到前端全链路、Windows 进程树终止、600s 约束、后台输出文件、跨平台孤儿清理（MT-158 pending）。
- 复发/回归判据：`ExecCommand run_in_background` 被 600s 超时杀掉；启动调用未返回 `Command running in background with ID:`；卡片不结算或出现重复行；`KillShell` 后进程树残留；idle 日志无 `LiveBackgroundTask` 保护导致会话被回收；活动摘要跨 turn 块标题回落「Workflow」。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-158（`2.2.2-fork.60` 起可验；pending）。
