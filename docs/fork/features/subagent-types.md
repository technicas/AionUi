# 内置 aionrs 子代理类型与用户级 [agents] 配置（P5-1266 / P5-1267）

关联：REQ-049（[subagent-management.md](./subagent-management.md)）、P5-1266 设计（doc-center `2026-12-24-p1266-subagent-types-design.md`）、P5-1267（aionrs `04cce98`）、P5-1273 只读复核（`%TEMP%\p1273\report.md`）、P5-1274（aionrs `08395a1`）、P5-1270（AionCore `6e6b9d89`）、MT-205。**状态：fixed（待验证；aionrs `04cce98` + `cb77042` 随 v0.2.28 `cb77042` 发布、`08395a1` 随 v0.2.29 `53c1ff3`；AionCore `6e6b9d89` 升 aionrs v0.2.29；`2.2.2-fork.73` 起包含，fork.72 及更早不含；P1a 已做；P1b：**AionUi 侧已就绪**（P5-1306 `f499cbc51`：数据层 `normalizeAgentType`/`subagentTypeLabel` + `SubagentTypeChip` + classic 卡/V2 行 + 13 locale + MT-208）；**aionrs 批 A 已随 v0.2.31 发布**（`5974c1d`，含 `9787f2f`：`SubagentUpdateEvent.agent_type`/`update_event` 兜底 `general`/`ProtocolSink`/`ProtocolEvent` 可选字段）；**AionCore P1b B（`TurnActivitySubagent`/桥接/升依赖）已推送 `a4fa9f71`**（`6e634ea9`+`a4fa9f71`）；随 `2.2.2-fork.75` 生效（fork.74 `6c27404d` 尚未含 `agent_type`/`normalize_agent_type`）；P1c 已做（仅提示重建：typed 子代理提示按类型干净重建，`2.2.2-fork.89` 起随 aionrs v0.2.36 `c9daa67` + AionCore `6e296b95`（已出包）；复核 P5-1877 通过（P0=0/P1=0/P2=0/P3=5）；未真机；P1c 的 memory 范围/文件式定义仍后续）；未真机，MT-205（含 fork.89 补充观察步骤）/MT-208 pending）**。

## 1. 机制与默认值

### 1.1 内置子代理类型

- `Spawn` 新增可选 `subagent_type`（别名 `agent`），对每个 task 可单独指定（也支持顶层默认）；解析顺序：task 的 `subagent_type`/`agent` → 顶层 `subagent_type`/`agent` → 未指定（general）。同层两者都给出且忽略大小写不等报 `'subagent_type' and 'agent' disagree`；类型名 trim + 小写归一；空串视为未指定。
- 内置类型（fork.73 起三个；fork.74 起增加 `fork`，继承父上下文，详见 [fork-subagent.md](./fork-subagent.md)）：
  - `explore`：只读探索（allow `Read`/`Grep`/`Glob`，deny `Write`/`Edit`/`ExecCommand`；默认 `max_turns=50`；带只读定位/路径行号/结论的角色提示段）。
  - `verifier`：独立验证（同只读工具集与默认 50 轮；角色提示要求逐项结论 + 证据、不得以主观判断代替证据，需实跑命令时交父代理执行）。
  - `general`：无限制，与旧路径等价（未指定或 `general` 时不写类型、不追加角色提示、工具策略/文本/旧测试完全不变）。
