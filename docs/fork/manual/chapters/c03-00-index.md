# 第 3 章 团队协作（c03-*）

- 适配版本基线：`2.2.2-fork.87`（凡 `2.2.2-fork.87` 及更早版本起的功能在本版均包含；其余按各篇「适用版本」）。对应条目：§3（I-27 ~ I-42，共 16 条，全部覆盖）。
- 写作规范：见 `README.md`「怎么读」与「更新规则」（统一六段模板；禁内部黑话；数字/文案以 docs 或代码原文为准；未真机篇首标注）。

## 本章文件

| 文件                                                         | 一句话                                                          | 覆盖条目         | 状态                                     |
| ------------------------------------------------------------ | --------------------------------------------------------------- | ---------------- | ---------------------------------------- |
| [c03-team-runtime.md](./c03-team-runtime.md)                 | 团队运行态：每个成员一条会话、忙时排队/插话、空闲 30 分钟回收   | I-27             | 尚未真机验证（实验性）                   |
| [c03-team-mentions.md](./c03-team-mentions.md)               | 团队会话输入 `@@` 提及本团队成员                                | I-28             | 尚未真机验证（实验性）                   |
| [c03-team-skill-approval.md](./c03-team-skill-approval.md)   | 成员技能从哪来：Lead 投递、成员申请、审批（批准/拒绝）          | I-29             | 尚未真机验证（实验性）                   |
| [c03-member-skill-assign.md](./c03-member-skill-assign.md)   | 用户直接在成员技能徽标里「添加技能」                            | I-30             | 尚未真机验证（实验性）                   |
| [c03-member-rules.md](./c03-member-rules.md)                 | 团队成员专属规则（追加在助手规则之后）                          | I-31             | 可用（部分路径尚未真机验证）             |
| [c03-team-chinese-clause.md](./c03-team-chinese-clause.md)   | 团队简体中文思考/回复条款                                       | I-32             | 可用（仅观察级真机；提示词约束非硬保证） |
| [c03-team-content-width.md](./c03-team-content-width.md)     | 会话内容宽度 4 档（窄 720 / 中 960 / 宽 1200 / 满宽）           | I-33             | 尚未真机验证（实验性）                   |
| [c03-team-status-dot.md](./c03-team-status-dot.md)           | 成员状态圆点（工作/空闲即时变色）                               | I-34             | 可用                                     |
| [c03-team-parallel-view.md](./c03-team-parallel-view.md)     | 并行视图：待审批权限回填与 `‼️` 角标、一屏 2–5 列、汇报通知开关 | I-35、I-36、I-37 | 尚未真机验证（实验性）                   |
| [c03-team-swap-leader.md](./c03-team-swap-leader.md)         | 更换团队 Leader（成员菜单「设为 Leader」）                      | I-38             | 尚未真机验证（实验性）                   |
| [c03-team-context-consult.md](./c03-team-context-consult.md) | 成员会话上下文 ≥60% 时的压缩/清空/不动三选一咨询                | I-39             | 可用（部分路径尚未真机验证）             |
| [c03-team-autonomy-optin.md](./c03-team-autonomy-optin.md)   | 自动续跑改为手动开启（默认关闭；胶囊按钮或对话确认）            | I-40             | 尚未真机验证（实验性）                   |
| [c03-team-long-run.md](./c03-team-long-run.md)               | 团队自动续跑与长程模式：预算、状态条、确认卡、停止              | I-41             | 尚未真机验证（实验性）                   |
| [c03-rules-live-reload.md](./c03-rules-live-reload.md)       | 团队规则即时生效（改助手/成员规则后下一回合生效）               | I-42             | 尚未真机验证（实验性）                   |

- 合计 14 篇（覆盖 16 条）；与其它章交叉：成员技能「直接添加」见 `c03-member-skill-assign.md`；助手规则编辑本身见 `c02-assistant-rules.md`；AI 间回复折叠见 `c02-ai-message-collapse.md`。

## 使用提示

- 团队相关设置多在 **设置 → 系统**（一屏显示的角色数、自动续跑与预算、团队 Agent 汇报通知）与 **设置 → 外观**（会话内容宽度）；`@@` 提及沿用跨会话提及总开关。
- 状态为「尚未真机验证（实验性）」的篇目：步骤来自设计/实现，真机表现可能与此有差异；发现不一致请回报。
