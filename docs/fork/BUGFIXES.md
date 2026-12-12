# 缺陷修复档案（索引）

每个已修复 BUG 的「根因 / 修复方式 / 复发判据」索引。带详述的 BUG 链接到 [`bugs/BUG-<n>.md`](./bugs/)（统一七节：现象 / 复现条件 / 根因 / 修复方式 / 验证 / 复发判据 / 关联）；其余条目的根因摘要见对应 ISSUES 条目，不单独开文件。

维护规则见 [AGENTS.md](../../AGENTS.md) 的「Fork Maintenance」第 17 条：修 BUG 时同步补根因/修复方式/复发判据；重要缺陷另开 `bugs/BUG-<n>.md`。诊断工程师在台账任务中检查。

> 事实纪律：file:line 与根因只来自代码/台账/提交历史；读不到写「待补（未核实）」。不写「已验证」，除非 ISSUES 有真机记录。

## BUG-083（新增编号）

| BUG     | 现象                                                                        | 根因                                                                                                                                                                      | 修复层级              | 状态                        | 详述                                   |
| ------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------- | -------------------------------------- |
| BUG-083 | 团队 teammate 占用超过 60% 后从不触发压缩咨询（steer 已在本回合消费仍挡住） | `user_input_during_turn` 语义偏差；P5-240 改为 lifecycle pending 计数（AionCore `6b5260d7`）                                                                              | 后端（会话 agent）    | fixed（单测验证，真机待验） | [./bugs/BUG-083.md](./bugs/BUG-083.md) |
| BUG-084 | 聊天内点击 Markdown 相对链接弹出空白 AionUi 窗口；裸文件名不可点/不可右键   | 相对 href 未被本地分类器接受，落入 target=\_blank；无 setWindowOpenHandler，Electron 开空白 BrowserWindow（`5edbd7837`）；裸文件名新增存在性探测与右键定位（`362e663f3`） | 前端（Markdown 渲染） | fixed（单测验证，真机待验） | [./bugs/BUG-084.md](./bugs/BUG-084.md) |
| BUG-085 | 清空 teammate 上下文后 UI 仍显示旧占用                                      | clear 未清持久化 `context_usage`；P5-246 改为与 resume 锚点同一条 UPDATE 原子清删（`3e42f455`）                                                                           | 后端                  | fixed（单测验证，真机待验） | [./bugs/BUG-085.md](./bugs/BUG-085.md) |
| BUG-086 | 成员工具执行期间团队状态显示 idle（圆点灰/团队图标不转圈）                  | 团队状态只跟踪 mailbox 批次；P5-251 出口合并 ActiveTurnProbe（`47f86f97`）+ 前端自适应轮询（`3ebcfb193`）                                                                 | 后端 + 前端           | fixed（单测验证，真机待验） | [./bugs/BUG-086.md](./bugs/BUG-086.md) |

## 已修复

