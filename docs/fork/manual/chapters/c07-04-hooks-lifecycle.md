# 生命周期扩展 hooks（内置 Aion Agent 会话）

> 适用版本：2.2.2-fork.62 起（旧 10 事件）；`2.2.2-fork.64` 起 +2 事件；`2.2.2-fork.75` 起新增 6 事件（共 18）；`2.2.2-fork.84` 起新增 `TOOL_INPUT_PATH` 环境变量与更广的 `file_match` 匹配 ｜ 状态：**尚未真机验证（实验性）** ｜ 最后核对：2026-12-31（docs/代码只读）

## 这是什么

在**内置 Aion Agent 会话**的生命周期关键点（会话启动、工具调用前后、压缩、回合结束、任务完成等）自动运行你配置的本地命令——即 hooks。命令通过环境变量拿到事件与工具输入信息；部分事件可用退出码「阻断」：例如在工具执行前拦截某条命令，或在提交提示时中止本回合。其余事件只作通知（不改会话结果）。

## 在哪里

- 用户级配置文件：Windows 为 `%APPDATA%\aionrs\config.toml`（其它系统为应用配置目录下的 `config.toml`），在 `[[hooks.<事件名>]]` 段里配置。
- 项目级 `.aionrs.toml` 里的同名段仅在信任项目 hooks（`trust_project_hooks = true`）时合并生效；默认不合并。
- 没有界面开关或设置项。

## 怎么用

1. 打开用户级 `config.toml`，按事件新增一段，例如（示例来自内置引擎文档）：

```toml
[[hooks.post_tool_use]]
name = "rustfmt"
tool_match = ["Write", "Edit"]
file_match = ["*.rs"]
command = "rustfmt \"$TOOL_INPUT_FILE_PATH\""
```

2. 常用字段：`name`（名称）、`command`（要执行的命令；事件信息全部经环境变量传入，不要把变量拼进命令文本）、`tool_match`（工具名过滤器，如 `["Write","Edit"]`）、`file_match`（文件路径通配符，如 `["*.rs","*.ts","*.tsx"]`）、`matcher`（按事件主体匹配，如 `startup|resume`）、`timeout_ms`（超时毫秒，默认 30000）。
3. 保存后对新的内置 Aion Agent 会话生效：到达对应事件时运行命令；应用日志里能看到 hooks 运行记录（成功/失败/耗时）。
4. 例如：在 `pre_tool_use` 里对某命令非零退出即拦截该工具调用；在 `user_prompt_submit` 里非零退出即中止本回合不调用模型；成功时其标准输出会作为上下文注入（最多 64 KiB）。

### 可配置的 18 个事件（参考表）

| 事件                               | 何时触发                                                                     | 行为                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `pre_tool_use`                     | 工具调用前                                                                   | **可阻断**：非零退出即不执行该工具                                            |
| `post_tool_use`                    | 工具成功之后                                                                 | 通知；标准输出注入下一条模型请求（≤64 KiB）                                   |
| `post_tool_use_failure`            | 工具失败之后                                                                 | 通知（工具失败**不再**触发 `post_tool_use`）                                  |
| `stop`                             | 取消/停止/删除会话时                                                         | 通知（回合自然结束不触发，用 `turn_end`/`stop_failure`）                      |
| `session_start`                    | 会话首个回合前一次；`/clear`、`/compact` 也触发（`matcher`=startup\|resume） | 通知                                                                          |
| `user_prompt_submit`               | 你提交消息时                                                                 | **可阻断**：非零退出中止本回合并提示；成功时 stdout 注入该轮上下文（≤64 KiB） |
| `pre_compact`                      | 压缩之前（`matcher`=auto\|manual）                                           | 通知（不可阻断）                                                              |
| `post_compact`                     | 压缩成功之后                                                                 | 通知（不提供消息/摘要内容）                                                   |
| `subagent_start` / `subagent_stop` | 子代理开始/结束（`matcher`=mode）                                            | 通知                                                                          |
| `permission_request`               | 某个操作需要你审批时                                                         | **仅能否决**：非零退出即拒绝该次审批；不能自动放行；全自动模式不触发          |
| `permission_denied`                | 工具调用被拒绝后                                                             | 通知                                                                          |
| `notification`                     | 通知注入前（`matcher`=通知类型）                                             | 通知                                                                          |
| `task_created` / `task_completed`  | 任务板创建/完成任务时（`matcher`=任务 id）                                   | 通知；重复完成会再次触发                                                      |
| `turn_end`                         | 回合结束（`matcher`=completed\|interrupted\|failed）                         | 通知；被拦截的提示与斜杠命令不触发                                            |
| `session_end`                      | 应用退出时（约 3 秒宽限，`matcher`=退出原因）                                | 通知                                                                          |
| `stop_failure`                     | 停止失败（`matcher`=failed\|interrupted）                                    | 通知                                                                          |

