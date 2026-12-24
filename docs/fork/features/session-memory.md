# 内置 aionrs SessionMemory：后台提取 + 用于压缩（REQ-060）

关联：REQ-060（见 [ISSUES.md](../ISSUES.md#req-060)）、REQ-059（[memory-recall.md](./memory-recall.md)；共用/抽取 side-query 辅助，状态与配置独立）、REQ-046（[memory-tool.md](./memory-tool.md)）、MT-217、`compaction-consult.md`（AionCore 侧压缩咨询，互不替代）。**状态：fixed（待验证；aionrs `9842011`（`feat(agent): add background session memory notes for compaction (P5-1392)`；设计 `D:\AionUi\design-drafts\p1386\design.md` + Lead 裁决；32 文件 +2828/−130；复核 P5-1432 复跑 1593 passed/0 skipped）；复核 P5-1432 接受（P0=0/P1=0/P2=6；复跑 1593 tests run: 1593 passed, 0 skipped）；随 aionrs v0.2.33 `53827e4`（tag 已推）；`2.2.2-fork.79` 起包含（已出包 `2.2.2-fork.79`（安装包 sha256 `a3bafa5c…`）），fork.78 及更早不含；默认 `enabled=false`；未真机（MT-217 pending））**。

## 1. 触发与默认行为

- **默认关**：`[session_memory] enabled = false`（仅用户级 `config.toml`；项目级忽略 + warn；clamp + warn）。关闭时不调度提取、不读写笔记文件、压缩走全量 autocompact（与现状逐字节一致）。
- **后台提取任务**（非 fork 子代理；`tokio::spawn` + 同一 `Arc<dyn LlmProvider>`，单次无 tools 请求：旧笔记 + 文本化增量 → 新笔记）：
  - 触发门控：工具轮后累计工具调用 `≥ update_every_tool_calls`（默认 8）且距上次更新新增消息 `≥ min_new_messages`（默认 4）、上一任务未在飞、未达 `max_updates_per_session`（默认 20）、未取消、增量非空。
  - 增量：`messages[covered_through..]` 文本化，从最新向前累加到 `max_transcript_chars`（默认 24000 字符）；单条工具结果截断 `max_tool_result_chars`（默认 1500）；超限丢最旧并标 `…[earlier messages omitted]`。
  - 请求：固定短 system（会话笔记维护指令）+ 单条 user（旧笔记 + 增量）；无历史消息对象、无 tools；`max_tokens` 按笔记上限估（默认约 1500）；超时 `extract_timeout_ms`（默认 60000ms）+ 取消；**不进主上下文、不发 `OutputSink` 事件、不进 `total_usage`/UI**；日志不含正文。
  - 结果：trim/去围栏/空即失败；超 `max_note_chars`（默认 6000，`target_note_chars` 4000）按字符边界截断并附 `…[notes truncated]`；**不成功不改旧笔记**；成功 → 原子写（tmp+rename）笔记文件。
  - 完成时机：下一 `run_turn` 开头 / 工具轮后 / `run_inner` 结束 poll 收编写盘（`9842011` 行号见 §3）。
- **存储**：`<session_dir>/session_memory.json`（`{version, updated_at, covered_through, tool_calls_at_update, notes}`）；随会话生命周期（`cleanup_old` 删目录时一并删除）；resume 恢复；**fork 不复制笔记**；损坏/解析失败按空处理并 warn；压缩成功后清空重置。
- **压缩优先读笔记**：autocompact 分支与 `/compact`（含 AionCore 内部 `/compact` 派发，走同一 `engine.run("/compact")` 路径）先判 `can_use_notes`：`enabled && use_for_compaction`（默认 true）、笔记存在且非空、**新鲜**（`messages.len() − covered_through ≤ max_uncovered_messages`，默认 40）、历史够长（`9842011` 行号见 §3）。
  - 满足 → `autocompact_with_notes`：输入 = 笔记（合成 user 包裹）+ 尾部选段（从最新向前取，≥ `compact_keep_recent_tokens` 默认 12000 且文本消息数 ≥ `min_keep_text_messages` 默认 2，硬上限 `compact_keep_recent_max_tokens` 默认 20000）+ 原 9 节摘要提示；复用 `request_summary`/质量校验/PTL 循环；`CompactMetadata` 加 `#[serde(default)] notes_used: bool`；产物结构不变（仍 `[Conversation compacted]` boundary + summary）。
  - 不满足或**笔记路径任何失败**（provider 错/PTL/空回复/质量校验失败/读取错）→ 回退全量 `autocompact`（原路径）；**笔记提取失败不计入压缩熔断**。
  - 压缩成功后清空笔记并重置游标（`session_memory.json` 清空/删除；按压缩后历史重新计数）。
- **与现有摘要的边界（防重复）**：AionUi TurnActivity 为确定性 UI 聚合（非 LLM）；AionCore `compact_policy`（REQ-021/023）只决定何时压缩（不可见咨询）；aionrs autocompact 决定如何摘要；SessionMemory 只是为 autocompact **提供输入**（笔记 + 尾部），不改变触发阈值/摘要产物/微压缩/emergency；不做跨会话共享、不写长期记忆目录（`Memory`/`aion-memory` 不参与）、不新增用户可见 UI。
- **AionCore / AionUi**：零代码（`/compact` 经 AionCore 派发同路径自动受益；配置经 aionrs `Config` 读取，AionCore 无需透传）；无协议事件/WS/DB 迁移/新 i18n。
- **共用 side-query 辅助**：p1386 D10 建议抽 `crates/aion-agent/src/side_query.rs`；P5-1385 实现未单独抽（在 `memory_recall.rs` 内）→ P5-1392 落时抽取或复用（`crates/aion-agent/src/side_query.rs`，`9842011`）。

## 2. 配置（`[session_memory]`，仅用户级 `%APPDATA%\aionrs\config.toml`）

| 键                               | 默认    | 取值/约束（超界 clamp+warn）           | 说明                                                    |
| -------------------------------- | ------- | -------------------------------------- | ------------------------------------------------------- |
| `enabled`                        | `false` | bool                                   | 总开关；`false` 回到现状（D1：默认关）                  |
| `use_for_compaction`             | `true`  | bool                                   | 笔记路径总开关（`enabled=true` 且本项=true 才用于压缩） |
| `update_every_tool_calls`        | `8`     | 1–50                                   | 每 N 次工具调用触发一次提取                             |
| `min_new_messages`               | `4`     | 1–50                                   | 距上次更新新增消息下限（防碎更新）                      |
| `max_transcript_chars`           | `24000` | 2000–80000                             | 增量片段字符上限                                        |
| `max_tool_result_chars`          | `1500`  | 200–4000                               | 单条工具结果在增量里的截断                              |
| `target_note_chars`              | `4000`  | 500–8000                               | 提取指令要求的目标长度                                  |
| `max_note_chars`                 | `6000`  | 1000–12000（须 ≥ `target_note_chars`） | 笔记硬上限，超出截断并标 `…[notes truncated]`           |
| `extract_timeout_ms`             | `60000` | 5000–180000                            | 提取超时                                                |
| `max_updates_per_session`        | `20`    | 0–100（0=不限）                        | 每引擎实例最多提取次数                                  |
| `compact_keep_recent_tokens`     | `12000` | 1000–60000                             | 笔记路径保留的最近尾部下限 tokens                       |
| `compact_keep_recent_max_tokens` | `20000` | 2000–120000（须 ≥ 下限）               | 最近尾部硬上限 tokens                                   |
| `min_keep_text_messages`         | `2`     | 0–20                                   | 至少保留的最近文本消息数                                |
| `max_uncovered_messages`         | `40`    | 0–200                                  | 新鲜度：笔记覆盖点距当前最多多少消息（超出回退全量）    |

- 配置结构：`crates/aion-config/src/session_memory.rs`（`SessionMemoryConfig`，14 键/clamp/默认）＋ `crates/aion-config/src/config.rs:112,389,561,953-960,1259-1275`（接线/仅用户级/示例）；仅用户级（项目级忽略 + warn）；clamp + warn；无环境变量/CLI/设置 UI；`provider_health` 探针不涉及。
- 配置解析测试：`crates/aion-config/src/session_memory_test.rs`。

## 3. 代码地图（aionrs `9842011` / `v0.2.33` `53827e4`）

| 层                | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 说明                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 配置              | `crates/aion-config/src/session_memory.rs`（14 键、默认、clamp）、`crates/aion-config/src/config.rs:112,389,561,953-960,1259-1275`、`crates/aion-config/src/session_memory_test.rs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 仅用户级；项目级忽略+warn `:953-958`；clamp+warn `:561`                                                                     |
| 提取/存储         | `crates/aion-agent/src/session_memory.rs`：常量 `:31-39`（`SESSION_MEMORY_VERSION=1`、`MIN_NOTE_CHARS=200`、`EXTRACT_MAX_TOKENS=2000`、`NOTES_TRUNCATED_SUFFIX`、`TRANSCRIPT_OMITTED_MARKER`）、状态 `:111-159`（`apply_loaded` `:122`、`notes_view` `:129`、`record_tool_calls` `:140`、`reset_after_compaction` `:145`、`cancel_in_flight` `:152`）、`update_skip_reason` `:168`、`render_transcript`/`render_delta_transcript` `:214,291`、`build_extract_request` `:311`、`parse_notes_reply` `:333`、`load/persist/clear_session_memory_file` `:360,369,388`、`notes_fallback_reason` `:397`、`select_notes_input`/`select_recent_tail` `:422,473`、`spawn_extract` `:513`、`poll_extract` `:560`、日志 `:605,617,626` | 门控、增量文本化、请求、校验/截断、原子写/加载/清空、`can_use_notes`、尾部选择                                              |
| side-query 辅助   | `crates/aion-agent/src/side_query.rs:20,87`（`SideQueryError`、`run_side_query`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | P5-1392 抽取的公共轻量请求（system+user、无历史无 tools、timeout+cancel、`max_tokens`）；`memory_recall.rs:28,596` 一并改用 |
| 引擎接线          | `crates/aion-agent/src/engine.rs`：`:33` import、`:240` 字段、`:363-364,483-484` 初始化、`:490` 启动加载（`load_session_memory_from_disk` `:754-785`）、`:787-804` `reset_session_memory_after_compaction`（调用 `:2162,2424`）、`:806-843` `poll_session_memory_update`（调用 `:973,1366,1742`）、`:844+` `maybe_schedule_session_memory_update`（调用 `:1367`）、`:1364` `record_tool_calls`                                                                                                                                                                                                                                                                                                                              | 每 8 次工具调用；完成 poll 写盘                                                                                             |
| 压缩路径          | `crates/aion-agent/src/compact/auto.rs:140`（`autocompact`）、`:187`（`autocompact_with_notes`）、`:237-241`（回退原因）、`:253-260`（质量校验/重试）；`crates/aion-agent/src/commands/compact.rs:33-108`（`/compact` 同路径，`:108` `" (session notes)"`）；`crates/aion-types/src/compact.rs:20-31`（`CompactMetadata.notes_used: bool`）                                                                                                                                                                                                                                                                                                                                                                                 | 笔记 + 尾部 → 9 节摘要；失败回退全量                                                                                        |
| 会话生命周期      | `crates/aion-agent/src/session.rs:391-392`（`session_memory_path` → `<session_dir>/session_memory.json`）；resume 恢复；fork 不复制笔记（`spawner.rs` 四处置 `memory_dir=None` 无关）；cleanup 随目录                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 原子写 tmp+rename；损坏按空                                                                                                 |
| 测试              | `crates/aion-agent/src/session_memory_test.rs`、`crates/aion-config/src/session_memory_test.rs`、`crates/aion-agent/tests/e2e/compaction.rs` 等；复核 P5-1432 复跑 `1593 tests run: 1593 passed, 0 skipped`（`aion-config`/`aion-agent`/`aion-types`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 配置/触发/在飞/收编/截断/损坏/resume/fork/压缩后清空/`can_use_notes`/with_notes 成功与回退/enabled=false 一致               |
| AionCore / AionUi | 零代码（`/compact` 派发走同一路径；AionCore 仅升 aionrs 依赖 `049140c9`）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                                                                                                                           |

## 4. 可观测（tracing，`target="aion_agent"`；以 P5-1392 实现为准）

- 提取：`session memory update scheduled` / `session memory updated` / `session memory update failed` / `session memory update skipped` / `session memory load failed` / `session memory persist failed` / `session memory loaded`。
- 压缩：`autocompact using session notes` / `autocompact session notes fallback`（`reason`）/ `session memory reset after compaction`。
- 仅计数/原因/耗时/字符数；不打印笔记正文、增量正文或工具输出原文。

## 5. 已知限制

- **默认关**：`enabled=false` 无提取、无文件、压缩走全量；是否改默认 `true` 未定（D1）。
- **不提权/不进上下文**：笔记只在压缩时作为摘要输入，不注入每回合主上下文、无 UI 展示；旧历史/旧会话无笔记。
- **fork 不复制笔记**；resume 恢复；压缩成功后清空重置（旧笔记不复用）。
- **成本（估算，未实测）**：单次提取 ≈ 7–7.5K 输入 / ≤1.5K 输出 token；每 8 次工具调用一次、会话上限 20 次；压缩时省去全量历史输入（p1386 §3.9）。
- **失败回退**：笔记路径任何失败回退全量 autocompact（不计熔断）；提取失败保留旧笔记、不重试。
- **side-query 公共辅助**：P5-1392 已抽 `crates/aion-agent/src/side_query.rs`（`memory_recall.rs` 同步改用，recall 行为不变）。
- **未验证**：未真机（MT-217 pending）；成本/耗时未实测；AionCore `/compact` 派发真实联调未做。
- **复发/回归判据**：`enabled=false` 出现 `session memory updated` 或笔记文件；笔记文本出现在主上下文请求；`enabled=true` 且 ≥8 次工具调用后无 `session memory updated`；笔记超 `max_note_chars`；压缩用笔记后产物非 9 节/boundary+summary；压缩后未清空笔记；笔记路径失败导致压缩失败（应回退全量）；`session_memory.json` 损坏导致会话异常；`enabled=false` 压缩行为与 fork.78 不一致。

## 6. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-217（`2.2.2-fork.79` 起可验；pending）。
