# 内置 UI/UX 专业设计师（ui-ux-pro-max）升级到上游 b8120d26

关联：REQ-038（见 [ISSUES.md](../ISSUES.md#req-038)）；调研报告 `D:\doc-center\01-oa-dev\reports\2026-12-17-p5-857-ui-ux-pro-max-upstream-survey.md`（P5-857，doc-center `3a2bf55`）；后端实施 P5-860（AionCore，待派）；状态：**方案 A 已批准、台账先行（未实施；`2.2.2-fork.49` 待发，fork.48 及更早为旧版三语规则）**。

> 事实口径：本文的现状与上游差异均来自 P5-857 只读调研（AionCore HEAD `106ff935`、AionUi HEAD `6100baa98`）；方案 A 的路径/机制为计划落点，实施后由 P5-860 回填实际提交 hash、行号与测试结果。

## 1. 触发与入口

- 用户入口：AionUi 新建/添加团队或助手成员时选择内置助手「UI/UX 专业设计师」（`assistant_id: ui-ux-pro-max`，清单 `name: UI/UX Pro Max`，zh-CN 名「UI/UX 专业设计师」），`agent_ref: aionrs`，`default_enabled: false`，`sort_order: 120`。
- 技能注入触发：成员会话启动时由既有内置技能机制（`skill_manager`）按助手 `enabled_skills` 加载；方案 A 将其设为 `["ui-ux-pro-max"]`。
- 运行期脚本触发：agent 按技能 `SKILL.md`/规则入口调用 `python3 scripts/search.py ...`（`--design-system`、`--domain`、`--persist`、`--preview`、`--tokens` 等）；Windows 上 `python3` 不可用可回退 `python`（规则中写明）。

## 2. 现状（升级前，fork.48 及更早）

- AionCore `crates/aionui-app/assets/builtin-assistants/assistants.json:655` 的 `ui-ux-pro-max` 条目 `enabled_skills: []`、`disabled_builtin_skills: []`，无独立技能/数据/脚本目录；`description` 仍写旧能力（57 styles / 95 color palettes / 56 font pairings）。
- 三份规则 md：`rules/ui-ux-pro-max.{en-US,zh-CN,ru-RU}.md`（各 244 行纯 Markdown prompt，约 9.3–15.9 KB），仍指导模型执行 `assistant/ui-ux-pro-max/scripts/search.py` 并读取 `assistant/ui-ux-pro-max/data/`——该路径在 AionUi `e409eb6a7`（2026-04-24）删除遗留前端资源后已不存在，AionCore 也没有迁移 data/scripts（上游 AionCore 同样未更新）。
- 用户 DB `assistant_definitions` 中 `ui-ux-pro-max` 行当前生效的就是该 244 行规则（只读核实）；`assistant-rules/users/...` 无自定义覆盖。

## 3. 方案 A 落点（待 P5-860 实施）

### 3.1 内置资产路径

- AionCore 新增 `crates/aionui-app/assets/builtin-skills/ui-ux-pro-max/`：
  - `SKILL.md`（上游原文，245 行、18.6 KB）；
  - `data/`（40 文件，含 89 风格/80 可搜索、194 配色+产品画像、74 字体配对、141 UX 指南、25 图表、23 技术栈 CSV、`google-fonts`/`phosphor` 元数据等）；
  - `scripts/`（6 个生产脚本：`search.py`、`core.py`、`design_system.py`、`preview.py`、`reasoning_contract.py`、`validate_data.py`；**排除 `tests/` 与 fixtures**）；
  - `references/`（`pro-rules.md`、`quick-reference.md`）；
  - 上游 `LICENSE`（MIT，Copyright 2024 Next Level Builder）与数据许可/来源文件（如 `google-font-licenses.json` 保留则原样保留）。
- 体积：上游单个技能目录 90 文件 3,862,135 B；剔除 `tests`/fixtures 后约 49 文件 3.4 MB。AionCore 二进制经 `include_dir!` 嵌入，启动 materialize 后 `{data_dir}/builtin-skills/` 也增加同量级体积。
- 上游来源固定 `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` @ `b8120d26abb98dd435d8fdc47f780e44475b357b`（main，2026-12-17；最新 tag `v2.15.0` 为 2026-08-13，main 领先 163 commits/300 files）。

### 3.2 `assistants.json` 字段

- `crates/aionui-app/assets/builtin-assistants/assistants.json`（当前 `:655`）`ui-ux-pro-max` 条目：
  - `enabled_skills`: `["ui-ux-pro-max"]`；
  - `description` / `description_i18n`（en-US/zh-CN/ru-RU/uk-UA）同步为新能力口径（89 风格/80 可搜索、194 配色、74 字体、141 UX 指南、23 技术栈、design-system 等，避免继续写旧 57/95/56）；
  - 保留 `rule_file: rules/ui-ux-pro-max.{locale}.md`、头像、`models: []`、推荐提示词等既有字段。
- 三份 `rules/ui-ux-pro-max.{en-US,zh-CN,ru-RU}.md` 改为本地化精简入口：说明本助手已启用内置技能 `ui-ux-pro-max`、按运行环境/技能相对路径执行脚本（`python3`/Windows `python` 回退）、优先中文/俄文回答、先按技能 Query Contract 检索再实现；删除失效 `assistant/ui-ux-pro-max/...` 路径，不重复注入整份 `SKILL.md`。

### 3.3 技能 materialize / upsert 行为（复用现有机制）

- 内置技能：`crates/aionui-extension/src/skill_service.rs:23` 用 `include_dir!` 嵌入 `assets/builtin-skills`；`crates/aionui-app/src/bootstrap/builtin_skills.rs` 启动时按 corpus 指纹 + crate 版本 marker materialize 到 `{data_dir}/builtin-skills/`。
- 启用规则：`crates/aionui-ai-agent/src/capability/skill_manager/mod.rs:80-130`：`auto-inject/` 默认启用，**其余顶层内置技能仅当 `enabled_skills` 包含名称时启用**；故 `ui-ux-pro-max` 必须写入清单 `enabled_skills` 才会注入。
- 助手清单同步：`crates/aionui-assistant/src/service.rs:269,293-351` 将 `builtin.enabled_skills` 编码为 `default_skill_ids`，启动同步时 `upsert_global` 写入内置定义（保留用户已有 model/permission/thought 模式，其余 name/description/rule_resource_ref/default_skill_ids 由清单刷新）；`:354` 起软删移除项。故已有用户 DB 行自动跟随清单变化，无需迁移脚本（代码已核实，运行期待 MT-139）。

## 4. Python 3 依赖

- 上游脚本仅使用 Python 标准库（`csv`/`difflib`/`re`/`json`/`os`/`sys`/`io`/`tempfile`/`unicodedata`/`datetime`/`pathlib`/`typing`/`html`/`math`/`argparse`/`urllib.parse`），源码扫描**无 `subprocess`/`os.system`/`socket`/网络请求/安装调用**；上游 README 明示「standard library only — scripts install nothing and make no network calls」。
- AionCore 不内置 Python，依赖本机 Python 3；Windows 常见 `python` 而非 `python3`，规则入口需写明顺序/回退；缺少 Python 时应明确提示用户安装，agent 不得自行安装（上游约定）。
- `preview.py` 生成的 HTML 引用 Google Fonts CDN 链接，仅用户打开预览时产生外部资源请求，不涉及本机执行。

## 5. 上游版本与更新方式

- 当前 pin：`b8120d26abb98dd435d8fdc47f780e44475b357b`（`docs(swiftui): update two dead Apple documentation links (#671)`，2026-12-17）；`skill.json` 标 `"version": "2.15.0"`、`"license": "MIT"`。
- 升级方式：拉取上游指定 commit 的 `.claude/skills/ui-ux-pro-max/`（排除 `scripts/tests` 与 fixtures）+ `LICENSE`，整体替换 `assets/builtin-skills/ui-ux-pro-max/`，同步更新本台账/版本 pin；重编 AionCore 并出包（内置资产经 `include_dir!` 编入二进制，AionUi 前端无需改）。
- 回退：保留旧提交/旧资产包，出包回退上一版 fork 包；若仅技能加载异常可临时把 `enabled_skills` 置空（退回纯规则，规则入口需保证无失效路径）。

## 6. 限制与风险

1. **上游 main 未发 tag**：采用开发态 main 必须 pin commit 并记录；升级需复核上游变更与 `validate_data.py`。
2. **Python 3 运行时依赖**：无 Python 环境无法使用搜索/生成脚本；仅提示并保留规则入口的降级能力。
3. **体积**：约 3.4 MB 资产使 AionCore 二进制与落盘数据目录各增同量级；暂不剔除 `google-fonts`/`phosphor` 大文件（去掉可能影响 `--domain google-fonts`/`icons` 与 `catalog-summary` 校验，未核实）。
4. **仅英文 SKILL.md**：中文/俄文体验依赖三语规则入口与响应语言约束；是否翻译 SKILL.md 由后续决定。
5. **BUG-164 上下文风险**：频繁压缩来自整读 mockup/design.md 等大文件，非本规则；但新规则需按需加载参考文件、检索输出紧凑，避免把 3.4 MB 数据整读入上下文。
6. **许可**：MIT 与第三方数据来源/许可文件须原样保留。
7. **运行期未验证**：`enabled_skills` 注入与绝对路径执行、用户 DB 启动 upsert 刷新、其他内置助手回归均需 MT-139 验证。

## 7. 验证点

- AionCore：`cargo test -p aionui-assistant -p aionui-extension`（及必要 `aionui-app` 定向）；资产落盘后 `validate_data.py`/`search.py` 可运行。
- 真机 MT-139（`2.2.2-fork.49` 待发；fork.48 及更早不含）：添加/选中 `ui-ux-pro-max` 成员；技能注入可见；Python 3 下执行 `--design-system`/`--domain` 返回紧凑结果；无 Python 提示不自行安装；旧失效路径消失；能力口径与描述一致；不整读数据；其他助手/已有用户行/旧包回退回归。
- 关联：REQ-038；P5-857 报告；P5-860（AionCore 实施待派）；BUG-164（上下文）；与 REQ-037 无关；BUG-162 折叠主条目与 AI 对话折叠设计等设计师升级后再继续（不在本需求范围）。