- 未知类型 → 整批不启动：`Spawn` 在解析阶段即报错（`Unknown subagent_type '<name>'. Available types: explore, verifier, general, fork[, <custom…>]`（fork.74 起含 fork）），前台/后台均不创建子代理、不产生 provider 请求；`SubagentManager` 后台批启动前同样逐个校验。
- `max_turns` / `max_output_tokens`：任务显式值优先；省略时取类型默认并夹到 `[subagent]` 上限（如 `explore` 默认 50、上限 200 时为 50，上限设 30 则夹到 30）；显式越界报错。
- **安全边界**：子代理最终策略 = 父策略 ∩ 类型/自定义 allow − 类型/自定义 deny − 父侧 `denied_subagent_tools`（父禁用 `ExecCommand` 时始终排除）；类型不能放大父策略（父 `AllowOnly` 取交集、父 `Deny` 保留父禁项、父 `Unrestricted` 也仅给 allow 列表）；自定义 `read_only=true` 无条件追加 deny `Write`/`Edit`/`ExecCommand`；子代理工具池仍固定 6 个基础工具（无 `Spawn`/`Task*`/`Memory`）；审批通道逻辑不变。**（`2.2.2-fork.89` 起）typed 子代理提示重建用的 tool policy = `child_policy ∩ BASE_SUBAGENT_TOOLS`**（子注册表恒六工具；避免 profile 省略 `tools` 时子 policy 仍 allows `Spawn`/`TaskCreate`/`Skill` 而把父工具指引带进子提示）。
- 前台（`spawn_one`）与后台（`build_background_engine`）统一应用类型：模型覆盖、角色提示追加（父提示末尾追加以 `\n\n` 连接的 `# …` 角色段；无类型保持旧 `system_prompt` 行为）、轮次/token、工具策略。**（`2.2.2-fork.89` 起）** typed 子代理（explore/verifier/全部自定义 `[agents.<name>]`）的提示按类型干净重建：类型角色段不再追加在父完整提示末尾，而是接在父自定义提示之后（见 §4「P1c 已做」）；`general`/未指定与 `fork` 仍走旧路径。
- 后台续聊 / `SendMessage` / `ResumeAgent` 复用同一已建引擎，类型与工具池保持；entry/snapshot 记录 `agent_type`。
- 可观测面：`ListAgents` 第 3 列为类型（空显示 `general`）；`TaskOutput` 子代理快照增加 `Agent: <type>` 行（无类型省略，旧模板不变）；`Spawn` 前台 header `## <name> [<type>] [<status>]`、后台行 `Started subagent <id> (<name>) [<type>]`（无类型旧文本）。
- 系统提示：delegation 段新增类型选择说明（`Spawn` 被 deny 时整段省略）；verification 段改为优先 `subagent_type: "verifier"` 并注明需实跑命令时由父执行或选可执行代理。

### 1.2 用户级 `[agents.<name>]` 配置（P1a）

- 仅用户级 `config.toml` 可定义；项目级 `.aionrs.toml` 中的 `[agents]` 被忽略并 `warn`（`[agents] settings in the project config are ignored; configure them in the user-level config`）。
- 加载/启动时 fail-closed 校验，错误在 `bootstrap` 早期报 `Invalid [agents] configuration: …` 并列出具体 agent 与字段：
  - 名称：`[a-z0-9][a-z0-9_-]{0,31}`（≤32 字符），保留名 `general`/`explore`/`verifier`（fork.74 起含 `fork`）禁止重定义；
  - `tools`/`deny_tools`：仅允许 6 个基础子代理工具（未知工具报错并列出允许集合；`Spawn` 不可配）；
  - `read_only=true`：强制追加 deny `Write`/`Edit`/`ExecCommand`（与 `deny_tools` 去重）；
  - `max_turns`：1..=`[subagent].max_turns`（默认上限 200）；`max_output_tokens`：256..=`[subagent].max_output_tokens`（默认上限 32768）；
  - `system_prompt`：≤8192 字节；`memory`：仅接受 `none`/空（其它报 `memory scopes are not supported yet; only 'none' is accepted`）。
- **`tools = []` 语义（P5-1274 `08395a1`）**：省略 `tools`（`None`）继承父策略；显式 `tools = []` 视为严格空工具集（fail-closed，无工具），不再回退为继承父全量 6 工具；stub fork 覆盖旧行为（空 `allowed_tools` 仍为继承）不受影响。

