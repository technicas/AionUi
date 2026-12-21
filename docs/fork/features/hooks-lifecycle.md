# 内置 aionrs hooks 生命周期扩展（REQ-050）

关联：REQ-050（见 [ISSUES.md](../ISSUES.md#req-050)）、REQ-048、MT-164。**状态：partial（aionrs `v0.2.23` `6b28450`（含 `08de2ec` 阶段 A）+ AionCore `fcb608c3`/`a843ae08`（阶段 B）；AionUi 无本功能代码改动（仅台账）；`2.2.2-fork.62` 起包含，`2.2.2-fork.61` 及更早不含；待真机 MT-164）**。

## 1. 触发与默认行为

- 配置位置：用户级 `%APPDATA%\aionrs\config.toml`（Windows；`app_config_dir()/config.toml`）的 `[[hooks.<event>]]`；workspace `.aionrs.toml` 的同名段仅在用户级 `trust_project_hooks = true` 时合并（既有信任模型不变）。技能 frontmatter `hooks` 支持同一事件名集合（MCP 来源技能仍忽略）。
- 事件集合（10 个；`HookDef` 字段 `name`/`tool_match`/`file_match`/`command`/`timeout_ms` 不变，新增可选 `matcher`）：
  - 既有：`pre_tool_use`（阻塞）、`post_tool_use`（非阻塞）、`stop`（非阻塞，会话停止/取消/删除时触发）。
  - 新增：`session_start`（非阻塞；一次/管理器，首个回合前触发，`source=startup|resume`；`/clear`、`/compact` 也触发）、`user_prompt_submit`（可阻塞：非零退出中止本回合不调 LLM；成功时 stdout 注入该轮上下文，≤64 KiB 截断）、`pre_compact`（advisory 不可阻断；`COMPACT_TRIGGER=auto|manual`）、`subagent_start`/`subagent_stop`（非阻塞；前台/后台子代理）、`permission_request`（**仅允许拒绝** fail-closed，仅在 `needs_approval` 需要审批时触发）、`post_tool_use_failure`（非阻塞）。
- **语义变化**：工具执行失败只触发 `post_tool_use_failure`，不再触发 `post_tool_use`（成功时 `post_tool_use` 不变）。
- 变量全部经子进程 env 传递（绝不拼接命令文本）；新增 `HOOK_EVENT` 与逐事件变量（`SESSION_SOURCE`、`USER_PROMPT`、`COMPACT_TRIGGER`、`SUBAGENT_*` 等），单值 64 KiB 截断；默认超时 30,000 ms。
- 子代理继承父 hooks 配置（config clone）。
- AionCore：`a843ae08` 在 `AionrsAgentManager` 接入：首个 `send_message` 触发一次 `session_start`（`startup|resume`；`AgentBootstrap::build` 不触发，`provider_health` 探针不触发用户 hooks）；`cancel`/`kill`/`kill_and_wait`/会话删除触发一次 `stop`（`turn` 自然结束不触发）；`config.hooks` 保留（`new_with_hooks` 供测试注入覆盖，正常工厂仍走 `Config::resolve` 读取用户级/受信项目配置）。（测试用构造 `new_with_hooks`）
- `2.2.2-fork.62` 起包含；`2.2.2-fork.61` 及更早不含。

## 2. 配置

- 无新增 UI/环境变量开关；沿用 `config.toml` `[[hooks.<event>]]`（`[hooks]` 段）与 `trust_project_hooks`。
- `matcher`（可选 glob）：`session_start` 匹配 source、`pre_compact` 匹配 trigger、`subagent_*` 匹配 mode、工具类事件匹配工具名；缺省匹配全部。

## 3. 代码地图

| 层               | 位置                                                                                                                                                                                                                                    | 说明                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| aionrs 配置/引擎 | `crates/aion-config/src/{hooks.rs,config.rs}`、`crates/aion-agent/src/{engine.rs,orchestration.rs,spawner.rs}`、`crates/aion-skills/src/hooks.rs`、`crates/aion-cli/src/{run.rs,json_stream/session.rs}`（`v0.2.23`，阶段 A `08de2ec`） | `HookEvent` 10 事件、`HookEngine::run_event`、env 变量、注入/阻断、配置合并、技能 frontmatter 映射 |
| AionCore         | `crates/aionui-ai-agent/src/manager/aionrs/agent.rs`（+92）、`agent_test.rs`（+220）（`a843ae08`）；`Cargo.toml`/`Cargo.lock`（`fcb608c3`）                                                                                             | `session_start`/`stop` 接线、config 保留、探针不触发、单测                                         |
| AionUi           | 无代码改动                                                                                                                                                                                                                              | 无 hooks 设置页/卡片（一期不做）                                                                   |

## 4. 已知限制

- `post_tool_use` 语义变化：工具失败不再触发 `post_tool_use`，只触发 `post_tool_use_failure`（依赖旧行为的配置需同时配置 failure 事件）。
- `permission_request` 仅 deny 且仅在 `needs_approval` 触发（不允许 hook 自动 allow/越过审批；`auto_approve`/Yolo 下不触发）。
- `pre_compact` 为 advisory，不可阻断压缩。
- `stop` 在 `cancel`/`kill`/`kill_and_wait`/删除时触发；turn 自然结束不触发。
- **HookEvent 协议可观测未实现**：aionrs `v0.2.23` 无 `ProtocolEvent::HookEvent`，hook 触发/阻塞结果暂不能经协议/WS 观测（留后续版本）。
- 子代理继承 hooks；`/clear`、`/compact` 触发 `session_start`。
- `user_prompt_submit` stdout 注入上下文上限 64 KiB。
- 其余三家 CLI（OpenCode/Codex/Gemini）hooks 未核实；未真机验证（MT-164 pending）。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-164（`2.2.2-fork.62` 起可验；pending）。
