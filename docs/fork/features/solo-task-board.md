# 内置 aionrs solo 任务板与统一后台任务入口（P5-1258 / P5-1263）

关联：P5-1258 设计（doc-center `2026-12-24-p1258-solo-task-board-design.md`）、P5-1263（aionrs `91810e1`）、P5-1268 只读复核（`%TEMP%\p1268\report.md`）、P5-1270（AionCore `6e6b9d89` + `bdad4a3d`）、P5-1278 只读复核（`%TEMP%\p1278\report.md`）、MT-204。**状态：fixed（待验证；aionrs `91810e1` 随 v0.2.28 `cb77042` 发布，v0.2.29 `53c1ff3` 保持；AionCore `6e6b9d89` 升 aionrs v0.2.29 + `bdad4a3d` 渠道 deny/bridge 对齐；`2.2.2-fork.73` 起包含，fork.72 及更早不含；未真机，MT-204 pending）**。

## 1. 机制与默认值

内置 aionrs 会话新增 5 个工具（`ToolPolicy` 过滤，全部 `is_deferred=false`，不进入 ToolSearch 目录）：

| 工具         | 类别 | 并发安全 | 作用                                                                                                                                                                                                                                                                                                                |
| ------------ | ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TaskCreate` | Info | 否       | 新建任务：`subject`（必填，trim 非空 ≤200 字符）、可选 `description`（≤2000）、`owner`（≤80）、`blocked_by`（id 列表）、`metadata`（JSON object，序列化 ≤4096 字节）；生成 id `t<seq>`（会话内自增、删除后不复用）；active 任务（非 deleted）上限 64，超限报错 `Task board is full (max 64); delete finished tasks` |
| `TaskUpdate` | Info | 否       | 修改指定 `task_id`：`status`（`pending`/`in_progress`/`completed`/`deleted`）、`subject`、`description`、`owner`、`blocked_by`、`metadata`；空补丁报错 `No fields to update`；可不经校验重开旧任务（无状态机，仅 guidance 约定）                                                                                    |
| `TaskList`   | Info | 是       | 列出任务：可选 `owner`、`status`（单值或数组）、`include_deleted`（默认 false，deleted 默认隐藏）、`limit`（1..=200）；按数字序号排序（`t1,t2,…,t10`）；空板输出 `No tasks.`；每行 `- tN \| status \| owner=… \| blocked_by=[…] \| blocked=true/false \| <subject>`                                                 |
| `TaskOutput` | Info | 否       | 读取/等待后台任务输出：`task_id` 必填，`wait_ms` 0–600000（默认 0，越界/非整数报错），`b…` 命令可用 `filter`（按行过滤）；`b…` 复用后台命令读取（增量输出 + 状态），`sa_…` 复用子代理等待（`wait_with_cancel`，取消可提前唤醒）；终态读取确认通知（ack）                                                            |
| `TaskStop`   | Exec | 否       | 停止后台任务：`task_id` 必填，`b…` 杀命令并复用 `KillShell` 文本（终态返回 not running），`sa_…` 默认协作中断（`interrupt`）、`permanent=true` 关闭释放（`close`）；`permanent` 仅子代理可用，对命令传 `true` 报错；终态确认通知                                                                                    |

- **任务板校验**：`blocked_by` 去重保序；引用不存在 id 报 `blocked_by references unknown task: …`；自依赖报错；多跳环用 DFS 检测并拒绝；校验失败不改写板；`blocked` 仅当依赖任务仍为 `pending`/`in_progress` 时为 true（completed/deleted/missing 视为解除）；`metadata` 非 object 报错。
- **id 分派**：`TaskOutput`/`TaskStop` 按前缀分派——`sa_` → 子代理、`b…` → 后台命令、`t…` → 专属报错（属任务板，改用 `TaskList`/`TaskUpdate`）、空 id/其它 → `Invalid parameter`/`Unknown task id` 并附提示。未知 id 追加 `Use ListBackgroundTasks or ListAgents to list active tasks`。
- **旧工具保留**：`BashOutput`/`KillShell`/`ListBackgroundTasks` 仍注册、结果文本逐字不变；`TaskOutput`/`TaskStop` 复用同一状态与渲染函数（`render_read_output`/`render_kill_output`），新旧工具共享后台任务与终态 ack 语义；旧输出文本（启动提示/截断提示）仍提 `BashOutput`/`KillShell`（保 AionCore bridge 兼容）。
- **提示与预留名**：系统提示新增 `# Task board` 段（仅当 `TaskCreate`/`TaskUpdate`/`TaskList` 三者都被策略允许；位于工具用法之后、delegation 之前；policy 变化时缓存失效），说明何时用/不用、测试失败不得标 completed/deleted、不与 TodoWrite 双维护、solo 私有而团队用 `team_task_*`；delegation 段按 `(TaskOutput, TaskStop)` 是否允许输出新入口或回退旧工具名。5 个工具名并入 `RESERVED_TASK_TOOL_NAMES`，避免与 MCP 工具重名。bootstrap 注册顺序：agent 工具 → 任务工具 → plan → tool_search。plan mode 下 4 个 Info 工具可见、`TaskStop`（Exec）不可见。
- **AionCore 侧（`bdad4a3d`，随 P5-1270）**：`CHANNEL_DENIED_SHELL_TOOLS_AIONRS` 增 `TaskOutput`/`TaskStop`（与 `ExecCommand`/`BashOutput`/`KillShell`/`ListBackgroundTasks` 共 6 项）——渠道（IM）会话 deny 6 项，桌面/非渠道/团队会话允许；`TaskCreate`/`TaskUpdate`/`TaskList` 不 deny（设计明确不 deny）。`BackgroundTaskBridge` 增 `TaskOutput`/`TaskStop`：`b…` 复用 `BashOutput`/`KillShell` 卡片刷新与结算分支，`sa_…` 在参数/文本/pending 三处均跳过（不误改子代理卡），错误结果早退；文本前缀常量与 aionrs v0.2.29 输出逐字一致。
- 无新增协议/事件/WS 字段（结果走既有 `ToolRequest`/`ToolResult`）。

