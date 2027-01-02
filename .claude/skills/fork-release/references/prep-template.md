<!-- fork-release template: prep — 填满全部 <PLACEHOLDER>；不用的节保留标题写 "N/A — <原因>"；不要删本节头注释或改表头；不得写死任何版本/路径/哈希/提交号。用法：复制到 D:\AionUi\design-drafts\fork<N>-prep.md 填写；不 commit、不入库。 -->

# fork.<FORK_N> prep（草稿；<DATE>；不 commit、不入库）

- 状态：**fork.<FORK_N> 未宣布、未占版本号**（`D:\AionUi\AionUi\package.json` 仍 `<PREV_VERSION>`；CHANGELOG 版本映射表与 `docs/fork/VERSIONING.md` 均未加 fork.<FORK_N> 行）；AionUi `<AIONUI_HEAD>` ahead <N>、AionCore `<AIONCORE_HEAD>` ahead <M>；两仓均未 push（origin：AionUi `<AIONUI_ORIGIN>`、AionCore `<AIONCORE_ORIGIN>`）；aionrs `<AIONRS_HEAD>`（tag `<AIONRS_TAG>`=`<AIONRS_TAG_SHA>`）ahead <K>。**全部代码/工具链/测试候选均已有独立复核结论**（见 §6）；真机 MT-<nnn> 仍 pending。
- 来源：只读 `git log/show/--numstat`（AionUi/AionCore）+ 既有复核报告（`<复核报告路径列表>`）+ `docs/fork/CHANGELOG.md` `## <DATE>` fork.<FORK_N> 候选节。**全部为草稿，落仓/出包前按实况复核**。
- 采集命令：`pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId <PACK_TASK_ID> -Strict -OutFile <WORK_DIR>\collect.md`（三仓/版本/update-app/占位/环境一次采集；`<WORK_DIR>`=`D:\AionUi\.build\tmp\p<PACK_TASK_ID>`）。

## 1. 三仓实测（<DATE> 时点）

| 仓       | 分支 HEAD         | ahead（相对 origin） | origin              | 工作树                           | 备注                                     |
| -------- | ----------------- | -------------------- | ------------------- | -------------------------------- | ---------------------------------------- |
| AionUi   | `<AIONUI_HEAD>`   | <N>                  | `<AIONUI_ORIGIN>`   | <clean / dirty 明细>             | `package.json` `<PREV_VERSION>`；…       |
| AionCore | `<AIONCORE_HEAD>` | <M>                  | `<AIONCORE_ORIGIN>` | <仅 4 个既有 untracked JSON / …> | …                                        |
| aionrs   | `<AIONRS_HEAD>`   | <K>                  | —                   | <clean>                          | tag `<AIONRS_TAG>`=`<AIONRS_TAG_SHA>`；… |

（数值取自 `<WORK_DIR>\collect.md` 的 repo 表与 `git rev-list --count origin/maintain/v2.2.x..HEAD`。）

- AionUi ahead <N> 构成：fork.<FORK_N> 代码/工具链候选 <a> + docs 台账 <b> + 上版收尾 docs <c> + …
- AionCore ahead <M> 构成：<…>
- 候选/台账/收尾合计：<…>

## 2. 候选提交清单（<K> 条 + 收尾 <J> 条，实测）

| #   | 仓                | SHA     | 标题        | 任务                  | 复核结论                                              | stat           | 类别   |
| --- | ----------------- | ------- | ----------- | --------------------- | ----------------------------------------------------- | -------------- | ------ |
| 1   | <AionUi/AionCore> | `<sha>` | `<subject>` | <P5-xxxx / —（docs）> | <P5-<id> PASS（P0=…/P1=…/P2=…/P3=…；<报告路径>） / —> | <n 文件 +a/−d> | <类别> |

- 任务号来源：`get-preflight-args.ps1` 的 `<sha> -> P5-xxxx [subject]` 映射或台账；标题只有 BUG 号、无 P5 号的提交另记 `-TaskAlias` 映射（`P5-xxxx=<sha>[+<sha>]`），脚本不猜。
- 父链（实测）：AionUi `<a> → <b> → …`；AionCore `<a> → …`。
- 本文件 `design-drafts/fork<N>-prep.md` 不入库。

## 3. 按仓统计与 fork.<FORK_N> 范围