## 2. 配置

`[agents.<name>]` 字段（全部可选，默认空）：

| 字段                | 类型     | 说明                                                                                          |
| ------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `description`       | string   | 说明文本（无长度上限）                                                                        |
| `system_prompt`     | string   | 类型角色段（≤8192 字节）；`2.2.2-fork.89` 起 typed 子代理提示重建时接在父自定义提示之后（§4） |
| `model`             | string   | 覆盖子代理模型（无格式校验）                                                                  |
| `max_turns`         | int      | 1..=`[subagent].max_turns`                                                                    |
| `max_output_tokens` | int      | 256..=`[subagent].max_output_tokens`                                                          |
| `tools`             | string[] | 6 基础工具内的 allow 列表；省略=继承父，`[]`=无工具                                           |
| `deny_tools`        | string[] | 6 基础工具内的 deny 列表                                                                      |
| `read_only`         | bool     | 强制 deny `Write`/`Edit`/`ExecCommand`                                                        |
| `memory`            | string   | 仅 `none`/空                                                                                  |

无 UI 配置项；`[subagent]` 现有上限继续生效（见 [subagent-management.md](./subagent-management.md) §2）。

## 3. 代码地图

| 层                 | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 配置        | `crates/aion-config/src/agents.rs`（`AgentConfig` `:27-49`、`validate_agents` `:51-136`、`BASE_SUBAGENT_TOOLS`/`RESERVED_AGENT_NAMES`/`MAX_AGENT_SYSTEM_PROMPT_BYTES` `:16-24`）、`config.rs`（`ConfigFile.agents` `:111-113`、合并仅 global `:824-831`、`Config.agents` `:328-330`）、`lib.rs`（`pub mod agents`）                                                                                                                                                                                                                                                   |
| aionrs 类型/注册表 | `crates/aion-agent/src/subagent/agents.rs`（内置三类型 `:105-139`、`resolve`/`resolve_selection` `:143-186`、只读模板与角色段 `:21-46,195-208`、`profile_from_config`/`read_only` 强制 deny `:210-252`、类型默认夹取 `:77-82`）                                                                                                                                                                                                                                                                                                                                       |
| aionrs Spawn 解析  | `crates/aion-agent/src/spawn_tool.rs`（类型优先级/冲突 `:281-345`、默认轮次/token `:347-386`、结果文本 `:91-128`、schema `:218-237`）                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| aionrs 安全策略    | `crates/aion-agent/src/spawner.rs`（`resolve_child_spec` `:120-164`、前后台应用 `:220-275,342-385`、`effective_child_tool_policy` `:477-500`、`build_tool_registry` `:502-541`；`08395a1` 改 `Option<&[String]>` 语义）；**fork.89 `c9daa67`**：`bootstrap.rs` +17/−2、`context.rs` +73/−2、`spawner.rs` +95/−15（typed 子代理提示干净重建；测试 `bootstrap_test.rs` +7、`context_test.rs` +128、`spawner_test.rs` +326/−5）                                                                                                                                          |
| aionrs 管理/状态   | `crates/aion-agent/src/subagent/manager.rs:133-210`、`state.rs:42-72,177-200`、`tools.rs:148-162`、`task_tools.rs:128-142`、`bootstrap.rs:311-318,618-667`、`context.rs:199-223`、`crates/aion-types/src/spawner.rs:18-21`、`crates/aion-skills/src/executor.rs:88-96`                                                                                                                                                                                                                                                                                                |
| AionCore           | `agent_type` 事件字段链路（`aionui-api-types/src/turn_activity.rs`、`capability/subagent_bridge.rs`/`backend_output_sink.rs`、`turn_activity.rs`）——**已推送 `a4fa9f71`**（AionCore P1b B：`agent_type` 字段/`normalize_agent_type`/桥接/升 aionrs v0.2.31；fork.74 `6c27404d` 尚未含）；aionrs 批 A 已随 v0.2.31 `5974c1d` 发布（含 `9787f2f`）；AionUi 侧数据层/chip 已就绪（P5-1306 `f499cbc51`），端到端已随 `2.2.2-fork.75`（`a4fa9f71`）                                                                                                                        |
| AionUi 数据层/展示 | `packages/desktop/src/common/chat/subagent.ts`（`ActivitySubagentMeta.agent_type`、`normalizeAgentType`、`normalizeSubagentMeta`、`BackgroundSubagentProgress`/`backgroundSubagentProgress`、`subagentTypeLabel`/`isKnownSubagentType`）；`renderer/pages/conversation/Messages/components/Subagent/{SubagentTypeChip.tsx,SubagentTypeChip.module.css,SubagentStatusCard.tsx}`、`TurnActivity/TurnActivityRow.tsx` + `TurnActivity.module.css` `.rowTitleLine`；13 locale `conversation.turnActivity.subagentType{Explore,Verifier,Fork}`（P5-1306，本地提交未 push） |

