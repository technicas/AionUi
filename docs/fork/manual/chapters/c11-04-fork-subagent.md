# Fork 子代理（继承父上下文的子代理，类型 `fork`）

> 适用版本：2.2.2-fork.74 起（`2.2.2-fork.75` 起修复计划模式守卫与显式审批；`2.2.2-fork.78` 起禁用工具集含 `Monitor`） ｜ 状态：**尚未真机验证（实验性）** ｜ 最后核对：2026-12-31（docs/代码只读）

## 这是什么

创建子代理时把类型指定为 `fork`，这个子代理会**继承父会话当前的全部上下文**——已有对话历史、系统提示、当前模型、工具策略与工具集——从你给它的任务提示继续工作。适合「把一份已了解背景的工作分叉出去并行处理」。Fork 子代理**必须后台运行**，并且不能再派生或管理子代理，不能用问答、计划模式和后台任务工具。

## 在哪里

- 内置 Aion Agent 会话中，模型调用 `Spawn` 并指定 `subagent_type: "fork"`（别名 `agent: "fork"`）。
- 对话里出现在「子代理」卡与活动摘要「子代理」块中，类型标识为「Fork」；`ListAgents` 的类型列显示 `fork`。

## 怎么用

1. 让模型把一项工作「分叉」交给 Fork 子代理（指定 `subagent_type: "fork"`，可不写后台参数）。
   → 自动按后台运行（结果给出子代理 ID，出现子代理卡）。
2. 管理方式与普通后台子代理相同：`ListAgents` 查看、`WaitAgent` / `TaskOutput` 等待、`SendMessage` 续聊、`ResumeAgent` 恢复、`InterruptAgent` 中断、`CloseAgent` 关闭。
3. 预期：Fork 子代理沿用父对话历史（不包含父当前这一步尚未完成的助手回复）与父系统提示，其首条输入是你的任务提示（前面带一段固定说明）；完成后按普通子代理结算卡片并（默认）通知父回合。

## 默认值与开关

| 项              | 说明                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 保留类型名      | `fork` 为内置保留类型，不能在 `[agents]` 里自定义同名类型（配置即报错）                                                                                                                                                                                                                                                                                             |
| 强制后台        | 显式 `run_in_background=false` 会报错「fork sub-agents must run in the background (run_in_background=true)」；没有后台支持时报「Fork sub-agents require background support」；没有可继承的上下文时报「fork is only available from a live parent context」                                                                                                           |
| 轮次 / 输出上限 | fork 默认 `max_turns` 50（受 `[subagent].max_turns` 上限夹取）；`max_output_tokens` 取 `[subagent].max_output_tokens`（默认 4096）                                                                                                                                                                                                                                  |
| 会话持久化      | Fork 子代理不落盘（不写会话文件）                                                                                                                                                                                                                                                                                                                                   |
| 禁用工具        | Fork 内禁用 16 项：子代理管理（`Spawn` / `ListAgents` / `SendMessage` / `WaitAgent` / `InterruptAgent` / `ResumeAgent` / `CloseAgent`）、问答、计划模式进入/退出、后台任务工具（`TaskOutput` / `TaskStop` / `BashOutput` / `KillShell` / `ListBackgroundTasks` / `Monitor`）；当 `[tools] exec_command_requires_explicit_approval = true` 时 `ExecCommand` 也被禁用 |
| 开关            | 无新增环境变量/设置项                                                                                                                                                                                                                                                                                                                                               |

## 限制与已知问题

- Fork 继承父**当前完整**对话历史（不裁剪）：父会话接近上下文上限时，Fork 首轮可能触发压缩或超出上限。
- 与父会话共享可变状态（文件状态缓存、任务板、记忆目录、MCP/LSP 工具等）：父子并发写同一文件时以最后写入为准；Fork 内成功的任务板调用也会触发任务事件。
- 计划模式下不能发起 Fork（计划模式守卫会拒绝非只读工具调用）。
- Fork 子代理内前台命令不会自动转后台，`Monitor` 禁用（属于上面 16 项禁用），休眠拦截仍然生效。
- 继承父工具池与 hooks；审批通道继承父会话设置。
- 类型标识（「Fork」标签）自 `2.2.2-fork.75` 起在子代理卡与活动摘要中显示。
- **尚未真机验证**：真实模型中 Fork 的上下文继承与缓存命中、只读/拒绝行为、任务板并发、计划守卫与审批表现均待真机走查。

## 适用版本

- `2.2.2-fork.74` 起提供 Fork 子代理（类型 `fork`）。
- `2.2.2-fork.75` 起：计划模式执行层守卫、显式审批保留、快照字段修复。
- `2.2.2-fork.78` 起：禁用工具集 16 项（新增 `Monitor`）；`2.2.2-fork.77` 及更早为 15 项。
- `2.2.2-fork.73` 及更早：没有 `fork` 子代理类型。

对应开发说明（内部）：`docs/fork/features/fork-subagent.md`