- **AionUi ahead <N>**（`<base>..<HEAD>`）= <分类列出>。
- **AionCore ahead <M>**（`<base>..<HEAD>`）= <列出>。
- **aionrs <K>**。
- 规模（按提交 stat 相加；跨提交文件有重叠，仅供量级参考）：<…>。
- **计数口径（候选节 vs ahead）**：候选节写「自 <上版落仓/回填 sha> 起 N 提交 = 代码 a + 工具链/skill b + docs c」，而 `origin/maintain/v2.2.x..HEAD` 的 ahead 通常 = N + 1（多出的 1 个是上版回填提交：fork.88 候选 16 vs ahead 17 = `298901fdf` fork.87 回填）；两者都写明基数与口径，不混用；落仓提交与回填提交另计。
- 功能映射：<BUG/REQ → 对应 MT 编号清单>。
- **未占 fork.<FORK_N> 版本号、未加映射行**；fork.<FORK_N> 未宣布。

## 4. A / C / N 初算（沿用 fork.<PREV_N> 方法；全部 prev/new 待出包 probe）

**基线（fork.<PREV_N> 实测）**：N = 70 + A + C；最小 A<a>/C<c>/N<n>；推荐 A<a>/C<c>/N<n>；全量 A<a>/C<c>/N<n>；verify 内置 24 项、`toolSteps` <t>。

**prev 探针目标（fork.<PREV_N> 旧包，只读逐字节计数；未跑，待出包/复核时实测）**：

- `D:\AionUi\.build\pack-out-p<PREV_PACK_TASK_ID>-fork<PREV_N>\win-unpacked\resources\app.asar`（<bytes> B；sha256 `<sha>`）
- `D:\AionUi\.build\aioncore-bundle-p<PREV_PACK_TASK_ID>\aioncore.exe`（<bytes> B；sha256 `<sha>`）

**候选/规则 JSON（probe / backfill 输入；格式见 `scripts/README.md`「Input JSON formats」与 `scripts/examples/`）**：`<WORK_DIR>\fork<FORK_N>-asar-candidates.json`、`<WORK_DIR>\fork<FORK_N>-core-candidates.json`、回填映射 `<WORK_DIR>\fork<FORK_N>-backfill-map.json`。

**定稿规则**：`new>0` 且 `prev=0` 才入表；`new=0` 照抄原文回报 Lead，不静默删、不降为 `-LenientStrings`；回归项零命中仅 info。

### 4.1 新增 A 候选（`-AsarStrings`；来源 AionUi 候选提交；工具链 `.claude/skills/**`、docs、测试不打包 → 不列）

| 编号  | 串         | 来源（file:line） | prev                          | 命中可能性 | 建议入档                  | 备注   |
| ----- | ---------- | ----------------- | ----------------------------- | ---------- | ------------------------- | ------ |
| X<nn> | `<string>` | <file:line>       | 待 probe（预计 <填 0 或 >0>） | <高/中/低> | <推荐/最小/全量/不入推荐> | <备注> |

### 4.2 新增 C 候选（`-AionCoreStrings`；来源 AionCore 候选提交）

| 编号  | 串         | 来源（file:line） | prev                          | 命中可能性 | 建议入档                  | 备注   |
| ----- | ---------- | ----------------- | ----------------------------- | ---------- | ------------------------- | ------ |
| Y<nn> | `<string>` | <file:line>       | 待 probe（预计 <填 0 或 >0>） | <高/中/低> | <推荐/最小/全量/不入推荐> | <备注> |

- 不列入 A / C 的候选与理由：<…>（如已删项、prev 预期 >0、Rust 内部类型名、`#[cfg(test)]` 等）。

### 4.3 三档初算（N = 70 + A + C）

| 口径 | 新增 A | 新增 C | A 合计                 | C 合计                 | N 初算  | 说明                     |
| ---- | ------ | ------ | ---------------------- | ---------------------- | ------- | ------------------------ |
| 最小 | <n>    | <n>    | 基线 A + <n> = **<a>** | 基线 C + <n> = **<c>** | **<n>** | 旧最小 <n> + <d>         |
| 推荐 | <n>    | <n>    | **<a>**                | **<c>**                | **<n>** | 旧推荐 <n> + <d>；最可能 |
| 全量 | <n>    | <n>    | **<a>**                | **<c>**                | **<n>** | 旧全量 <n> + <d>         |

- 区间 **<min>–<max>**，最可能 **<n>**（若推荐项全部 prev=0 且 new>0）。定稿规则同前：bundle 后新 `aioncore.exe` probe C、NSIS 后新 `app.asar` probe A + 内置 24 项（`toolSteps` 预计 <t>，待实测）；`new>0` 且 prev=0 才入表；=0 不静默删、原文回报 Lead 并排查构建源。
- `scripts/verify-fork-pack.ps1` 是否随候选改动：<否 / 是 + 说明>；verify `-AionCoreCommit '<sha>'`（落仓/门禁后实测确认；落仓提交另计）。

