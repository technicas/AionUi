# 内置 UI/UX 专业设计师（ui-ux-pro-max）升级到上游 b8120d26

关联：REQ-038（见 [ISSUES.md](../ISSUES.md#req-038)）；调研报告 `D:\doc-center\01-oa-dev\reports\2026-12-17-p5-857-ui-ux-pro-max-upstream-survey.md`（P5-857，doc-center `3a2bf55`）；后端实施报告 `D:\doc-center\01-oa-dev\reports\2026-12-17-p5-860-req038-ui-ux-pro-max-upgrade.md`（P5-860，doc-center `38f78b4`）；状态：**已实施（AionCore `8d5256b8`，P5-860，2026-12-17；fixed，待验证 MT-139；需含该提交的新包 `2.2.2-fork.49` 起包含，fork.48 及更早为旧版三语规则/失效脚本路径）**。

> 事实口径：实施前现状来自 P5-857 只读调研；实施结果来自 AionCore 提交 `8d5256b89d8308efe943d515f2f07ede9996128b` 与 P5-860 报告（本文数字已用 `git show --stat`、`find`/`wc` 复核：60 文件 +65731/−728；内置技能 51 文件 3,481,823 B；规则 md 12 行 2122/1959/3741 B）。

## 1. 触发与入口

- 用户入口：AionUi 新建/添加团队或助手成员时选择内置助手「UI/UX 专业设计师」（`assistant_id: ui-ux-pro-max`，清单 `name: UI/UX Pro Max`，zh-CN 名「UI/UX 专业设计师」），`agent_ref: aionrs`，`default_enabled: false`，`sort_order: 120`。
- 技能注入触发：成员会话启动时由既有内置技能机制（`skill_manager`）按助手 `enabled_skills` 加载；`assistants.json` 已设 `enabled_skills: ["ui-ux-pro-max"]`。
- 运行期脚本触发：agent 按技能 `SKILL.md`/规则入口调用 `python3 scripts/search.py ...`（`--design-system`、`--domain`、`--persist`、`--preview`、`--tokens` 等）；Windows 上按 `python3` → `python` → `py -3` 顺序回退（规则中写明）。

## 2. 实施前现状（fork.48 及更早）

- AionCore `crates/aionui-app/assets/builtin-assistants/assistants.json:655` 的 `ui-ux-pro-max` 条目 `enabled_skills: []`、`disabled_builtin_skills: []`，无独立技能/数据/脚本目录；`description` 仍写旧能力（57 styles / 95 color palettes / 56 font pairings）。
- 三份规则 md：`rules/ui-ux-pro-max.{en-US,zh-CN,ru-RU}.md`（各 244 行纯 Markdown prompt，约 9.3–15.9 KB），仍指导模型执行 `assistant/ui-ux-pro-max/scripts/search.py` 并读取 `assistant/ui-ux-pro-max/data/`——该路径在 AionUi `e409eb6a7`（2026-04-24）删除遗留前端资源后已不存在，AionCore 也没有迁移 data/scripts（上游 AionCore 同样未更新）。
- 用户 DB `assistant_definitions` 中 `ui-ux-pro-max` 行当时生效的就是该 244 行规则（只读核实）；`assistant-rules/users/...` 无自定义覆盖。

## 3. 已实施改动（P5-860，AionCore `8d5256b8`）

### 3.1 内置资产路径（已落库）

- 新增 `crates/aionui-app/assets/builtin-skills/ui-ux-pro-max/`，共 **51 文件 / 3,481,823 B**：
  - `SKILL.md`（上游原文，245 行、18,653 B）；
  - `data/`（40 文件，含 89 风格/80 可搜索、194 配色+产品画像、74 字体配对、141 UX 指南、25 图表、23 技术栈 CSV、`google-fonts`/`phosphor` 元数据等）；
  - `scripts/`（6 个生产脚本：`search.py`、`core.py`、`design_system.py`、`preview.py`、`reasoning_contract.py`、`validate_data.py`；**已排除 `scripts/tests/` 与 fixtures**）；
  - `references/`（2 文件：`pro-rules.md`、`quick-reference.md`）；
  - 根 `LICENSE`（MIT，Copyright 2024 Next Level Builder）与本地 `PROVENANCE.md`（记录来源/commit/许可/排除项）。
- 上游来源：`https://github.com/nextlevelbuilder/ui-ux-pro-max-skill` @ `b8120d26abb98dd435d8fdc47f780e44475b357b`（main，2026-12-17，tree `15209a58`；最新 tag `v2.15.0` 为 2026-08-13，main 领先 163 commits/300 files）。
- 与调研预估值差异：调研写「约 49 文件、3.4 MB」，实际内置为 **51 文件 / 3.48 MB**——上游单技能目录全量 90 文件 3,862,135 B，剔除 `scripts/tests/` 41 文件后为 49 文件，再加根 `LICENSE` 与本地 `PROVENANCE.md` 共 51 文件；未剔除 `google-fonts`/`phosphor` 大文件。资产与上游 49 文件逐字节一致（仅多 `LICENSE`、`PROVENANCE.md`），无 `.git`、无 `scripts/tests`、无密钥。
- 仓库规则：`.gitignore` 增加 `!crates/aionui-app/assets/builtin-skills/*/data/`（原全局 `data/` 忽略规则会漏掉数据集）；`.gitattributes` 增加 `crates/aionui-app/assets/builtin-skills/ui-ux-pro-max/** -whitespace`（保持上游字节一致，`git diff --check` 通过）。

### 3.2 `assistants.json` 字段（已更新）

- `crates/aionui-app/assets/builtin-assistants/assistants.json` 的 `ui-ux-pro-max` 条目：
  - `enabled_skills`: `["ui-ux-pro-max"]`（已核实）；
  - `description` / `description_i18n`（en-US、zh-CN、ru-RU、uk-UA 四语）更新为新能力口径：80 styles / 194 palettes / 74 font pairings / 141 UX guidelines / 25 chart types / 23 stacks + design-system；
  - `name`/`name_i18n`/`agent_ref: aionrs`/`rule_file`/`avatar`/`models: []`/`prompts`/`sort_order`/`default_enabled` 均不变（不破坏 BUG-158 默认模型解析）。
- 三份 `rules/ui-ux-pro-max.{en-US,zh-CN,ru-RU}.md` 精简为本地化入口（各 12 行：en-US 9604→2122 B、zh-CN 9525→1959 B、ru-RU 15990→3741 B）：说明已启用内置技能 `ui-ux-pro-max`，要求按技能目录执行脚本（`python3` → `python` → `py -3` 回退，缺失时明确提示安装、不自动安装/不循环重试/不编造输出），按需读取 reference、不把 `data/` 整读入上下文，删除失效 `assistant/ui-ux-pro-max/...` 路径，不重复注入整份 `SKILL.md`。

### 3.3 技能 materialize / upsert 行为（复用既有机制，已有测试）

- 内置技能：`crates/aionui-extension/src/skill_service.rs:23` 用 `include_dir!` 嵌入 `assets/builtin-skills`；`crates/aionui-app/src/bootstrap/builtin_skills.rs` 启动时按 corpus 指纹 + crate 版本 marker 调用 `materialize_if_needed` 落盘到 `{data_dir}/builtin-skills/`。
- 启用规则：`crates/aionui-ai-agent/src/capability/skill_manager/mod.rs:80-130`：`auto-inject/` 默认启用，**其余顶层内置技能仅当 `enabled_skills` 包含名称时启用**；`ui-ux-pro-max` 已写入清单 `enabled_skills`。
- 助手清单同步：`crates/aionui-assistant/src/service.rs:259-355` 将 `builtin.enabled_skills` 编码为 `default_skill_ids`，启动 `materialize_builtin_definitions` 以 `upsert_global` 刷新内置定义（保留用户已有 model/permission/thought 覆盖，其余 name/description/rule_resource_ref/default_skill_ids 由清单刷新）；故已有用户 DB 行随启动 bootstrap 刷新，无需迁移脚本（单测 `bootstrap_refreshes_builtin_skill_and_description_for_new_and_existing_rows` 覆盖「旧行 `default_skill_ids=[]` + 旧描述 + 用户 fixed model 覆盖」场景；真机待 MT-139）。

## 4. Python 3 依赖

- 上游脚本仅使用 Python 标准库（`csv`/`difflib`/`re`/`json`/`os`/`sys`/`io`/`tempfile`/`unicodedata`/`datetime`/`pathlib`/`typing`/`html`/`math`/`argparse`/`urllib.parse`），源码扫描**无 `subprocess`/`os.system`/`socket`/网络请求/安装调用**；上游 README 明示「standard library only — scripts install nothing and make no network calls」。
- AionCore 不内置 Python，依赖本机 Python 3；三语规则入口写明回退顺序 `python3` → `python` → `py -3`，缺失时明确提示用户安装、不自动安装。本机实测 `python3` 命令不存在，`python`/`py` 为 3.13.15。
- `preview.py` 生成的 HTML 引用 Google Fonts CDN 链接，仅用户打开预览时产生外部资源请求，不涉及本机执行。

## 5. 上游版本与更新方式

- 当前 pin：`b8120d26abb98dd435d8fdc47f780e44475b357b`（`docs(swiftui): update two dead Apple documentation links (#671)`，2026-12-17）；`skill.json` 标 `"version": "2.15.0"`、`"license": "MIT"`。
- 升级方式：拉取上游指定 commit 的 `.claude/skills/ui-ux-pro-max/`（排除 `scripts/tests` 与 fixtures）+ 根 `LICENSE`，整体替换 `assets/builtin-skills/ui-ux-pro-max/`，同步更新 `PROVENANCE.md` 与本台账/版本 pin；重编 AionCore 并出包（内置资产经 `include_dir!` 编入二进制，AionUi 前端无需改）。
- 回退：保留旧提交/旧资产包，出包回退上一版 fork 包（`2.2.2-fork.48` 及更早为旧规则）；若仅技能加载异常可临时把 `enabled_skills` 置空（退回纯规则，当前规则无失效路径）。

## 6. 限制与风险

1. **上游 main 未发 tag**：采用开发态 main 必须 pin commit 并记录；升级需复核上游变更与 `validate_data.py`。
2. **Python 3 运行时依赖**：无 Python 环境无法使用搜索/生成脚本；仅提示并保留规则入口的降级能力，无 Python 路径未实测（本机有 Python 3.13.15）。
3. **体积**：+3.48 MB 资产使 AionCore 二进制与 `{data_dir}/builtin-skills/` 各增同量级；未剔除 `google-fonts`/`phosphor` 大文件；二进制/安装包增量为未测量项。
4. **仅英文 SKILL.md**：中文/俄文体验依赖三语规则入口与响应语言约束；未翻译 SKILL.md。
5. **BUG-164 上下文风险**：频繁压缩来自整读 mockup/design.md 等大文件，非本规则；新规则已要求按需加载参考文件、检索输出紧凑，避免把 3.48 MB 数据整读入上下文。
6. **许可**：MIT 与第三方数据来源/许可文件原样保留（`LICENSE`、`data/google-font-licenses.json` 等）。
7. **运行期未验证**：`enabled_skills` 注入与绝对路径执行、用户 DB 启动 upsert 刷新、无 Python 提示、其他内置助手回归均需 MT-139 验证。

## 7. 验证点

- 已跑（AionCore，P5-860 报告）：`cargo test -p aionui-assistant --offline` 120 passed；`cargo test -p aionui-extension --offline` lib 414 + 全部集成测试通过（含新 `builtin_ui_ux_pro_max` 2：嵌入资产恰 51 文件、无 `scripts/tests`、materialize 首次/换 marker 刷新、`list_available_skills` 列出 `ui-ux-pro-max`）；`cargo test -p aionui-app --offline --test startup_smoke --test skills_builtin_e2e --test adoption_assistant_rules_e2e` 2+13+3 passed；clippy `-D warnings`、`cargo fmt --all -- --check`、`git diff --check` 通过。
- 脚本 smoke（本机 Python 3.13.15）：`python scripts/search.py "internal analytics dashboard" --design-system -p "Ops Console"` exit 0（stdout 8,200 B，含 Pattern/Style/Colors/Typography 紧凑结果）；`python scripts/validate_data.py` exit 0（validated 12 domain files, 23 stack files, ui-reasoning.csv）。运行产生的 `scripts/__pycache__` 已删除、未入库。
- 真机 MT-139（`2.2.2-fork.49` 起包含；fork.48 及更早不含）：添加/选中 `ui-ux-pro-max` 成员；技能物化/注入可见；已有 `assistant_definitions` 行经启动 bootstrap 刷新（保留用户自定义 model）；Python 3 下执行 `--design-system`/`--domain` 返回紧凑结果；`python3` 缺失时回退 `python`/`py -3`，无 Python 提示且不自行安装；旧失效路径消失；不整读数据；其他助手/技能回归。
- 关联：REQ-038；P5-857 报告；P5-860（AionCore `8d5256b8`，报告 doc-center `38f78b4`）；BUG-164（上下文）；与 REQ-037 无关；BUG-162 折叠主条目与 AI 对话折叠设计等设计师升级后再继续（不在本需求范围）。