## 4. 已知限制与未验证

- **P1b 状态（AionUi 侧已就绪；aionrs 已发；AionCore 已推送 `a4fa9f71`）**：**AionUi 侧**（P5-1306 `f499cbc51`，`2.2.2-fork.75` 起随包）数据层 `normalizeAgentType`/`normalizeSubagentMeta`/`backgroundSubagentProgress`（`progress.subagent.agent_type`，兼容顶层 `agent_type`）/`subagentTypeLabel`/`isKnownSubagentType` → 类型 chip：classic `SubagentStatusCard`（full 与 legacy minimal；有类型替换 `kindLabel`，无类型/`general` 保持现状）与 V2 `TurnActivityRow`（仅 typed 时 `.rowTitleLine` 包 title+chip，无类型/`general` 不包 wrapper）；`explore`/`verifier`/`fork` 本地化主色淡底、自定义/未知原文中性灰（≤32 截断 + `title` 全文 + CSS ellipsis）；`title` 为原始 slug/原名；父按钮 `aria-label` 含类型文案；不筛选、不可点；`TeamPage`/`TeamChatView`/`SubagentStepsView`/`SubagentStatusPill` 未改。**端到端依赖**：aionrs `SubagentUpdateEvent`/`update_event`（`agent_type` 恒 `Some`，`general` 兜底）提交 `9787f2f` **已随 v0.2.31 `5974c1d` 发布**（tag `v0.2.31`；P5-1314 复核接受）→ AionCore P1b B（`TurnActivitySubagent.agent_type`/`normalize_agent_type` trim/去控制符/≤32/`subagent_bridge`/`backend_output_sink`/升 aionrs v0.2.31；**已推送 `a4fa9f71`**；fork.74 `6c27404d` 尚未含）→ 随 `2.2.2-fork.75` 生效（已随包）；在此之前 App 实装链无 `agent_type` 数据来源，chip 不会真实出现（AionUi 单测以 fixture 验证）。**未真机**（MT-208 `2.2.2-fork.75` 起可验（端到端，依赖 AionCore P1b B 随包）；对比度/窄列/RTL/读屏未验）；旧数据无字段零变化。
- **P1b 旧限制（AionUi 侧已解决，保留历史）**：此前 `SubagentUpdateEvent`/`update_event` 不含 `agent_type`、AionUi 无类型 UI；AionUi 侧现由 P5-1306 补齐，aionrs 侧 `9787f2f` 已随 v0.2.31 发布，AionCore B 已推送 `a4fa9f71`（`2.2.2-fork.75` 起包含）。
- **P1c 已做（仅提示重建；`2.2.2-fork.89` 起包含（已出包），随 aionrs v0.2.36（`c9daa67` `feat(agent): rebuild typed sub-agent prompts from their own tools (P5-1875)`）+ AionCore `6e296b95`（bump aionrs v0.2.36）；独立复核 P5-1877 通过（P0=0/P1=0/P2=0/P3=5；报告 `design-drafts/p1877/report.md` sha256 `c6f6d645…`）；未真机）**：
  - **范围**：所有 resolve 出 profile 的非 fork typed 子代理——内置 `explore`/`verifier` + 全部自定义 `[agents.<name>]`（含未写 `system_prompt`/`read_only` 者）；`general`/未指定与 `fork`（继承快照提示）**不变**。
  - **三项定案（P5-1873）**：① 保留父用户级/宿主 custom prompt——子 custom = 父 custom（trim 非空时）+ 换行分隔 + 类型角色段（无角色段则仅父 custom）；② typed 子代理重建时**省略 verification 段**（原文提示去 `Spawn` 验证子代理，子代理无 `Spawn` 工具；verifier 角色段本身已要求逐项证据）；③ 重建用 tool policy = `child_policy ∩ BASE_SUBAGENT_TOOLS`（子注册表恒六工具 Read/Write/Edit/ExecCommand/Grep/Glob，避免子 policy 仍 allows `Spawn`/`TaskCreate`/`Skill` 时把父工具指引带进子提示）。
  - **子提示含**：intro（Working directory/model）、按子 policy 裁剪的工具指引（只读类型只剩 Read/Grep/Glob；无 ExecCommand → 无 background 段）、类型角色段、父 custom、AGENTS.md、toon（若开）。**不含**：memory、task board、delegation、verification、skills、plan。
  - **不在本项（后续）**：P1c 的 memory 范围 / `.aionrs/agents/*.md` 文件式定义。
  - **限制/风险**：父 custom 若含依赖父工具能力的指令（如任务板/团队工具/Spawn）仍会进子提示（用户文本，不属系统段）；typed 子代理提示骤减可能影响模型行为（explore/verifier 自 v0.2.28 起靠父提示+角色段工作），**未真机**（MT-205 fork.89 补充 pending）；父代理提示字节不变；无运行时开关，回滚＝revert 提交。