## 5. 门禁推送范围（每仓每里程碑一次、串行、代理 7897；push 成功后不得重跑）

- **aionrs**：ahead <K>、tag `<AIONRS_TAG>`=`<AIONRS_TAG_SHA>` → <无需门禁 / 需 `just push`>。
- **AionCore（先）**：`pwsh scripts/gate-push.ps1`（`HTTP(S)_PROXY=http://127.0.0.1:7897`）；预计 push `<BASE>..<HEAD>`（<M> 提交：<列出>），ahead 0；工作树须 clean（4 既有 untracked JSON 除外）；日志 `%TEMP%\aionui-gate-AionCore\gate-<stamp>.log`；测试数/时长以门禁实测为准（候选定向：<…>；全量不外推）。
- **AionUi（后）**：预计 push `<BASE>..<HEAD>`（<N> 提交 = 现有 ahead <N> + 落仓提交另计）；`package.json` 落仓时 `<VERSION>`（当前仍 `<PREV_VERSION>`）；日志 `%TEMP%\aionui-gate-AionUi\gate-<stamp>.log`；push 行右端 sha == 门禁前 HEAD。
- 顺序/注意事项沿用 fork-release SKILL / checklist；出包用仓内 skill 脚本（`probe-core.py` / `probe-asar.py` / `gen-verify-args.ps1` / `get-preflight-args.ps1 [-Base]` / `inventory.py` / `backfill.py --apply --backup-dir` 等）实跑为最终验收。

## 6. 注意事项 / 未核实点

- **复核状态（全部已定）**：<逐提交列出复核结论与报告路径>。真机 MT-<nnn>（<主题>）仍 pending。
- 未测补充项：<…>。
- 复核余项（记录，不阻断）：<P5-<id> P3-1…>。
- **fork.<FORK_N> 未宣布、未占版本、未加映射行**；落仓时按 fork-release 流程（另派任务）：`package.json` → `<VERSION>`；CHANGELOG 把 `## 未发布（<VERSION> 候选｜<wip>，从 <base> 起）` 候选节**改写**为 `## <DATE>` 下 `### <待回填（出包：HH:MM）> 正式包 <VERSION>（<候选标题>）`（不是并存两条），映射表加 `<VERSION>` 行；VERSIONING 加行与注记；全部待测值用 `待回填（` 占位（fork.88 落仓后实测 37 处 = CHANGELOG 34 + VERSIONING 3，以 `inventory.py` 为准，回填后归零）；随后 `inventory.py`/`backfill.py`/`preflight-check.ps1` 等（参照上版流程）。
- 证据/参考：<设计稿/复核报告/台账路径列表>。

<!-- 填写卡（不随文件交付；仅供填写时对照）
| 占位符 | 来源 / 命令 | 核实时点 |
| --- | --- | --- |
| <AIONUI_HEAD>、<AIONUI_ORIGIN>、ahead、<AIONCORE_HEAD>、<AIONCORE_ORIGIN>、<AIONRS_HEAD>、<AIONRS_TAG>、<AIONRS_TAG_SHA> | collect-release-state.ps1 的 repo 表（HEAD/origin/ahead/dirty/branch）+ git rev-parse / git describe --tags | 每次刷新 prep |
| <PREV_VERSION>、<PREV_N>、<PREV_PACK_TASK_ID>、<PREV_BUNDLE_DIR>、<PREV_PACK_OUT> | SKILL.md「Required Inputs」（来自 CHANGELOG 版本映射表上一行 / 上版出包记录） | 准备期 |
| 候选表「任务」「复核结论」「stat」 | get-preflight-args.ps1 映射行；D:\AionUi\.build\tmp\p<review>\report.md；git show --numstat | 每条候选落仓/复核后 |
| prev 探针目标 bytes / sha256 | Get-FileHash 或 probe-core.py / probe-asar.py 的 prev exe: / prev asar: 行 | probe 前 |
| 三档初算 | 上版定稿（docs/fork/CHANGELOG.md / doc-center 报告）+ 本版新增候选计数 | 每次刷新 prep |
| <PACK_TASK_ID>、<WORK_DIR> | Lead 派工任务号；<WORK_DIR>=D:\AionUi\.build\tmp\p<PACK_TASK_ID> | 宣布后 |

验收（填写完成后自检）：所有 <PLACEHOLDER> 已替换；节 1–6 齐全；每条实测数字有命令或证据路径；未核实项已明写。
-->