| BUG     | 现象                                                                       | 根因                                      | 修复层级        | 状态                                             | 详述              |
| ------- | -------------------------------------------------------------------------- | ----------------------------------------- | --------------- | ------------------------------------------------ | ----------------- |
| BUG-001 | 飞书卡片按钮提示「目标回调服务超时未响应」                                 | 见 ISSUES [#bug-001](./ISSUES.md#bug-001) | 后端            | verified                                         | —                 |
| BUG-022 | 资源管理器复用窗口后只闪任务栏，不弹到前台                                 | 见 ISSUES [#bug-022](./ISSUES.md#bug-022) | 前端            | fixed                                            | —                 |
| BUG-021 | 会话运行中斜杠命令补全延迟数十秒                                           | 见 ISSUES [#bug-021](./ISSUES.md#bug-021) | 前端            | fixed（打包态待 MT-020）                         | —                 |
| BUG-024 | 团队并行视图设成 2/3/4/5 列后，超出部分没有横向滚动条                      | 见 ISSUES [#bug-024](./ISSUES.md#bug-024) | 前端            | fixed                                            | —                 |
| BUG-025 | 并行视图左切箭头动画方向错误                                               | 见 ISSUES [#bug-025](./ISSUES.md#bug-025) | 前端            | verified                                         | —                 |
| BUG-026 | 会话菜单「永久删除」被截断，需滚动才能看到                                 | 见 ISSUES [#bug-026](./ISSUES.md#bug-026) | 前端            | fixed                                            | —                 |
| BUG-027 | 建议占位上右键无反应，菜单不出现                                           | 见 ISSUES [#bug-027](./ISSUES.md#bug-027) | 前端            | fixed（已随交互改版移除右键）                    | —                 |
| BUG-020 | cargo test -p aionui-shell 在 Windows 上必有一条失败                       | 见 ISSUES [#bug-020](./ISSUES.md#bug-020) | 测试            | fixed                                            | —                 |
| BUG-018 | 右键「在资源管理器中打开」重复触发会打开多个资源管理器窗口                 | 见 ISSUES [#bug-018](./ISSUES.md#bug-018) | 前端            | fixed                                            | —                 |
| BUG-013 | 飞书渠道重启后不自动连接                                                   | 见 ISSUES [#bug-013](./ISSUES.md#bug-013) | 后端            | fixed                                            | —                 |
| BUG-014 | AI 生成中发送「图片+文字」被拒，提示放到草稿箱                             | 见 ISSUES [#bug-014](./ISSUES.md#bug-014) | 前端            | fixed                                            | —                 |
| BUG-015 | 右键「在资源管理器中打开」只打开目录，未选中目标文件                       | 见 ISSUES [#bug-015](./ISSUES.md#bug-015) | 前端            | verified                                         | —                 |
| BUG-016 | 不支持预览的格式，右键菜单文案与其他路径不一致                             | 见 ISSUES [#bug-016](./ISSUES.md#bug-016) | 前端            | verified                                         | —                 |
| BUG-019 | 粘贴图片后不发文字就无法发送                                               | 见 ISSUES [#bug-019](./ISSUES.md#bug-019) | 前端            | verified                                         | —                 |
| BUG-028 | terminal::tests::default_cwd_applies_when_agen                             | 见 ISSUES [#bug-028](./ISSUES.md#bug-028) | 测试            | fixed                                            | —                 |
| BUG-029 | capability::cli_process 两条 cwd 用例并发运行高概率失败（tas               | 见 ISSUES [#bug-029](./ISSUES.md#bug-029) | 测试            | fixed                                            | —                 |
| BUG-030 | aionui-file 两条目录树用例在 Windows 必失败（相对路径分隔符断言）          | 见 ISSUES [#bug-030](./ISSUES.md#bug-030) | 测试            | fixed                                            | —                 |
| BUG-031 | aionui-team 集成测试 3 条在 Windows 必失败（临时工作区路径断言写死         | 见 ISSUES [#bug-031](./ISSUES.md#bug-031) | 测试            | fixed                                            | —                 |
| BUG-033 | Markdown 表格列宽不自适应，长文本列被压得过窄                              | 见 ISSUES [#bug-033](./ISSUES.md#bug-033) | 前端            | fixed（待打包实测）                              | —                 |
| BUG-034 | MCP 检测命令超时后残留子进程，测试进程无法退出（AionCore）                 | 见 ISSUES [#bug-034](./ISSUES.md#bug-034) | 后端            | fixed                                            | —                 |
| BUG-036 | 端口探测测试在 Windows 上超过 120 秒，拖慢全量测试                         | 见 ISSUES [#bug-036](./ISSUES.md#bug-036) | 测试            | fixed（待真机复测）                              | —                 |
| BUG-037 | aionrs 会话不产生 usage，REQ-023 压缩咨询对 aionrs 不可达                  | 见 ISSUES [#bug-037](./ISSUES.md#bug-037) | 后端            | partial（usage 帧已修；REQ-023 咨询仍不可达）    | —                 |
| BUG-038 | `.cmd/.bat` 扩展钩子缺 `/C`，status=0 但脚本未执行                         | 见 ISSUES [#bug-038](./ISSUES.md#bug-038) | 后端            | verified                                         | —                 |
| BUG-039 | 扩展路径含空格时 `.ps1` 钩子失败（路径被空格截断）                         | 见 ISSUES [#bug-039](./ISSUES.md#bug-039) | 后端            | verified                                         | —                 |
| BUG-040 | 汇报会话已转述消息但用户端未看到（跨会话→渠道投递丢失）                    | 见 ISSUES [#bug-040](./ISSUES.md#bug-040) | 跨层            | fixed（待复测）                                  | —                 |
| BUG-041 | 压缩咨询回合秒回 no_answer，模型实际未回答（REQ-023 无效）                 | 见详述                                    | 后端            | fixed（QA 7/7 已验证）                           | ./bugs/BUG-041.md |
| BUG-042 | 评估回合模型不产生有效回答，只能空等 60s 超时（fork.5 真机）               | 见 ISSUES [#bug-042](./ISSUES.md#bug-042) | 后端            | fixed                                            | —                 |
| BUG-043 | 咨询进行中用户插话导致 turn 卡死（fork.6 真机）                            | 见 ISSUES [#bug-043](./ISSUES.md#bug-043) | 后端            | verified                                         | —                 |
| BUG-044 | Lead 被 teammate 唤醒的 turn 误发桌面通知                                  | 见 ISSUES [#bug-044](./ISSUES.md#bug-044) | 前端            | fixed（fork.9 起进包，待复测）                   | —                 |
| BUG-045 | /compact 已执行但上下文百分比不降（压缩后 usage 快照滞后）                 | 见详述                                    | 跨层            | partial（ACP 侧已尽力；aionrs 缺口另立 BUG-052） | ./bugs/BUG-045.md |
| BUG-048 | teammate 任务通知被 ack 但未执行，slot 长时间静默（本次 69 分钟）          | 见 ISSUES [#bug-048](./ISSUES.md#bug-048) | 后端            | fixed（fork.12 待真机验证）                      | —                 |
| BUG-046 | 团队消息 steer 未在入队时机触发，忙时排队数十秒不插队                      | 见详述                                    | 后端            | fixed（fork.12 待真机验证）                      | ./bugs/BUG-046.md |
| BUG-047 | 渠道会话后续 turn 不回推（orphan turn 无 origin、relay 未挂                | 见详述                                    | 跨层            | fixed（fork.12 待真机验证）                      | ./bugs/BUG-047.md |
| BUG-035 | 点击文档内锚点链接会弹出登录窗口，应页内滚动                               | 见 ISSUES [#bug-035](./ISSUES.md#bug-035) | 前端            | fixed（待打包实测）                              | —                 |
| BUG-049 | aionrs 会话输入框不显示上下文用量，指示器只挂在 ACP 侧                     | 见 ISSUES [#bug-049](./ISSUES.md#bug-049) | 前端            | verified                                         | —                 |
| BUG-050 | 团队页成员状态圆点显示灰色，但成员实际在工作                               | 见 ISSUES [#bug-050](./ISSUES.md#bug-050) | 跨层            | verified                                         | —                 |
| BUG-051 | buildWithBuilder 单测在 EPERM 时删除真实 out/ 且不恢复备份                 | 见 ISSUES [#bug-051](./ISSUES.md#bug-051) | 测试            | fixed                                            | —                 |
| BUG-052 | aionrs 压缩后用量指示器不下降（协议 Usage 只含 input/output/ca             | 见详述                                    | 后端            | fixed（待真机验证）                              | ./bugs/BUG-052.md |
| BUG-061 | 团队 agent 30 分钟后僵尸：进程活、注册表空、Stop 无效（上游 #4374）        | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-061.md |
| BUG-065 | 会话内终端不含 AIONUI\_\*，$AIONUI_HELPER_BIN 为空（上游 #4267）           | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-065.md |
| BUG-076 | ACP turn 提前释放致 empty_response（direct-Session 已修；上游 #4399）      | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-076.md |
| BUG-082 | 团队内切模型后下一轮仍用旧模型（agy SetModel 空操作；上游 #4392）          | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-082.md |
| BUG-062 | 高频 ensure 期间 TeamMcpRebuild 杀掉运行中回合（上游 #4352）               | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-062.md |
| BUG-059 | 删团队后成员进程成孤儿（上游 #4250）                                       | 见详述                                    | 后端            | fixed（单测验证，真机待验）                      | ./bugs/BUG-059.md |
| BUG-002 | 渠道重启后不自恢复（AionPro）                                              | 见 ISSUES [#bug-002](./ISSUES.md#bug-002) | 后端（wontfix） | wontfix                                          | —                 |
| BUG-003 | Markdown `picture/source` srcSet 可加载本地文件                            | 见 ISSUES [#bug-003](./ISSUES.md#bug-003) | 前端            | fixed                                            | —                 |
| BUG-004 | integration 用例写死 macOS 路径导致 skip                                   | 见 ISSUES [#bug-004](./ISSUES.md#bug-004) | 测试            | fixed                                            | —                 |
| BUG-005 | `test:contract` 空转假绿                                                   | 见 ISSUES [#bug-005](./ISSUES.md#bug-005) | 测试            | fixed                                            | —                 |
| BUG-006 | 更新检查指向上游仓库                                                       | 见 ISSUES [#bug-006](./ISSUES.md#bug-006) | 前端            | fixed                                            | —                 |
| BUG-007 | 自动更新会下载官方版覆盖 fork                                              | 见 ISSUES [#bug-007](./ISSUES.md#bug-007) | 前端            | fixed                                            | —                 |
| BUG-008 | 打包脚本会 taskkill 运行中的 AionUi                                        | 见 ISSUES [#bug-008](./ISSUES.md#bug-008) | 工具链          | fixed                                            | —                 |
| BUG-009 | 本机无 `bunx` 导致打包失败                                                 | 见 ISSUES [#bug-009](./ISSUES.md#bug-009) | 工具链          | fixed                                            | —                 |
| BUG-010 | 替换 v0.2.2+604 后提示「需要更新 AionUi」                                  | 见 ISSUES [#bug-010](./ISSUES.md#bug-010) | 构建            | fixed                                            | —                 |
| BUG-011 | 队友回合被截断，长任务失败                                                 | 见 ISSUES [#bug-011](./ISSUES.md#bug-011) | 后端            | fixed                                            | —                 |
| BUG-012 | CLI 报 `unrecognized_model: deepseek-flash[1m]`                            | 见 ISSUES [#bug-012](./ISSUES.md#bug-012) | 引擎（wontfix） | wontfix                                          | —                 |
| BUG-032 | aionrs 安全核查：项目级 hooks 可致任意命令执行、项目配置可关闭审批、CLI 凭 | 见 ISSUES [#bug-032](./ISSUES.md#bug-032) | 引擎            | verified                                         | —                 |
| BUG-088 | agent 已 idle 但 UI 仍显示处理中（计时增长）                               | 待查（记录时未诊断）                      | —               | open                                             | 见 #bug-088       |

## 说明

- 状态列沿用 ISSUES.md（含 `fixed（待真机验证）` 等限定词）。
- 无详述条目的「根因」列指向 ISSUES 对应锚点；如需展开，按维护规则补 `bugs/BUG-<n>.md`。
- 上游新增、尚未修复的 BUG-054–BUG-082 不在本档案（见 ISSUES 的上游对照 G 节）。
- 未修复但已评估：BUG-087（微信文件发送仅文本出站、入站媒体丢弃，上游 #4331，已评估待排期，见 ISSUES `#bug-087`）。
