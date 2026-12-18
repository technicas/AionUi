# 内置开源设计助手对比组（frontend-design / hallmark / ux-ui-agent-skills）

关联：REQ-040（见 [ISSUES.md](../ISSUES.md#req-040)）；选型调研 `D:\doc-center\01-oa-dev\notes\2026-12-18-p5-876-designer-assistant-research.md`（P5-876）；状态：**open（P5-877 已实施 AionCore `4423fc1c7e3624099fb7742001c5934dbd4b7d28`，本地提交未 push；待真机 MT-142~144 与摘要模式同题对比）**。

> 事实口径：本文的来源 commit、资产裁剪范围与字节数基于 2026-12-18 从 GitHub（经 Clash 代理 `127.0.0.1:17895`）下载的 pinned tarball 与 `AionCore` 实际落库目录统计；测试结果见 P5-877 报告（doc-center）。未实机验证三助手运行期表现。

## 1. 触发与入口

用户入口：AionUi 新建/添加团队或助手成员时选择以下 3 个内置助手之一（`agent_ref: aionrs`，`default_enabled: false`，`models: []`，四语 `name/description`，三语规则入口）：

| id                   | 名称（en / zh-CN）                          | `sort_order` | 内置技能（`enabled_skills`） | 规则文件                                          | 头像                             |
| -------------------- | ------------------------------------------- | ------------ | ---------------------------- | ------------------------------------------------- | -------------------------------- |
| `frontend-design`    | Frontend Design / 前端视觉设计师            | 125          | `frontend-design`            | `rules/frontend-design.{en-US,zh-CN,ru-RU}.md`    | `avatars/frontend-design.jpg`    |
| `hallmark`           | Hallmark / Hallmark 设计师                  | 126          | `hallmark`                   | `rules/hallmark.{en-US,zh-CN,ru-RU}.md`           | `avatars/hallmark.jpg`           |
| `ux-ui-agent-skills` | UX/UI Agent Skills / 设计系统工程师（XIAS） | 127          | `ux-ui-agent-skills`         | `rules/ux-ui-agent-skills.{en-US,zh-CN,ru-RU}.md` | `avatars/ux-ui-agent-skills.jpg` |

- 技能注入：会话启动时由既有内置技能机制按助手 `enabled_skills` 注入；内置技能经 `include_dir!` 编入 AionCore 二进制，启动时 `materialize_if_needed` 落盘到 `{data_dir}/builtin-skills/`。顶层目录且根级有 `SKILL.md` 才被识别为一个内置技能。
- 已有用户 DB 行由启动 `upsert_global` 刷新（沿用 REQ-038 机制，保留用户 model/permission/thought 覆盖）；**AionUi 前端无需改代码**。
- 用途：三个助手将用于「摘要模式（活动摘要 / Turn Ledger v2）」同题设计对比；对比题面与验收口径见上述 P5-876 报告 §2.7。

## 2. 来源、许可与内置资产

| 助手                 | 上游仓库 / pin commit                                                                                | 许可                                                                     | 上游路径                                 | 内置目录与裁剪                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 落库体量                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `frontend-design`    | `anthropics/skills` @ `c82f95bc9d46711013adb11f692bcd915f559ce0`（2026-12-04）                       | Apache-2.0（`skills/frontend-design/LICENSE.txt`；仓库级许可因技能而异） | `skills/frontend-design/`                | 原样 2 文件 + 本地 `PROVENANCE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 3 文件 / 20,382 B（上游 2 文件 19,564 B） |
| `hallmark`           | `Nutlope/hallmark` @ `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`（2026-11-11，main HEAD，无 Release） | MIT（`skills/hallmark/LICENSE`）                                         | `skills/hallmark/`                       | 187 文件 7,079,805 B；排除 `scripts/fixtures/` 18 文件与 `*.test.mjs` 4 文件（共 22）→ 165 文件 6,907,657 B；保留 `SKILL.md`、`references/`（50 主题 md+jpg）、`scripts/` 生产脚本与 `photos.json`；+ 本地 `PROVENANCE.md`                                                                                                                                                                                                                                                                                                                                                                                            | 166 文件 / 6,908,827 B                    |
| `ux-ui-agent-skills` | `plugin87/ux-ui-agent-skills` @ `d0ee2fa38edea5eba0b3d3a4a43f6b7e9ab923a6`（v3.1.1，2026-11-18）     | MIT（`LICENSE`，Copyright (c) 2026 Thientan Soparat）                    | 仓库多处（`.claude/`、`components/` 等） | 核心 195 文件 1,321,067 B：`.claude/{skills,rules,agents}`、`accessibility/`、`bin/`、`components/`、`content/`、`docs/`、`frameworks/`、`hooks/`、`mcp/`、`reference/`、`scripts/`、`taste/`、`templates/`、`tokens/`、`workflows/` 及根 `CLAUDE.md`/`AGENTS.md`/`README.md`/`CHANGELOG.md`/`LICENSE`/`SECURITY.md`/`CONTEXT.md`/`package.json`/`stats.json`；**排除 `design-systems/`（约 28MB，2,144 个命名设计系统）、`examples/`（5.1MB）、`tests/`、`evals/`、`plugin-evals/`、`.github/`、`.claude-plugin/`、`.claude/settings.json`、`package-lock.json` 等**；+ 本地 `SKILL.md`（6,767 B）与 `PROVENANCE.md` | 197 文件 / 1,329,595 B                    |

- 资产路径：`crates/aionui-app/assets/builtin-skills/{frontend-design,hallmark,ux-ui-agent-skills}/`；各目录均含上游 `SKILL.md` 与许可文件（`LICENSE.txt`/`LICENSE`）及 `PROVENANCE.md`。
- 仓库规则：`.gitignore` 增加 `!crates/aionui-app/assets/builtin-skills/ux-ui-agent-skills/.claude/`（含 `**`）与 `templates/**/.claude/`（含 `**`）例外——全局 `.claude/` 规则会忽略上游 26 子技能/7 规则/模板；无 `data/` 目录因此无需 data 白名单。
- XIAS 的 26 个子技能位于 `.claude/skills/<name>/SKILL.md`；上游 WIP 路径依赖 `${CLAUDE_SKILL_DIR}/../../..` 指向套件根，AionUi 内置技能加载器只识别顶层目录的根 `SKILL.md`，因此由本地根 `SKILL.md` 提供总入口、子技能索引与路径映射：`CLAUDE_SKILL_DIR = <KIT_ROOT>/.claude/skills/<name>`（`../../..` 即 `<KIT_ROOT>`）；上游文件字节未改。
- 省略目录的降级：`apply-aesthetic` 不再使用命名 library system（改用 archetype/项目自身设计系统）；`migrate-design-system` 的 crosswalk 表缺失时按角色/意图推导并标注；子技能引用的 `examples/*` 不存在时自行构建 harness 并说明；不运行缺失的 `tests/`/`evals/`。

## 3. 规则入口（三语）

`crates/aionui-app/assets/builtin-assistants/rules/<id>.{en-US,zh-CN,ru-RU}.md` 均为精简入口（<8KB），约定：

- 指向已启用技能与技能目录；先读技能 `SKILL.md`/`CLAUDE.md`，按需求读子技能与参考文件，不整读大目录。
- 运行期依赖缺失时进入 **guidance-only 降级**：明确说明哪些脚本/门禁未运行、不编造测量值与检查通过结论；不联网、不自动安装软件或下载浏览器。
- 不覆盖项目既有设计系统/token/组件；使用用户语言回答（默认中文）。

各助手差异：

| 助手                 | 技能能力概要                                                                                                                                     | 脚本/运行时                                                                                                                                                                                  | 规则入口重点                                                                                                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-design`    | 官方 `frontend-design` 纯提示：设计总监视角、主题扎根、字体/配色/版式/避免模板感                                                                 | 无脚本、无依赖                                                                                                                                                                               | 以技能为审美与版式指导；结合项目现有组件/token 落地；无门禁可跑，回复需说明未做自动校验                                                                                                                                                                                      |
| `hallmark`           | 反 AI 味完整设计技能：Floor 16 条 + Reflex/Finish 门禁 + craft/layout/patterns/redesign/audit + 50 主题 + sloplint                               | Node 18+ 可选（`scripts/sloplint.mjs`、`theme.mjs`、`capture.mjs`）；`--render`/截图另需 `puppeteer-core` + Chrome；`photos.json` 为 Wikimedia 在线 URL；`TOGETHER_API_KEY` 仅可选 comp 步骤 | 识别 component / app screen / 页面 scope；优先读项目 `design.md`/`DESIGN.md` 与既有 token；有 Node 时跑 `sloplint`（app 屏 `--scope app`，组件 `--scope component`），无 Node 时按 `gates.md`/`references/themes/index.json` 手动执行并标注；新页面 8 态与组件规范按技能要求 |
| `ux-ui-agent-skills` | XIAS：26 子技能（设计系统/组件八态/token/框架适配/评审/QA/a11y）、7 条规则、52 组件规范、14 份 DTCG token、16 框架适配、52 门禁（34 真实浏览器） | 门禁需 Node 20+、Python 3、Chrome（Playwright/axe-core 为 devDependencies，不自动装）；缺少时 guidance-only                                                                                  | 先读 `CLAUDE.md` 选子技能；路径映射 `${CLAUDE_SKILL_DIR}`→`<KIT_ROOT>/.claude/skills/<name>`；不引用缺失的 `design-systems/`/`examples/`；无门禁结果不得声称通过                                                                                                             |

## 4. 常见使用方式（给对比测试用）

- 在团队/会话中添加任一助手，输入同一份摘要模式设计题面（背景、只读输入、交付物、约束、验收清单），比较规范文档、mockup 与细节项（对齐/列轨/行高/八态/token/浅深色/RTL/键盘）。
- 三助手只在被选中成员的会话里加载各自 `enabled_skills`，互不干扰；`ui-ux-pro-max` 等其他内置助手行为不变。

## 5. 已知限制与风险

1. **运行时依赖（未实测）**：`frontend-design` 无依赖；`hallmark` 的 sloplint 需要 Node 18+，渲染检查另需 `puppeteer-core` + Chrome；`ux-ui-agent-skills` 门禁需要 Node 20+、Python 3、Chrome/Playwright。AionCore 不内置任何运行时，不自动安装；缺失时只能 guidance-only。三助手在本机/打包态 aionrs 下脚本执行与 `${CLAUDE_SKILL_DIR}` 路径处理**未实机验证**。
2. **hallmark 联网/外部资源**：`scripts/photos.json` 指向 Wikimedia Commons 公开许可图片 URL，按技能取图需联网并逐张署名；不联网时应跳过照片库并使用用户素材；`TOGETHER_API_KEY` 仅可选 comp 步，不设置不影响使用。
3. **XIAS 精简范围**：未带 `design-systems/`（约 28MB）与 `examples/`、`tests/`、`evals/`；`apply-aesthetic`/`migrate-design-system`/`design-screen` 等引用该库或示例时按 §2 降级。上游 `CLAUDE.md` 含大量规则且引用部分缺失路径，需靠根 `SKILL.md` 与规则入口提醒。
4. **XIAS 路径与子技能**：AionUi 不提供 26 个独立内置技能，只提供根 `ux-ui-agent-skills` 一个；子技能需由助手按根 `SKILL.md` 索引读取；上游路径变量 `${CLAUDE_SKILL_DIR}` 不保证由 aionrs 自动注入，规则要求执行前显式替换。
5. **英文为主**：三者技能正文/参考均为英文（`frontend-design`/`hallmark`/XIAS），中文/俄文体验依赖三语规则入口与模型响应语言；未翻译技能正文。
6. **体积**：三技能合计 366 文件 8,258,804 B（约 8.26 MB；内置二进制与 `{data_dir}/builtin-skills/` 各增同量级；安装包/二进制增量未测），不包含上游 `design-systems/` 的 28MB。
7. **许可与再分发**：`frontend-design` 为 Apache-2.0（随包保留 `LICENSE.txt`）；`hallmark`、`ux-ui-agent-skills` 为 MIT（保留 `LICENSE`）；三者 `PROVENANCE.md` 记录来源 commit 与裁剪项。`anthropics/skills` 整仓含多种许可，本仓库仅随包 `frontend-design` 单个技能。
8. **输出质量未评估**：本轮只做集成交付，未在真机跑摘要模式同题对比；谁更符合用户要求由后续对比测试决定。

## 6. 验证与 MT 建议

- 自动验证（P5-877，AionCore `4423fc1c`）：`cargo test -p aionui-assistant --offline` → 121 passed（含新嵌入清单/规则/头像断言）；`cargo test -p aionui-extension --offline` → lib 414 passed + 全部集成测试通过（含新 `builtin_design_assistants` 2：3/166/197 文件、无 fixtures/tests、materialize、`list_available_skills`）；`cargo clippy -p aionui-assistant -p aionui-extension --all-targets --offline -- -D warnings` 通过；`cargo fmt --all -- --check` 与 `git diff --cached --check` 通过。详见 P5-877 报告。
- 手动验收建议（真机，需含 P5-877 AionCore 提交的新包）：
  - **MT-142**（`frontend-design`）：添加/选中「前端视觉设计师」→ 发送设计类问题 → 确认技能 `frontend-design` 已物化/注入、回复体现技能审美准则、无脚本报错；确认其他助手不受影响。
  - **MT-143**（`hallmark`）：添加/选中「Hallmark 设计师」→ 做一次组件/应用屏设计请求 → 确认 `hallmark` 技能物化；若有 Node 确认能执行 `sloplint.mjs`（无 Node/Chrome 时按规则降级并明示未跑渲染检查）；确认不自动联网/安装、`TOGETHER_API_KEY` 未设置时不报错。
  - **MT-144**（`ux-ui-agent-skills`）：添加/选中「设计系统工程师（XIAS）」→ 请求组件规范或评审 → 确认根 `SKILL.md` 与子技能可读、路径变量替换说明生效；有 Node 20+/Python 3/Chrome 时跑一条门禁并报告真实结果，缺失时进入 guidance-only 且不编造数值；确认不引用缺失的 `design-systems/`/`examples/`。
  - **后续同题对比**：三位助手各自做摘要模式（Turn Ledger v2）设计题，按 P5-876 报告 §2.7 的验收清单横向对比（不在本轮范围）。
- 回退：保留旧提交/旧资产包；出包回退上一版 fork 包即可；若仅某技能加载异常可临时把对应助手 `enabled_skills` 置空（退回规则入口纯提示）。
