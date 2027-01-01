# §1 开始使用与版本

> 《AionUi fork 使用手册》第 1 章 ｜ 覆盖清单条目 I-01～I-09、I-76 ｜ 最后核对：2027-01-02（docs/代码只读）

装好 fork 包后从这里开始：先看「开始使用」完成启动与更新，其余各篇按需查。本手册只写 fork 版新增或与官方原版不同的功能；新建会话、发消息、切换模型等通用操作沿用应用内既有界面，不在这里重复。

## 本章包含

| 文件                                                       | 一句话                                                                     | 状态                         |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------- |
| [c01-welcome.md](./c01-welcome.md)                         | 安装与启动、Local 免登录本地模式、`update-app.cmd` 更新、基础操作入口      | 可用                         |
| [c01-zoom.md](./c01-zoom.md)                               | 界面缩放：设置→外观→缩放、视图菜单与快捷键                                 | 尚未真机验证（实验性）       |
| [c01-crash-reports.md](./c01-crash-reports.md)             | 崩溃报告与每日诊断日志：fork 本地构建默认关闭，无运行时开关                | 可用（默认关闭）             |
| [c01-office-preview.md](./c01-office-preview.md)           | Office 预览与 officecli：缺失/旧版时弹窗确认，按固定版本校验安装           | 尚未真机验证（实验性）       |
| [c01-assistant-avatar.md](./c01-assistant-avatar.md)       | 助手头像上传图片（PNG/JPEG/WebP/GIF，≤2 MB）                               | 尚未真机验证（实验性）       |
| [c01-delete-conversation.md](./c01-delete-conversation.md) | 会话永久删除：危险色菜单 + 二次确认，不可恢复                              | 尚未真机验证（实验性）       |
| [c01-message-search.md](./c01-message-search.md)           | 消息搜索：跨会话检索与会话内 Ctrl/Cmd+F                                    | 尚未真机验证（实验性）       |
| [c01-runtime-recovery.md](./c01-runtime-recovery.md)       | 长程稳定性：空闲回收/自动重建、渠道启动失败重试与重启自恢复                | 可用（部分路径尚未真机验证） |
| [c01-antigravity.md](./c01-antigravity.md)                 | Antigravity CLI 助手：安装登录 agy、重启识别、直连会话与权限审批、版本提示 | 可用（部分路径尚未真机验证） |

## 清单覆盖

- I-01 Local 免登录本地模式 → `c01-welcome.md`
- I-02 界面缩放 → `c01-zoom.md`
- I-03 崩溃报告与诊断日志 → `c01-crash-reports.md`
- I-04 Office 预览与 officecli 安装 → `c01-office-preview.md`（按当前代码口径撰写，见该篇「适用版本」）
- I-05 助手头像上传 → `c01-assistant-avatar.md`
- I-06 会话永久删除 → `c01-delete-conversation.md`
- I-07 消息搜索 → `c01-message-search.md`
- I-08 长程稳定性（空闲回收/自动重建）+ I-09 渠道启动失败退避重试 / 重启自恢复 → `c01-runtime-recovery.md`
- I-76 Antigravity CLI 助手（内置 Antigravity 直连 agy）→ `c01-antigravity.md`

> 状态口径：**可用**＝有真机/实测记录；**尚未真机验证（实验性）**＝仅有单测或尚未实测；**可用（部分路径尚未真机验证）**＝一篇合并多项时按项见正文「限制与已知问题」。
