# §11 子代理 / 编排 / 目标 / 工具执行

本章介绍：内置 Aion Agent 会话里的后台任务与任务板、子代理（管理与 Fork、类型与自定义）、子代理编排改进、Solo 会话的显式目标，以及内置联网搜索与删除后不自动恢复。

| 文件                                                                                 | 一句话                                                                                                       | 状态                         |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| [c11-01-background-tasks.md](c11-01-background-tasks.md)                             | 后台任务与长命令：后台运行、前台自动转后台、休眠命令拦截、增量等待、终止与列表（I-66）                       | 尚未真机验证（实验性）       |
| [c11-02-solo-task-board.md](c11-02-solo-task-board.md)                               | solo 任务板（TaskCreate / TaskUpdate / TaskList）与统一后台任务入口（TaskOutput / TaskStop）（I-67）         | 尚未真机验证（实验性）       |
| [c11-03-subagent-management.md](c11-03-subagent-management.md)                       | 子代理管理：Spawn / ListAgents / SendMessage / WaitAgent / InterruptAgent / ResumeAgent / CloseAgent（I-68） | 尚未真机验证（实验性）       |
| [c11-04-fork-subagent.md](c11-04-fork-subagent.md)                                   | Fork 子代理：继承父上下文的子代理（类型 `fork`，强制后台运行）（I-69）                                       | 尚未真机验证（实验性）       |
| [c11-05-subagent-types.md](c11-05-subagent-types.md)                                 | 子代理类型（explore / verifier / general）与用户级 `[agents]` 自定义配置（I-70）                             | 尚未真机验证（实验性）       |
| [c11-06-agent-orchestration.md](c11-06-agent-orchestration.md)                       | 子代理任务编排改进：委派与验证提示、后台完成通知、子代理审批冒泡、等待可取消、团队角色提示（I-71）           | 尚未真机验证（实验性）       |
| [c11-07-solo-goal.md](c11-07-solo-goal.md)                                           | Solo 会话显式目标：设定目标与完成标准，空闲自动续跑（I-72）                                                  | 尚未真机验证（实验性）       |
| [c11-08-websearch.md](c11-08-websearch.md)                                           | 内置联网搜索（`aionui-websearch`：web_search / web_fetch，默认勾选，SearXNG → Bing 降级）（I-73）            | 可用（部分路径尚未真机验证） |
| [c11-09-websearch-delete-stays-deleted.md](c11-09-websearch-delete-stays-deleted.md) | 删除内置联网搜索后重启不再自动恢复（软删防复活）（I-74）                                                     | 尚未真机验证（实验性）       |

- 说明：本章 9 条（I-66～I-74）中，I-73（联网搜索）多数人工验收步骤已通过，但「删除后重启不自动恢复」尚未真机验证，按规则标「可用（部分路径尚未真机验证）」；其余 8 条在清单中为「未验/单测」，按规则标「尚未真机验证（实验性）」。各篇「限制与已知问题」分别列出已有自动化测试/人工验收覆盖与待真机走查的点。
- 工具名（如 `ExecCommand`、`Spawn`、`web_search`）、配置文件路径与键名（`%APPDATA%\aionrs\config.toml`）属用户可见操作项，按原文书写。