## 默认值与开关

| 项           | 说明                                                                                                                                                                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 超时         | 默认 30000 毫秒；观察类事件建议设短（如 5000）                                                                                                                                                                                                             |
| 环境变量     | `HOOK_EVENT`、`HOOK_HOOK_NAME`、`SESSION_ID`，以及按事件的 `TOOL_NAME`、`TOOL_INPUT`、`TOOL_INPUT_FILE_PATH`、`TOOL_INPUT_COMMAND`、`TOOL_INPUT_PATTERN`、`TOOL_INPUT_PATH`（fork.84 起）、`USER_PROMPT`、`COMPACT_TRIGGER` 等；单个值超过 64 KiB 会被截断 |
| 项目级 hooks | `.aionrs.toml` 同名段仅在 `trust_project_hooks = true` 时合并；技能里声明的 hooks 只支持既有 10 个事件（新事件写在那里会被忽略并告警）                                                                                                                     |
| 子代理       | 继承父会话的 hooks 配置（Fork 子代理共享任务板时会触发 `task_created`/`task_completed`；标准子代理不触发）                                                                                                                                                 |

## 限制与已知问题

- **fork.84 起的两处增量**：① 新增环境变量 `TOOL_INPUT_PATH`——`Grep`/`Glob` 的搜索根目录 `path`（与文件路径变量分开）；`TOOL_INPUT_FILE_PATH` 自 fork.84 起并覆盖 `LSP` 的 `file` 与 `ApplyPatch` 第一个操作的路径。② `file_match` 匹配更广：除 `file_path` 外，也匹配 `LSP` 的 `file`、`Grep`/`Glob` 的 `path`、以及 `ApplyPatch` 每个操作的 `path`/`new_path`（任一命中即算通过）；没有路径输入的工具对非空 `file_match` 不匹配。
- `post_tool_use` 语义变化：工具失败只触发 `post_tool_use_failure`；依赖旧行为的配置请同时配置失败事件。
- `permission_request` 只能拒绝、不能自动允许；全自动模式不触发。`pre_compact`/`post_compact` 不可阻断压缩。
- 新 6 个事件（`post_compact`/`permission_denied`/`notification`/`task_created`/`task_completed`/`stop_failure`）会同步等待：最坏会给对应动作增加钩子耗时，请设合理超时。
- `permission_denied` 不覆盖策略层直接拒绝与重复调用；`permission_denied`/任务类事件不提供 `SESSION_ID`；团队任务板不触发任务事件。
- hooks 命令以当前用户权限在本机执行——只配置你信任的命令。
- **尚未真机验证**：18 个事件的实际触发、环境变量取值、超时与阻断表现均未真机走查（旧事件与新事件均待走查）。

## 适用版本

- `2.2.2-fork.62` 起：既有 10 个事件（`pre_tool_use`、`post_tool_use`、`post_tool_use_failure`、`stop`、`session_start`、`user_prompt_submit`、`pre_compact`、`subagent_start`、`subagent_stop`、`permission_request`）。
- `2.2.2-fork.64` 起：新增 `turn_end`、`session_end`（共 12 个）。
- `2.2.2-fork.75` 起：新增 6 个事件（共 18 个）。
- `2.2.2-fork.84` 起：新增 `TOOL_INPUT_PATH` 环境变量与更广的 `file_match` 匹配（同上）。
- `2.2.2-fork.61` 及更早：无 hooks 支持。

对应开发说明（内部）：`docs/fork/features/hooks-lifecycle.md`（REQ-050）