## 2. 配置

| 项                   | 默认           | 说明                                                               |
| -------------------- | -------------- | ------------------------------------------------------------------ |
| 新增 env / 设置键    | 无             | 工具随内置 aionrs 会话自动可用；仅受 `ToolPolicy` 与渠道 deny 约束 |
| 任务板上限           | 64 active      | 常量，无 UI 配置                                                   |
| `TaskOutput.wait_ms` | 0–600000 ms    | 与 `BashOutput` 上限一致（600000），越界报错而非截断               |
| 依赖版本             | aionrs v0.2.29 | AionCore `Cargo.toml` 6 处 tag + `Cargo.lock` 12 包（`6e6b9d89`）  |

## 3. 代码地图

| 层                     | 位置                                                                                                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| aionrs 任务板模型/工具 | `crates/aion-tools/src/task_board.rs`（`91810e1`：常量与 id 生成 `:21-26,29,153-158`；create/update/list `:166-204,207-260,265-313`；依赖校验与环检测 `:326-386`；字段归一 `:399-458`；schema `:521-550,678-712,870-898`）                                                                 |
| aionrs 统一入口        | `crates/aion-agent/src/task_tools.rs`（前缀分派 `:52-83`；`wait_ms` `:93-101`；子代理渲染 `:128-150`；读取 `:172-214`；schema `:237-259,324-340`；停止 `:351-360`）                                                                                                                        |
| aionrs 后台复用        | `crates/aion-tools/src/background_tools.rs`（`render_read_output`/`render_kill_output` `:20-66`）、`background.rs`（`MAX_WAIT_MS` `:26`、`observe_terminal` `:400,441,453`）、`crates/aion-agent/src/subagent/manager.rs`（`wait_with_cancel` `:312-375`、`interrupt`/`close` `:382-424`） |
| aionrs 注册/提示       | `crates/aion-agent/src/bootstrap.rs`（`RESERVED_TASK_TOOL_NAMES` `:65-71`、注册顺序 `:314-346,674-689`、预留名 `:525-536`）、`context.rs`（`task_board_guidance` `:139-160`、delegation 回退 `:162-206`、插入位置 `:379-386`）、`engine.rs`（plan 可见性 `:1080-1089`）                    |
| AionCore 渠道 deny     | `crates/aionui-common/src/channel_tool_policy.rs:31-38`（6 项列表）、`crates/aionui-ai-agent/src/manager/aionrs/embedded_tool_policy.rs:64-72,205-243`（单源生效 + 测试）                                                                                                                  |
| AionCore bridge        | `crates/aionui-ai-agent/src/capability/background_task_bridge.rs:23-28,64-85,180-185,219-261,310-360,412-430`、`background_task_bridge_test.rs:143-265`                                                                                                                                    |
| AionCore 依赖          | `Cargo.toml`（6 处 tag v0.2.29）、`Cargo.lock`（12 包 `53c1ff3`，`6e6b9d89`）                                                                                                                                                                                                              |

## 4. 已知限制与未验证

- `additionalProperties:false` 仅声明、运行时不校验未知参数（与仓内既有工具一致，未知键静默忽略）。
- `TaskList` 的 `status=["deleted"]` 在默认 `include_deleted=false` 时仍返回空（需同时传 `include_deleted: true`；测试锁定该行为）；描述未点明交互。
- `TaskList` 的 `owner` 过滤精确匹配、不 trim（创建/更新时会 trim）；`blocked_by` 可引用 deleted 任务（`is_blocked` 视为解除）。
- `background_task_tools_hint` 挂在 delegation 段，策略禁 `Spawn` 时整段省略（工具自身描述仍完整）。
- 旧输出文本（`render_background_start`、截断提示）仍引导 `BashOutput`/`KillShell`（设计有意保留）。
- 可选设计项未做：`TaskList` 派生 `blocks`、plan 模式提示文案、`WaitAgent` 接入取消。
- 已删除任务仍在内存 Vec 中保留（id 不复用；active 上限 64 不计 deleted）；`TaskUpdate` 允许 `completed` + `blocked=true`（无状态机，仅 guidance 约定）。
- 渠道 deny 只覆盖 `TaskOutput`/`TaskStop`；`TaskCreate`/`TaskUpdate`/`TaskList` 在渠道仍可见（设计边界）。
- 未真机：模型真实调用任务板、`TaskOutput`/`TaskStop` 驱动卡片刷新/结算、渠道不可见新入口、通知注入/ack 去重；P5-1268 复核时 4 个既有 background flaky 未复跑证实（与本提交 diff 无直接关系，仅高度可能）。
- 验收：见 [MANUAL-TESTS.md](../MANUAL-TESTS.md) MT-204（`2.2.2-fork.73` 起可验；pending）。