- 类型默认 `max_turns`/`max_output_tokens` 仅经 `Spawn` 解析路径计算；直接调 `SubagentManager::start_background(_batch)` 的 typed 配置需自带显式轮次/token。
- 顶层 `subagent_type` 为未知值但每个 task 都显式覆盖时不报错（未被选中的顶层默认不校验）。
- `WaitAgent` 未加类型字段（设计可选）；`description`/`model` 无长度/格式限制；`memory=""` 视为 none。
- 复核时 `04cce98` 曾漏 `aion-providers/src/provider_test.rs` 的 `Config` 新字段致 workspace 测试编译失败（`E0063`），已由 `cb77042` 修，且 v0.2.28 tag 指向 `cb77042`；v0.2.29 含 `08395a1`。
- 子代理审批沿用既有通道语义（继承父审批、`always` 共享 category、`[subagent <name>]` 前缀；见 [agent-orchestration.md](./agent-orchestration.md) §5/§6）。
- fork 类型（`subagent_type: "fork"`）`2.2.2-fork.74` 起随 aionrs v0.2.30 包含，见 [fork-subagent.md](./fork-subagent.md)；未真机：explore/verifier 真实模型是否遵守只读约束、Spawn 类型选择/未知类型整批不启动、`[agents]` 用户级配置加载与错误提示、前后台类型保持、ListAgents/TaskOutput/`[type]` 文本展示均未验证；未复跑 47 个新用例与门禁（复核为纯静态）。
- 验收：见 [MANUAL-TESTS.md](../MANUAL-TESTS.md) MT-205（`2.2.2-fork.73` 起可验；pending；**fork.89 补充观察步骤见该小节**）、MT-208（AionUi 子代理类型 chip，`2.2.2-fork.75` 起可验（端到端，AionCore P1b B `a4fa9f71` 已随包）；pending）。
