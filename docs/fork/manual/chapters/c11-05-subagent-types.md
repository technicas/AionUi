# 子代理类型与自定义子代理配置（explore / verifier / general / `[agents]`）

> 适用版本：2.2.2-fork.73 起（`2.2.2-fork.74` 起含内置 `fork` 类型；`2.2.2-fork.75` 起子代理卡显示类型标识；`2.2.2-fork.89` 起 typed 子代理提示按类型干净重建） ｜ 状态：**尚未真机验证（实验性）** ｜ 最后核对：2027-01-02（docs/代码只读）

## 这是什么

派生子代理时可以指定「类型」，不同类型有不同的工具权限与角色要求：

| 类型       | 定位                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `explore`  | 只读探索：只允许 Read / Grep / Glob，禁用写、改、执行；默认最多 50 轮                              |
| `verifier` | 独立验证：同样只读；要求逐项结论并附证据、不得以主观判断代替证据；需要实际运行命令时交给父代理执行 |
| `general`  | 无限制，与未指定类型等价（不追加角色提示、行为与旧版一致）                                         |
| `fork`     | 继承父上下文的分支子代理，见 c11-04（`2.2.2-fork.74` 起）                                          |

还可以在用户级配置文件里定义自己的子代理类型 `[agents.<名称>]`：自定义工具白/黑名单、是否只读、模型、轮次与输出上限、追加的角色提示。

## 在哪里

- 内置 Aion Agent 会话中，模型调用 `Spawn` 时用 `subagent_type`（别名 `agent`）选择类型。
- 自定义类型写在用户级 `%APPDATA%\aionrs\config.toml` 的 `[agents.<名称>]` 段（项目级 `.aionrs.toml` 里的 `[agents]` 会被忽略并提示请写到用户级配置）。
- 子代理卡与活动摘要的类型标识：`explore` / `verifier` / `fork` 有本地化标签，自定义/未知类型显示原文（过长截断）。

## 怎么用

1. 让模型按类型派生子代理，例如 `subagent_type: "explore"`（只读探索）或 `"verifier"`（独立验证）。
   → 子代理只能使用该类型允许的工具；`explore` / `verifier` 无法写文件或执行命令。
2. 定义自己的类型：在 `config.toml` 增加一段，例如：

```toml
[agents.reviewer]
description = "只读代码审查"
read_only = true
max_turns = 20
system_prompt = "你是严格的代码审查者，逐条给出问题与证据。"
```

3. 保存后重启（或新会话）生效；让模型使用 `subagent_type: "reviewer"`。
   → `2.2.2-fork.89` 起 typed 子代理提示按类型**干净重建**：只含子代理自身工具指引与类型角色段、父自定义提示（custom prompt）、AGENTS.md（不再追加在父完整系统提示之后；不含 memory/task board/委派/verification/skills）；`read_only = true` 强制禁用写/改/执行；`tools = []` 表示严格空工具集（不写 `tools` 才继承父策略）。
4. 类型名写错时：整批不启动并报错，列出可用类型（例如 `Unknown subagent_type '<名称>'. Available types: explore, verifier, general, fork, …`）。

## 默认值与开关

`[agents.<名称>]` 字段（用户级 `config.toml`；全部可选）：

| 字段                | 说明                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `description`       | 说明文本（无长度限制）                                                                                    |
| `system_prompt`     | 类型角色段（≤8192 字节）；`2.2.2-fork.89` 起 typed 子代理提示重建时接在父自定义提示之后                   |
| `model`             | 覆盖子代理使用的模型（不做格式校验）                                                                      |
| `max_turns`         | 1 至 `[subagent].max_turns`（默认上限 200）                                                               |
| `max_output_tokens` | 256 至 `[subagent].max_output_tokens`（默认上限 32768）                                                   |
| `tools`             | 6 个基础工具（Read / Write / Edit / ExecCommand / Grep / Glob）内的允许列表；省略=继承父策略；`[]`=无工具 |
| `deny_tools`        | 6 个基础工具内的禁用列表                                                                                  |
| `read_only`         | 为真时强制禁用 Write / Edit / ExecCommand                                                                 |
| `memory`            | 仅接受 `none` 或留空                                                                                      |

- 类型名称规则：小写字母/数字/下划线/连字符，1–32 个字符；保留名 `general` / `explore` / `verifier` / `fork` 不可重定义。
- 配置有误时启动阶段就会报错并指出具体类型与字段（不会带错运行）。
- 类型只能收窄父会话的工具权限，不能放大：最终策略 = 父策略 ∩ 类型允许 − 类型禁用 − 父级禁用项。
- 无界面设置项；`[subagent]` 的并发/轮次/输出上限继续生效。

## 限制与已知问题

- `2.2.2-fork.89` 起：typed 子代理（`explore` / `verifier` 与全部自定义 `[agents.<名称>]`，含未写 `system_prompt` 者）的提示按类型**干净重建**——只含子代理自身工具指引与类型角色段、父自定义提示、AGENTS.md（及 toon 若开），不含 memory、task board、委派、verification、skills；`general` / `fork` 不变（`2.2.2-fork.88` 及更早：自定义 `system_prompt` 是追加在父完整系统提示之后，不会按类型干净重建提示，可能受父提示影响）。
- 已知限制（`2.2.2-fork.89` 起）：父自定义提示若写了只适用于父代理的指令（如任务板、团队工具），仍会被子代理读到；typed 子代理提示骤减对模型行为的影响尚未真机验证（见下；MT-205 fork.89 补充待验）。
- `explore` / `verifier` 的默认轮次/输出上限只在通过 `Spawn` 选择类型时生效。
- 顶层类型名写了未知值、但每个任务都显式指定了类型时不会报错（未使用的顶层默认值不校验）。
- `WaitAgent` 不显示类型；`description` / `model` 不做长度或格式限制；`memory` 留空视为 `none`。
- 子代理审批沿用既有通道（继承父审批、`[子代理 <名称>]` 前缀），详见 c11-06。
- **尚未真机验证**：`explore` / `verifier` 在真实模型中是否遵守只读约束、`Spawn` 类型选择与未知类型整批不启动、`[agents]` 配置加载与错误提示、前后台类型保持、类型标识展示等均待真机走查；`2.2.2-fork.89` 起 typed 子代理提示干净重建后的模型行为影响同样待真机（MT-205 fork.89 补充 pending）。

## 适用版本

- `2.2.2-fork.73` 起：内置类型 `explore` / `verifier` / `general` 与用户级 `[agents.<名称>]` 自定义配置。
- `2.2.2-fork.74` 起：新增内置保留类型 `fork`。
- `2.2.2-fork.75` 起：子代理卡与活动摘要显示类型标识。
- `2.2.2-fork.89` 起：typed 子代理提示按类型干净重建（`2.2.2-fork.89` 起包含（已出包）；aionrs v0.2.36 `c9daa67` + AionCore `6e296b95`；复核 P5-1877 通过（P0=0/P1=0/P2=0/P3=5）；`2.2.2-fork.88` 及更早：提示追加在父完整系统提示之后）。
- `2.2.2-fork.72` 及更早：`Spawn` 没有类型选项，也没有 `[agents]` 自定义配置。

对应开发说明（内部）：`docs/fork/features/subagent-types.md`
