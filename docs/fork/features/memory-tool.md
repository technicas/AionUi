# 内置 aionrs 记忆写入 / Memory 工具（REQ-046）

关联：REQ-046（见 [ISSUES.md](../ISSUES.md#req-046)）、MT-159、BUG-122。**状态：partial（aionrs `v0.2.22` `80f49c2`（阶段 A `e918e63`）+ AionCore `ce08f0b6`/`1f41ae37` 阶段 B 稳定 `memory_dir`；AionUi 无代码改动；`2.2.2-fork.61` 起包含，`2.2.2-fork.60` 及更早不含；待真机 MT-159）**。；`2.2.2-fork.79` 起另有 REQ-059 记忆按 query 召回（[memory-recall.md](./memory-recall.md)；aionrs `dcddc694` P5-1385；复核 P5-1403 接受）

## 1. 触发与默认行为

- 内置 aionrs 会话中模型可调用 `Memory` 工具（`action`：`read`/`list`/`write`/`delete`）：`write` 按 `<type>_<name>.md` 写入（同 type 同名覆盖即更新）并 `remove_index_entry` + `append_index_entry` 维护 `MEMORY.md`；`delete` 删文件并移除索引行（拒删 `MEMORY.md`）；`read` 返回 frontmatter + 正文；`list` 返回 `MEMORY.md` 索引 + 文件清单；越界（`../`、绝对路径、路径分隔符、symlink 逃逸）拒绝；工具 `category=Edit`。
- `memory_dir` 注入优先级：`AgentBootstrap::memory_dir` → `Config.memory_dir` → `auto_memory_dir(workspace)`（`AIONRS_MEMORY_DIR` 进程 env 回退保留）；启动 `ensure_memory_dir` 建目录（失败 warn 降级为 None：不注入 prompt、不注册工具）；prompt 改指 `Memory` 工具。
- AionCore 阶段 B 计算稳定目录：`<data_dir>/aionrs-memory/users/<user>/projects/<project>/memory`（`memory_scope.rs:22-56`）；`user` = `aionui_common::user_dir_name(user_id)` 失败回退 `sanitize_key(user_id)`；`project`：自动/临时会话（`is_custom_workspace=false` 或 workspace 去空白为空）→ `default`；自定义 workspace → 反斜杠转 `/`、去尾 `/`、小写、非 ASCII 字母数字转 `-`、去首尾 `-`、空 → `default`；>120 字符截前 100 + `-` + `fnv1a64` 16 hex。
- 接线：`factory/aionrs.rs:180,215` 计算并写入 `AionrsResolvedConfig.memory_dir: Some(memory_dir)`（日志 `memory_dir = %memory_dir.display()`）；`types.rs` 增 `memory_dir: Option<PathBuf>`；`manager/aionrs/agent.rs:253-254` 赋 `config.memory_dir = config_extra.memory_dir.clone()`（`None` 保留 aionrs 回退）；`provider_health.rs` 探针传 `None`。
- 渠道 source 策略只 deny `Skill`/`AskUserQuestion`，不影响 `Memory`（单测断言渠道会话 `Memory` 可用）。
- `2.2.2-fork.61` 起包含；`2.2.2-fork.60` 及更早不含。

## 2. 配置

- 无新增设置项、环境变量或开关。
- 目录由 AionCore 按 `data_dir` + user + project 计算，AionUi 无配置项。
- `provider_health` 探针不传 `memory_dir`（不触碰用户记忆目录）。

## 3. 代码地图

| 层               | 位置                                                                                                                                                                                  | 说明                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 工具/配置 | `crates/aion-agent/src/memory_tool.rs`、`crates/aion-config/src/config.rs`（`memory_dir`）、`crates/aion-memory/src/prompt.rs`、`bootstrap.rs`（v0.2.22 `80f49c2`，阶段 A `e918e63`） | `Memory` read/list/write/delete；`Config.memory_dir`/`AgentBootstrap::memory_dir`；`ensure_memory_dir`；prompt 改指 `Memory` 工具 |
| AionCore 作用域  | `crates/aionui-ai-agent/src/manager/aionrs/memory_scope.rs:22-56`                                                                                                                     | `memory_dir_for` / `project_key` / `sanitize_key` / `fnv1a64`；`DEFAULT_PROJECT_KEY="default"`                                    |
| AionCore 接线    | `crates/aionui-ai-agent/src/factory/aionrs.rs:180,215`、`factory/context.rs`、`types.rs`、`manager/aionrs/agent.rs:253-254`、`services/provider_health.rs`（`ce08f0b6`/`1f41ae37`）   | 计算并传递 `memory_dir`；`provider_health` 传 `None`                                                                              |
| 测试             | `memory_scope_test.rs`（+106）、`agent_test.rs`（+190）、`embedded_tool_policy.rs`；aionrs `aion-memory`/`aion-tools`/`aion-agent` 单测                                               | 覆盖 default/custom workspace、大小写/斜杠归一、截断哈希、空值、越界拒绝、索引维护                                                |
| AionUi           | 无代码改动（仅台账 ISSUES/MANUAL-TESTS，`0d0857382`）                                                                                                                                 | 本功能不经前端专属 UI                                                                                                             |

## 4. 已知限制

- **旧记忆未迁移**：历史 `%APPDATA%\aionrs\projects\<sanitized workspace>\memory\` 内容不在新 `<data_dir>\aionrs-memory\...` 作用域；需人工迁移或重新写入。
- **自动/临时会话共享 `default`**：同用户自动会话全部落 `<user>/projects/default/memory`，不再按临时会话 workspace 隔离。
- 自定义 workspace 的 project key 经小写/斜杠归一 + 非字母数字转 `-`，不同路径可能归一为同一键（未评估碰撞）。
- `ExecCommand` 仍无写路径边界（可经 shell 绕过 memory 目录）。
- `write` 按 `<type>_<name>.md` 命名，历史非规范命名文件（如 `project-p5-939-*.md`）`read`/`delete` 可用但不能原地覆盖，更新需先删旧文件。
- 子代理无 `Memory` 工具；`provider_health` 不传 `memory_dir`。
- 未真机（MT-159 pending）；未读用户实际 data_dir 下 `aionrs-memory` 产物；未做多用户真机隔离；未做真实模型联调。
- 复发/回归判据：真机 aionrs 会话出现 `Refusing to access ... memory` 的 Write 拒绝；prompt 称目录存在但实际未创建；模型仍用 Write 写 memory 失败；`MEMORY.md` 出现重复/缺失索引行；自动会话每次新会话读不到上次记忆（回到临时 workspace 碎片）。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-159（`2.2.2-fork.61` 起可验；pending）。
