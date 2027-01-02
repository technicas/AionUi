# 内置 Aion Agent 可配置语言服务（LSP）

> 适用版本：2.2.2-fork.64 起（`2.2.2-fork.89` 起新增 `hover` 动作） ｜ 状态：**尚未真机验证（实验性）**（`hover` 未真机，MT-252 pending） ｜ 最后核对：2027-01-02（台账+文档只读）

## 这是什么

在内置 Aion Agent 会话里，让助手调用你本机安装的语言服务器（Language Server）查代码：某文件的诊断（diagnostics）、符号定义跳转（definition）、查找引用（references）、悬停提示（hover，`2.2.2-fork.89` 起：查某符号的类型/文档信息）。此外，助手用写/改工具改完文件后，如果该文件的语言配置了语言服务器，会自动把诊断摘要附在工具结果后面。应用不内置语言服务器，需要你自行安装。

## 在哪里

- 只在**用户级**配置文件 `config.toml` 的 `[lsp.<语言>]` 段配置（不是项目里的 `.aionrs.toml`；项目级 `[lsp.*]` 会被忽略）。
- 没有界面设置面板。
- 未配置任何启用的 `[lsp.*]` 时，「LSP」工具不会出现，编辑文件也不做语言服务检查。

## 怎么用

1. 先自行安装语言服务器（例如 `npm install -g typescript-language-server typescript`，或安装 `rust-analyzer` 并放到 PATH 中；也可以写绝对路径）。
2. 在用户级 `config.toml` 里加配置（示例）：

```toml
[lsp.typescript]
command = "typescript-language-server"
args = ["--stdio"]

[lsp.rust]
command = "rust-analyzer"
```

- `command`：可执行文件名或绝对路径；`args`：启动参数；`root`（可选）：相对会话工作区的根目录；`enable`（可选，写了这条配置即默认启用；设 `false` 停用该条）。
- 语言匹配：内置表（typescript、javascript、rust、python、go、java、c、cpp、csharp、json、yaml、css、scss、html、ruby、php、lua、kotlin、swift、shellscript/bash/sh、toml、markdown），或直接用语言键作扩展名（如 `[lsp.zig]` 匹配 `.zig`）。

3. 在内置 Aion Agent 会话中请助手查代码（例如「看看 src/a.ts 有什么诊断」「找 foo 的定义」）。
   → 助手调用 LSP 工具：`diagnostics` 输出 `行:列 级别: 消息 [来源 代码]`（最多 50 条，其余提示）；`definition` / `references` 输出 `路径:行:列-行:列`（references 含声明）；`hover` 输出 `Hover of <文件>:<行>:<列>` 加换行后的类型/文档文本（Markdown 或纯文本原样给出；无可悬停内容时为 `Hover of <文件>:<行>:<列>: none found`）。例如请助手「看看 src/a.ts 第 10 行 foo 的类型」即可触发 `hover`。
4. 让助手用写/改/多文件补丁工具改一个已配置语言的文件。
   → 工具结果末尾若该文件有诊断，会附 `LSP diagnostics for <文件> (N):` 摘要（最多 10 条）；没有诊断或无配置时不附。

## 默认值与开关

| 项         | 说明                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------- |
| 默认       | 功能默认关：无 `[lsp.*]` 配置时不启用、不注册工具、不做诊断                                 |
| 开关       | 写了某条 `[lsp.*]` 配置，该条默认启用（`enable` 默认 `true`）；设 `enable = false` 停用该条 |
| 位置       | 仅用户级 `config.toml`；项目 `.aionrs.toml` 忽略                                            |
| 语言服务器 | 需自装（命令在 PATH 或写绝对路径）                                                          |
| 位置约定   | 行/列从 1 开始；字符按 UTF-16 计数                                                          |

## 限制与已知问题

- 不内置任何语言服务器；不安装不会工作。
- 工具动作：`diagnostics` / `definition` / `references` / `hover`（`hover` 自 `2.2.2-fork.89` 起）；仍没有文档符号（documentSymbol）等。
- **尚未对真实语言服务器实跑、尚未真机**；跨平台行为未验证。
- 无界面设置，只能改用户级 `config.toml`；项目级配置被忽略（仓库不能决定启动哪个程序）。
- 输出上限：`diagnostics` 最多 50 条；`definition`/`references`/`hover` 结果最多 20,000 字符；编辑后摘要最多 10 条。
- 语言服务失败不影响编辑本身（只在工具结果里体现）。

## 适用版本

- `2.2.2-fork.64` 起提供。
- `2.2.2-fork.89` 起：新增 `hover` 动作（悬停提示；`2.2.2-fork.89` 起包含（已出包）；aionrs v0.2.36 `44e0ea8` + AionCore `6e296b95`；复核 P5-1877 通过（P0=0/P1=0/P2=0/P3=5））。`2.2.2-fork.88` 及更早：没有 `hover`（调用报 invalid action）。
- `2.2.2-fork.63` 及更早：无 LSP 工具与配置。

对应开发说明（内部）：`docs/fork/features/lsp.md`（REQ-054）。
