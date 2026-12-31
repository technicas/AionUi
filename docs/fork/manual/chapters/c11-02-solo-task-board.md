# solo 任务板与统一后台任务入口（TaskCreate / TaskUpdate / TaskList / TaskOutput / TaskStop）

> 适用版本：2.2.2-fork.73 起 ｜ 状态：**尚未真机验证（实验性）** ｜ 最后核对：2026-12-31（docs/代码只读）

## 这是什么

内置 Aion Agent 会话新增一套「任务板」工具，让模型把多步工作列成任务清单并跟踪进度（新建、更新状态、列出）；同时新增统一的后台任务入口：`TaskOutput` 读取/等待后台任务输出、`TaskStop` 停止后台任务——后台命令与子代理都用同一入口。原有的 `BashOutput` / `KillShell` / `ListBackgroundTasks` 仍然可用，行为不变。

## 在哪里

- 内置 Aion Agent 会话中由模型自动调用（没有界面开关；任务板仅在当前会话内有效，不跨会话共享）。
- 对话里表现为工具步骤行（`TaskCreate` / `TaskUpdate` / `TaskList` / `TaskOutput` / `TaskStop`）；后台命令与子代理的卡片沿用既有「后台任务」「子代理」卡。
- 计划模式下任务板等只读类工具仍可用，停止类工具（`TaskStop`）不可见。

## 怎么用

1. 让模型做一项多步骤工作。
   → 模型可能用 `TaskCreate` 建任务、`TaskUpdate` 改状态（`pending` / `in_progress` / `completed` / `deleted`）、`TaskList` 列出当前任务（显示状态、负责人、依赖、是否被阻塞与标题）。
2. 读取/等待后台任务输出：模型调用 `TaskOutput`（`task_id` + 可选 `wait_ms` 等待毫秒数，0–600000；后台命令可按行过滤）。
   → 返回增量输出与状态；任务到达终态时会确认该任务（避免再收到重复完成通知）。
3. 停止后台任务：模型调用 `TaskStop`（`task_id`）。
   → 后台命令被终止；子代理默认协作中断（`interrupt`），加 `permanent=true` 则彻底关闭释放（`permanent` 只对子代理有效）。
4. 用任务板 ID（`t` 开头）调 `TaskOutput` / `TaskStop` 会收到提示：任务属于任务板，请改用 `TaskList` / `TaskUpdate`。

## 默认值与开关

| 项       | 说明                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| 任务上限 | 未删除任务最多 **64** 个（超限报错「Task board is full (max 64); delete finished tasks」）                      |
| 字段上限 | 标题 ≤200 字符、描述 ≤2000、负责人（owner）≤80、附加数据（metadata）≤4096 字节                                  |
| 列表参数 | `TaskList` 的 `limit` 1–200；`status` 可单值或数组；默认隐藏已删除任务（`include_deleted` 为假）                |
| 依赖校验 | 依赖不存在/自依赖/成环都会被拒绝；被依赖任务为 `pending`/`in_progress` 时视为「被阻塞」，完成/删除/缺失视为解除 |
| 开关     | 无环境变量/设置项；随内置 Aion Agent 会话自动可用                                                               |
| 渠道会话 | 手机/IM 渠道会话禁用 `TaskOutput` / `TaskStop`（任务板三件套 `TaskCreate` / `TaskUpdate` / `TaskList` 仍可见）  |

## 限制与已知问题

- 任务板没有状态机：`TaskUpdate` 可把已完成任务直接重开或标为阻塞，靠模型遵守提示约定（如「测试失败不得标已完成」），不做强制校验。
- 已删除的任务仍保留在会话内存中（任务 ID 不复用，不计入 64 个上限）。
- `TaskList` 按状态筛选「已删除」时需同时传 `include_deleted`，否则返回空；按负责人筛选为精确匹配（不自动去空格）。
- 旧的输出提示文本仍引导使用 `BashOutput` / `KillShell`（有意保留以兼容既有卡片）。
- 未知参数会被静默忽略（不做严格校验）。
- 渠道会话只禁用了 `TaskOutput` / `TaskStop`，任务板三件套在渠道仍可见（设计边界）。
- **尚未真机验证**：模型真实调用任务板、`TaskOutput` / `TaskStop` 驱动卡片刷新与结算、渠道下新入口不可见的实际表现、完成通知去重等均待真机走查。

## 适用版本

- `2.2.2-fork.73` 起提供任务板（`TaskCreate` / `TaskUpdate` / `TaskList`）与统一入口（`TaskOutput` / `TaskStop`）。
- `2.2.2-fork.72` 及更早：无任务板工具，也没有 `TaskOutput` / `TaskStop`（查看/停止后台任务用 `BashOutput` / `KillShell` / `ListBackgroundTasks`）。

对应开发说明（内部）：`docs/fork/features/solo-task-board.md`
