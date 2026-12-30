---
name: fork-release
description: |
  Self-maintained fork release workflow for AionUi (2.2.2-fork.N). Use when the
  user says "出包", "发布新版本", "出个正式包", "2.2.2-fork.N", "门禁", or asks to
  package a fork build with AionCore bundle + NSIS + update-app.cmd + doc-center archive,
  collect release state, derive preflight arguments, rewrite update-app.cmd (with rollback
  simulations), or run the release checklist.
---

# Fork Release Skill

High-frequency release procedure for the AionUi fork (`2.2.2-fork.N`). Every field in
this skill is parameterized — never hardcode a version, path, commit or sha256.

**Announce at start:** "I'm using fork-release skill to prepare and verify the fork package."

## Trigger Conditions

- User/Lead says「出包」「出个包」「打正式包」「出正式包」「发布新版本」, or names `2.2.2-fork.N`.
- A release task explicitly asks for an AionUi installer + AionCore bundle + `update-app.cmd` update.

## Required Inputs (collect before touching anything)

| Parameter         | Meaning                                                               | Example (fork.53)                                            |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| `VERSION`         | New fork version, strictly `2.2.2-fork.N` (N never reused)            | `2.2.2-fork.53`                                              |
| `PREV_VERSION`    | Previous shipped version                                              | `2.2.2-fork.52`                                              |
| `AIONUI_BASE`     | AionUi source baseline commit (before version bump)                   | `6289da0bb`                                                  |
| `AIONCORE_HEAD`   | AionCore HEAD frozen at build time                                    | `4644c97c`                                                   |
| `PREV_CORE_HEAD`  | Previous AionCore HEAD (baseline for the source diff)                 | `5b37cc7a`                                                   |
| `REBUILD_CORE`    | Whether AionCore must be rebuilt (`yes` when any Rust source changed) | `yes`                                                        |
| `BUNDLE_DIR`      | New AionCore bundle dir                                               | `D:\AionUi\.build\aioncore-bundle-p890`                      |
| `PACK_OUT`        | New pack-out dir                                                      | `D:\AionUi\.build\pack-out-p890`                             |
| `PREV_BUNDLE_DIR` | Previous bundle dir (reuse / rollback / managed-resources)            | `D:\AionUi\.build\aioncore-bundle-p880`                      |
| `PREV_PACK_OUT`   | Previous pack-out dir (rollback line + string baseline)               | `D:\AionUi\.build\pack-out-p880`                             |
| `TOPIC`           | Scratch dir under `%TEMP%`, e.g. `pNNN`                               | `%TEMP%\p886`                                                |
| `DOC_REPORT`      | doc-center report path                                                | `D:\doc-center\01-oa-dev\reports\<date>-pNNN-forkNN-pack.md` |

Fixed machine paths (verify they still hold; do not invent new ones):

- AionUi repo `D:\AionUi\AionUi`, AionCore repo `D:\AionUi\AionCore`
- Update script `D:\AionUi\update-app.cmd`, running app dir `D:\AionUi\App` (**never touch**)
- Rust toolchain `D:\AionUi\.tools\rust`, shared target `D:\AionUi\.build\aioncore-target`
- doc-center repo `D:\doc-center` (push to local Gitea only)

## 脚本工具链（MVP-1，`scripts/`）

Three helper scripts live in `.claude/skills/fork-release/scripts/` (details: `scripts/README.md`). They are **read-only or dry-run by default** and never touch `D:\AionUi\App` or run `update-app.cmd` itself.

| Script                              | When                                | What it does                                                                                                                                                                                                                                                      | Exit / notes                                                                                                                                                                                                            |
| ----------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/collect-release-state.ps1` | Before a gate or a pack (step 1)    | Read-only state report: 3 repos HEAD/origin/ahead/dirty, `package.json` version, `update-app.cmd` rollback-chain check, `docs/fork` placeholder counts, `.build` targets, drives/proxy/processes, tool versions (Markdown or `-Json`)                             | `-TaskId <NNNN>`; `-Strict` → exit 2 when blockers exist (residual compile/build process, missing or unguarded update-app chain, D: < 200 GiB); `-SkipNet` skips the proxy probe                                        |
| `scripts/get-preflight-args.ps1`    | Before preflight #1/#2 (steps 3, 7) | Derives `-AionUiCommit`, `-AionCoreCommits`, `-AionCoreTasks`, `-AionCoreTaskShas`, `-AionrsCommits`, `-AionrsTag`, `-AionrsTasks` from live git state and prints the ready-to-run preflight command                                                              | `-Version 2.2.2-fork.N -TaskId <NNNN>` mandatory; `-TaskAlias "P5-xxxx=<sha>[+<sha>]"` for commits whose subject only carries a BUG id (one task, several commits joined with `+`); unresolved → exit 3 (never guesses) |
| `scripts/rewrite-update-app.ps1`    | Step 5 (update-app, before verify)  | Replaces line 22 with the new unconditional `PACKSRC`, inserts the old line 22 guarded (`if not exist "%PACKSRC%\AionUi.exe" ...`) as line 23, shifts line 24+ down untouched; refuses unguarded chains / CRLF / BOM; `-Sim` runs 5 `cmd /c` rollback simulations | dry-run unless `-Apply`; `-Apply` backs up to `%TEMP%\p<TaskId>\update-app.cmd.before` (refuses to overwrite an existing backup) and re-reads the file to confirm the written sha256; sim failure → exit 4              |

**阶段 × 人工闸门**（脚本只做采集/参数/模板/断言；以下闸门永不自动化）：

| 阶段 | 动作 / 脚本                                                                                                                                         | 人工闸门（谁）                                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 0    | 用户宣布 `fork.N`；Lead 派工、定出包任务号 `<NNNN>` 与写者                                                                                          | **用户宣布**（此前只做只读准备）                                                                 |
| 1    | `collect-release-state.ps1 -TaskId <NNNN> -Strict`                                                                                                  | —（BLOCK 未清不得继续）                                                                          |
| 2    | 门禁串行：AionCore → AionUi（`scripts/gate-push.ps1`，每仓仅一次；aionrs 无新提交不跑）                                                             | **Lead/用户宣布后**；push 后不重跑                                                               |
| 3    | 落仓本地提交（上游写者）→ Inventory → `get-preflight-args.ps1` → preflight #1                                                                       | 落仓提交由上游写者                                                                               |
| 4    | archive（Python tarfile）→ bundle（WMI 脱离）→ probe C → NSIS（WMI 脱离）→ probe A → 冒烟 → `rewrite-update-app.ps1`（dry-run → `-Apply` → `-Sim`） | **Lead 派工开始出包**；`-Apply` 改共享 update-app 前须 dry-run 通过                              |
| 5    | verify 首跑（A/C 定稿、`N=70+A+C`；`pwsh -File` 传逗号串）                                                                                          | 任一串 new=0 / verify FAIL → **停下原文回报 Lead**（不删项、不改 `-LenientStrings`、不重跑掩盖） |
| 6    | 回填 `--dry-run` → `--apply` → oxfmt → `git diff --check` → 显式 `git add` → 本地 commit                                                            | 写者本地提交；**不 push**                                                                        |
| 7    | preflight #2（FAIL 仅 C4/D3 post-build）+ verify post（同参）                                                                                       | —                                                                                                |
| 8    | 报告 → doc-center（显式 add + commit + push 本机 Gitea）→ memory → 规则 19 通知                                                                     | **Lead 核验后发用户**；归档只推本机 Gitea                                                        |

## Workflow

**Order matters:** `update-app.cmd` (step 5) MUST be updated before the verify script
(step 6), because `verify-fork-pack.ps1` asserts that line 22 equals this pack-out's
`win-unpacked`. Backfill (step 7) comes last so the verify script's clean-tree check runs
on committed state.

### 1. Pre-flight (evidence first)

- [ ] **Script (MVP-1)**: `pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId <NNNN> -Strict -OutFile "$env:TEMP\p<NNNN>\collect.md"` — exit 0 and `verdict` not `BLOCK` (exit 2 = blockers: residual compile/build process, update-app chain not guarded, D: < 200 GiB). Resolve every blocker before continuing; warnings (e.g. tracked changes in AionCore during parallel work) are recorded as-is.
- [ ] `git -C <repo> rev-parse HEAD`, `git -C <repo> branch --show-current`, `git -C <repo> status --porcelain` for **both** repos: must be on `maintain/v2.2.x`, clean working tree, HEADs equal the task baseline.
- [ ] Record unpushed counts: `git rev-list --count origin/maintain/v2.2.x..HEAD` (both repos).
- [ ] No residual compile processes (`cargo`, `rustc`, `makensis`). Running `aioncore.exe` app processes are fine — do not kill them.
- [ ] Target `BUNDLE_DIR` and `PACK_OUT` do not exist yet; old pack-out dirs stay as rollback points.
- [ ] Create scratch dir `%TEMP%\<TOPIC>\`; all logs/scripts live there.
- [ ] Read `docs/fork/{CHANGELOG,VERSIONING,ISSUES,FEATURES,MANUAL-TESTS}.md` and check release consistency (AGENTS.md #5): commit hashes, fixed/partial states, known limitations, `2.2.2-fork.N 起包含；fork.(N-1) 及更早不含` wording, MT entries. Fix contradictions before building.

### 2. Version placeholder (核对台账 + 本地提交，不推送)

- `package.json` root `version` → `VERSION`.
- `docs/fork/VERSIONING.md`: append placeholder row after previous version; update the backfill note.
- `docs/fork/CHANGELOG.md`: append placeholder row in the version map + `待构建` entry with `<待 <TOPIC> 回填>` placeholders.
- **核对** `docs/fork/ISSUES.md`, `FEATURES.md`, `bugs/BUG-<n>.md`, `features/<slug>.md`, `MANUAL-TESTS.md` 口径：开发任务通常已写成「`<VERSION>` 起包含，`<PREV_VERSION>` 及更早不含」并登记 MT；确认与 CHANGELOG 版本号、提交哈希、状态一致即可，**仅在缺漏/矛盾时修正**（不要为改而改）。
- **回写「待发」措辞**：检查 `ISSUES.md` / `BUGFIXES.md` / `bugs/BUG-<n>.md` / `MANUAL-TESTS.md` 是否仍写「待发」「待 `<VERSION>` 出包」「含本修复的新版本待发」「待 fork.N 出包后验证」；必须在占位提交中统一改为「`<VERSION>` 起包含/可验；`<PREV_VERSION>` 及更早仍含」（缺陷类为「仍含 BUG-xxx」），并确认 `grep -rn '待发\|待 fork' docs/fork` 残留为 0。开发任务的文档常停在「待发」，fork.56/57 均因此项靠人工补写。
- **未接入功能检查**：尚未接入 AionCore/未随包的修复（如 BUG-168 aionrs `1705cde` 未进 `Cargo.lock`）不得写成 `<VERSION>` 已含；保持「待接入 AionCore/后续版本；`<VERSION>` 及更早仍含」，并在 CHANGELOG 注明「本包不含」。
- Format changed docs: `bun x oxfmt <files>`; verify `git diff --check` exit 0.
- Commit locally only (Chinese message, `chore(release): 占位 <VERSION> 并准备更新日志`, **no AI signature / no Co-Authored-By**). Record the placeholder commit hash — it is the build-time HEAD for NSIS.

### 3. AionCore bundle (only when `REBUILD_CORE=yes`)

- When no Rust source changed: reuse `PREV_BUNDLE_DIR`; verify its `aioncore.exe` sha256/size and record that it is reused (no rebuild claims).
- When source changed: plain cargo release, detached from the agent turn (WMI `Win32_Process.Create` or `Start-Process`; the agent turn reclaims child process trees):
  - Derive the affected crates from the real AionCore change set: `git -C D:\AionUi\AionCore diff --name-only <PREV_CORE_HEAD>..<AIONCORE_HEAD>`. The compile log MUST include those crates and their downstream re-link (e.g. fork.53 touched `compact_window.rs` → 9 crates incl. `aionui-ai-agent`; fork.54 touched conversation/team → 7 crates `aionui-conversation`/`aionui-team`/`aionui-cron`/`aionui-session-message`/`aionui-sidebar`/`aionui-channel`/`aionui-app`, and `aionui-ai-agent` was **not** recompiled). `aionui-ai-agent` is mandatory only when that crate is in the change set.
  - Write `%TEMP%\<TOPIC>\bundle.cmd` with: `RUSTUP_HOME=<tools>\rust`, `CARGO_HOME=<tools>\rust`, `CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`, `CARGO_NET_OFFLINE=true`, `PATH=<tools>\rust\bin;%PATH%`, `cargo build --release > bundle.log 2>&1`, then write `bundle.exit` as `> "%TEMP%\<TOPIC>\bundle.exit" echo exit=%ERRORLEVEL%` (or `(echo exit=%ERRORLEVEL%)>...`) and `bundle.end`. **Never** write `echo exit=%ERRORLEVEL%> file`: when `%ERRORLEVEL%` is `0`, cmd parses `0>` as handle-0 redirection and leaves an **empty** file (fork.59 gap).
  - **include_dir trap**: find the crate that actually embeds the assets with `grep -rn "include_dir!" D:\AionUi\AionCore\crates` (fork.59: `aionui-extension/src/skill_service.rs:23` embeds `../aionui-app/assets/builtin-skills`, not `aionui-app`/`aionui-assistant`). When embedded asset files changed but that crate's Rust sources did not trigger recompilation, run `cargo clean -p <that-crate> --release` before building (fork.59: `cargo clean -p aionui-extension --release`) and verify after build via a new unique feature string in `aioncore.exe`. Do **not** clean when only Rust source changed unless assets also changed.
  - **Offline cargo git cache (git dependency tag bumps)**: when the AionCore diff bumps a git dependency tag (e.g. aionrs `v0.2.18` → `v0.2.19`), first confirm the target tag/commit exists in the cargo git cache: `git -C D:\AionUi\.tools\rust\git\db\<repo>-* show-ref | grep refs/remotes/origin/tags/<tag>` or `git -C <db> cat-file -t <sha>`. If missing, offline cargo fails with `exit=101` / `can't checkout from '<url>': you are in the offline mode (--offline)`. Fix from the local clone (e.g. `D:\AionUi\aionrs`, which must already contain the tag): `git -C <db> fetch <local-path> refs/tags/<tag>:refs/remotes/origin/tags/<tag>`, confirm `git -C <db> rev-parse refs/remotes/origin/tags/<tag>` equals the expected commit, then rerun. Keep the failed log as `bundle-failN.log`; quote the failure text and the import command in the report/backfill. Never disable offline mode or change dependency URLs to bypass this.
  - Wait for `bundle.exit`; confirm it is non-empty and contains `exit=0`. If it is empty or missing, do not assume success: use `bundle.log` ending in `Finished` plus a freshness re-run (`> bundle-exit.exit echo exit=%ERRORLEVEL%`, expected `exit=0`) or re-capture the exit code, and record the gap in the report. Record `Finished ... target(s) in ...`, warning count, compiled crates as above.
  - Copy `aioncore-target/release/aioncore.exe` → `BUNDLE_DIR\aioncore.exe`; copy `PREV_BUNDLE_DIR\managed-resources` → `BUNDLE_DIR\managed-resources` (do not redownload) and confirm `diff -rq` exit 0.
  - Record size/sha256 (must differ from previous when rebuilt), mtime, `--version` (`aioncore 0.2.2`).
  - String check: 5 builtin design assistants + `sloplint` / `design_lint.py` regression; compare against previous bundle and note deltas. Treat `enabled_skills`, `SKILL.md`, `9109ee0` counts as **non-regression metrics** (they fluctuate ±1~6 across rebuilds even without asset changes); do not fail on them.

### 4. NSIS package (detached)

- Write `%TEMP%\<TOPIC>\nsis.cmd`:
  - `AIONUI_HUB_SKIP=1`, `AIONUI_BUILD_OUT_DIR=` (empty), `AIONUI_BACKEND_LOCAL_BUNDLE_DIR=<BUNDLE_DIR>`, `AIONUI_PACK_OUT_DIR=<PACK_OUT>`.
  - `node scripts/build-with-builder.js x64 --win --x64 > nsis.log 2>&1`, then write `nsis.exit` / `nsis.end`.
- Launch via WMI `Win32_Process.Create` (`cmd.exe /c ...`); record PID.
- Wait for `nsis.exit` = `exit=0`; log must contain `Using local aioncore bundle: <BUNDLE_DIR>` and `Build completed!`.
- Record wall time, Vite module counts, warning counts (`(!)`, prebuild-install warn, DEP0190) **compared to previous version's log**, not absolute.
- Never touch `D:\AionUi\App`; never delete previous pack-out dirs.
- Build/package scripts must **never** `taskkill` running user processes (`AionUi.exe`/`aioncore.exe`/`electron.exe`): if the pack output is locked, clean only this run's pack output or fail with a clear message and abort (BUG-173, fixed in `scripts/build-with-builder.js` commit `f5860ca55`). A fallback retry must not kill the app either.
- `scripts/rebuildNativeModules.js` must accept N-API **file-form** prebuilds `prebuilds/<platform>-<arch>.node` (better-sqlite3 13.x) as well as the directory form, and `verifyModuleBinary` must require a target-arch binary; otherwise afterPack wrongly runs prebuild-install/electron-rebuild and can enter the fallback path (fork.59 `c722e5751`). After packaging, confirm `resources\app.asar.unpacked\node_modules\better-sqlite3\prebuilds\win32-x64.node` exists and passes a minimal `ELECTRON_RUN_AS_NODE=1` require/DB smoke.

### 5. Update `D:\AionUi\update-app.cmd` (before verify)

- **Use the script (MVP-1)**: `pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "<PACK_OUT>" -TaskId <NNNN> -Sim` (dry-run: prints before/after sha256/size/LF + lines 22–25, writes nothing), then re-run with `-Apply -Sim` (backup to `%TEMP%\p<NNNN>\update-app.cmd.before`, refuses to overwrite an existing backup, re-reads the file to confirm the written sha256) and require `sims_all_pass=True` (5/5: S0 before control, S1 normal, S2 new missing → previous, S3 → next rollback, S4 → next). The script **replaces** line 22 with `set "PACKSRC=<PACK_OUT>\win-unpacked"`, inserts the old line 22 as line 23 with the `if not exist "%PACKSRC%\AionUi.exe" ` prefix, shifts line 24+ down by one untouched, and refuses CRLF/BOM or any unguarded `set "PACKSRC=` line from line 23 on. **Never** insert a new line above the old unconditional line 22 (BUG-215, fork.82: verify passed 149/0/0 while the user's double-click still installed fork.81).
- Resulting shape: Line 22 → `set "PACKSRC=<PACK_OUT>\win-unpacked"` (unconditional); Line 23 → `if not exist "%PACKSRC%\AionUi.exe" set "PACKSRC=<PREV_PACK_OUT>\win-unpacked"`; following lines keep older rollbacks shifted down by one (each with the same `if not exist "%PACKSRC%\AionUi.exe" ` prefix; never drop or reorder them). Preserve file line endings; never point at unverified output; never touch `D:\AionUi\App`; the `cmd /c` sim is mandatory in addition to `verify-fork-pack.ps1` (verify only checks statically, not cmd execution order).
- `D:\AionUi\update-app.cmd` is outside git and now appends a detailed log to `D:\AionUi\update-app.log` on every run (header: time/selected PACKSRC/source+current target FileVersion; [1/4]–[4/4] results; robocopy full output + exit code; after-copy target FileVersion; error/STATUS; final `Log:` path) — read that log first when troubleshooting an update (P5-951). Keep the PACKSRC chain lines (verify asserts line 22/23) in place; if testing an edit, copy the script to `%TEMP%\pNNN`, rewrite paths, and neutralize `taskkill`/`Start-Process`/`Get-Process` checks — never run the real script while AionUi is running.
- Update this **before** running the verify script (step 6).

### 6. Verify package (read-only script, after update-app)

Run:

```powershell
pwsh -NoProfile -File scripts/verify-fork-pack.ps1 `
  -PackPath "<PACK_OUT>\AionUi-<VERSION>-win-x64.exe" `
  -BundlePath "<BUNDLE_DIR>" `
  -PrevPackOut "<PREV_PACK_OUT>" `
  -UpdateAppCmd "D:\AionUi\update-app.cmd"
```

- Default full run takes ~45–60s (scans new + previous asar/exe for literal string counts). Checks: installer size/sha256, `latest.yml` version + sha512, `AionUi.exe` FileVersion/ProductVersion, asar root `package.json` version, bundled `aioncore.exe` sha256/size/`--version`, key string counts vs previous pack, BUG-166 CSS when present, `update-app.cmd` lines 22–25, both repos HEAD/branch/clean/unpushed (clean = no tracked changes; untracked files are reported as info only).
- Lightweight options (default behavior remains the full check):
  - `-SkipPrev` — skip reading/scanning the previous pack (no old/delta columns); still runs all built-in assertions.
  - `-SkipStrings` — skip the string-count section entirely.
  - `-OnlyGit` — only report git HEAD/branch/clean/unpushed for both repos (accepts no `-PackPath`/`-BundlePath`); Summary always prints `checks, failed, warned`.
  - `-LenientStrings` — string-count failures become `[WARN]` (exit stays 0 if nothing else failed).
  - `-SkipGit` — skip the git section.
  - `-AionCoreCommit <sha>` — expected AionCore build commit (short or full sha): replaces the AionCore `working tree clean (tracked)` assertion with a `build commit exists` check (`HEAD == commit` is info only). Use when the bundle was built from a `git archive` of a pushed commit while the AionCore worktree is concurrently dirty (fork.70 incident).
  - `-SkipAionCoreClean` — skip only the AionCore clean assertion (e.g. repo edited by someone else, or `-AionCoreRepo` has no `.git` checkout); AionUi's clean check and all other checks stay unchanged.
  - `-AionCoreRepo <path>` — git repo inspected for AionCore (default `D:\AionUi\AionCore`).
  - Default (none of the three) checks both repos' clean state exactly as before.
- Non-zero exit = not deliverable; fix the cause (do not paper over). Record the full output in the report/backfill.
- Add version-specific new strings with `-Strings` (asar OR aioncore), `-AsarStrings`, `-AionCoreStrings`. Both forms are accepted and normalized identically (split on comma, trim, strip single/double quotes, drop empty, dedupe): in-session `& .\scripts\verify-fork-pack.ps1 ... -AsarStrings @('a','b')` or a comma string `-AsarStrings "a,b"` / `-AsarStrings 'a','b'` (also works through `pwsh -File`). Example (fork.57): `-AionCoreStrings @('channel attachment policy rejected','outside_allowed_roots','invalid_path','sensitive_name')`.
- **Version coupling**: the built-in exact counts (`sessionDisplayMode`, `contextWindow`, per-key counts, etc.) are release-coupled. fork.62 起（vite 8/rolldown 产物）为 `sessionDisplayMode=80`、`toolSteps=33`、`查看步骤=3`、`停止任务=3`、`teammate-fold-body=1`（fork.61 及更早为 146/46/2/2/2；`contextWindow` 与四键在 fork.62 实测 109/27，仅 `gt0` 断言）；`turn-activity-tail` 容忍 1–2 行（脚本 `req = 'range'`，min 1 / max 2；逐字出现次数稳定 8/8，行数随 rolldown 布局在 1↔2 波动：fork.63 1 / fork.64 2 / fork.65 1 / fork.66 2）。If a release legitimately changes them, update the default list in the script (and the reference table here) or use `-LenientStrings`; never silently ignore a red result. `enabled_skills` / `SKILL.md` / `9109ee0` are info-only non-regression metrics.
- **Cross-process arguments (fork.82)**: when invoking through `pwsh -NoProfile -File` from another PowerShell, pass `-AsarStrings` / `-AionCoreStrings` as a **single comma-joined string** (a `string[]` splatted to child `pwsh` is flattened into positional arguments → `verify-fork-pack.ps1: 找不到接受自变量 'subagent_count' 的位置参数。`). Assert item count, dedupe count and no ASCII comma first (`$asarStr = ($asar -join ',')`); in-session `& .\scripts\verify-fork-pack.ps1 ... -AsarStrings @('a','b')` still accepts arrays.
- Re-run once after the backfill commit (step 7) to confirm clean repos and the final unpushed counts; after backfill a fastest check is `-OnlyGit` or the full run (~50s) per checklist.

### 7. Backfill (local commit, no push)

- Replace every `<待 <TOPIC> 回填>` in `CHANGELOG.md` / `VERSIONING.md` with measured values: placeholder commit, build-time HEAD, installer path/size/sha256, latest.yml sha512, bundle sha256/size/build time/cargo time/warnings, package verification summary, update-app lines, unpushed counts (before/after backfill), migration file count, change list (`git diff --name-only`).
- Run `bun x oxfmt` on changed docs; `git diff --check`; commit locally (`chore(release): 回填 <VERSION> 构建记录`); no AI signature; no push.
- Re-run the verify script (`-OnlyGit` minimum, full recommended) and record the result.

### 8. doc-center archive

- Write report to `<DOC_REPORT>`: ① conclusions + fingerprints ② evidence tables (timings, warnings, verification outputs, consistency check) ③ unverified/risks + assumptions and "与你描述有出入" if any.
- Add explicit path only: `git -C D:\doc-center add <file>`; Chinese commit; no AI signature; push to local Gitea (`origin`, localhost:3000). Never `git add -A`.
- Append one memory index line (topic + conclusion + doc-center path), not a second full copy.

### 9. Report to Lead (final read-only review)

- Fixed first line: `<任务>完成：<commit> <提交标题>；改动 N 处、触及 M 个文件、门禁状态、是否推送、工作区是否干净。`
- Include: version, installer path/size/sha256, latest.yml sha512, FileVersion, aioncore sha256/size/`--version`/diff vs previous, new-string counts + regression counts, update-app lines, placeholder/backfill commits, doc-center commit, unpushed counts, unverified items, assumptions, and any skill/script gaps found during the run.
- Lead performs final read-only review; only then deliver to user.

## Red Lines

- No `git push` and no `just push` outside an explicitly declared milestone; release builds come from local commits only. Never pull/wait for remote.
- Chinese commit messages; **no AI signature** (no `Co-Authored-By`, no `Generated with`).
- All scratch files only under `%TEMP%\<TOPIC>\`; keep `nsis.log` (and bundle log) for evidence.
- Fail loudly: report raw failure text, do not retry to hide the first error, do not bypass a failing check.
- Do not modify product source/tests/build scripts during a release (only `package.json` version + docs + `update-app.cmd`).
- Do not overwrite or install into a running `D:\AionUi\App`; do not kill running app processes; do not remove previous artifacts.
- **Never `taskkill`/kill running user processes from release/build scripts** (`AionUi.exe`, `aioncore.exe`, `electron.exe`, etc.). If `win-unpacked` or the pack output is locked, clean only this run's pack output or abort with an error message; never force-kill (BUG-173 / `f5860ca55`). Running app processes must be left untouched.
- Never build or deliver from an unrecorded HEAD; never skip sha256; never use cached/remote artifacts as this build's output.
- Do not hardcode version numbers, paths, hashes or commit IDs in this skill — always take them from the task inputs and measured output.
- Skill scripts (`scripts/`) are read-only or dry-run by default: `rewrite-update-app.ps1` writes `update-app.cmd` only with `-Apply`, and never runs `update-app.cmd` itself. Scripts never replace the human gates (user announces the milestone, Lead dispatches gates/pack, release owner applies and reports); they never re-implement the `gate-push.ps1` / `verify-fork-pack.ps1` checks.

## Reference: actual runs

| Step               | fork.53 (P5-886)                                                                                                                                                   | fork.54 (P5-893, first skill run)                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Baseline           | AionUi `6289da0bb` → placeholder `6593df3b0`; AionCore `4644c97c`; aionrs `v0.2.18` (`9109ee0`) unchanged                                                          | AionUi `8ea1e4b96` → placeholder `306adab69`; AionCore `b9b86955`; aionrs `v0.2.18` unchanged                                                                                                                                                                                  |
| Core rebuild       | WMI PID 48508, cargo 2m41s, exit 0, 0 warning, 9 crates (`aionui-ai-agent` + 7 downstream + `aionui-app`); exe 134,853,632 B sha256 `34fcf471…` (p880 `270c917b…`) | WMI PID 35564, cargo 2m15s, exit 0, 0 warning, 7 crates (`aionui-conversation`/`aionui-team`/`aionui-cron`/`aionui-session-message`/`aionui-sidebar`/`aionui-channel`/`aionui-app`; `aionui-ai-agent` not recompiled); exe 134,792,704 B sha256 `8c118ba3…` (p890 `34fcf471…`) |
| managed-resources  | copied from p880, `diff -rq` exit 0                                                                                                                                | copied from p890, `diff -rq` exit 0                                                                                                                                                                                                                                            |
| NSIS               | WMI PID 28968, 5m42s, exit 0; Vite 577/6/8437 modules; warnings 10 `(!)` + 2 prebuild + 1 DEP0190                                                                  | WMI PID 43780, 5m34.6s, exit 0; Vite 577/6/8437; warnings 10/2/1 same                                                                                                                                                                                                          |
| Installer          | `pack-out-p890\AionUi-2.2.2-fork.53-win-x64.exe` 211,799,097 B sha256 `6f63e99d…`; latest.yml sha512 `2OOIWS/B3…`                                                  | `pack-out-p891\AionUi-2.2.2-fork.54-win-x64.exe` 211,808,990 B sha256 `30aa9b06…`; latest.yml sha512 `F6enHeFt6+…`; verify `56 checks, 0 failed` PASS                                                                                                                          |
| Strings/regression | REQ-041 `contextWindow`=174/30, new 4 keys=40/0; 5 assistants 32/247/419/519/69; old REQ-033=0; CSS 3/3 box-sizing                                                 | contextWindow=174/174, 4 keys 40/40; 5 assistants same; non-stable `enabled_skills` 61→62, `SKILL.md` 272→273, `9109ee0` 129→123; JS chunk hashes changed with no source change (CSS identical)                                                                                |
| update-app         | line 22 p890, line 23 p880, line 24 p875                                                                                                                           | line 22 p891, line 23 p890, line 24 p880, line 25 p875                                                                                                                                                                                                                         |
| Backfill & archive | local `b6f5493c7`; doc-center `d4815e7`; unpushed AionUi 286 / AionCore 74                                                                                         | local `6b56b7baf`; doc-center `e4e4d7d`; unpushed AionUi 291 / AionCore 75                                                                                                                                                                                                     |

**Later runs (short):**

| Run              | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| fork.55 (P5-905) | AionCore reused p891 (no Rust diff); no new i18n; verify first failed because `pwsh -File -AsarStrings 'a','b'` flattened to one string (fixed by script normalization) — re-run in-session array gave `60 checks, 0 failed`; BUG-170 keys 40/0; BUG-168 noted not included.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| fork.56 (P5-912) | AionCore reused p891; BUG-171 + BUG-167 frontend; verify `56 checks, 0 failed`; CSS `MessageList-*.css` name/size changed due to style edits (BUG-166 check still 3/3); BUG-168 still not included.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| fork.57 (P5-916) | AionCore `94e1e957` rebuilt p913 (2 crates `aionui-channel`+`aionui-app`, +16,384 B); `-AionCoreStrings` 4 new strings (1/1/3/1); verify `60 checks, 0 failed`; BUG-168 wording corrected to「待接入 AionCore/后续版本；`2.2.2-fork.57` 及更早仍含」.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| fork.58 (P5-926) | AionCore `bb5fd942` rebuilt p926 (aionrs `v0.2.19`, 21 crates, +49,664 B); first cargo `exit=101` — offline cargo git db lacked `v0.2.19` tag; imported locally from `D:\AionUi\aionrs` (no network), then `2m36s` / 0 warning; BUG-162/165 + BUG-168 + BUG-122 A; `-AsarStrings` array form passed end-to-end (`60 checks, 0 failed`); MT-155/156 added; `待发`/`待 fork` residual 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| fork.59 (P5-950) | AionCore `258515cb` rebuilt p950 (aionrs `v0.2.20` `ceef3c3` with TodoWrite, 24 crates incl. `aionui-extension` cleaned for unslop `include_dir!`, +124,416 B); offline cargo git db already had `v0.2.20`; first NSIS `exit=1` — better-sqlite3 13.2.0 N-API file-form prebuild `prebuilds/win32-x64.node` misdetected as missing (dir-only check) → electron-rebuild failed (`No module named 'distutils'` / `lzma-native` exit 1) → fixed `c722e5751` (file-form prebuild detection + strict target-arch verify); first failure's fallback also ran `killWindowsProcesses` (`taskkill /F /IM AionUi.exe`) → user's running app exited 20:35:10→20:39:17 → BUG-173 registered `6f0a47d0b` + fixed `f5860ca55` (no taskkill; locked pack output aborts); interim `nsis2` (HEAD `c722e5751`, exit=0) kept as `pack-out-p950-attempt-c722e5751`; final `nsis3` (HEAD `f5860ca55`, exit=0, 5m17s) afterPack skipped rebuild (`Found existing N-API prebuild (file) ... skipping rebuild` + `Binary verification passed`), packaged `prebuilds/win32-x64.node` (2,021,888 B) passed Electron-as-Node require/DB smoke (SQLite 3.54.1); warnings vs fork.58: `(!)` 10/10, prebuild-install warn 0/2, DEP0190 0/1; installer 218,406,309 B sha256 `e22a62bf…`; verify first failed 1/64 on guessed string `TurnTodoView` (minified away) → `turn-todo-item`/`turn_todo`/`conversation.todo` gave `65 checks, 0 failed`; update-app 22 p950 / 23 p926 / 70 p950-fork11 (old fork.11 `pack-out-p950` renamed, preserved); unpushed AionUi 374 / AionCore 80. |

**Lessons from the fork.54 first run (folded into this revision):**

1. Verify used to run before update-app → the line-22 assertion failed on fork.53; steps 5/6 swapped here.
2. Compiled-crate list must come from the actual AionCore diff, not a fixed `aionui-ai-agent`.
3. Frontend JS chunk file names are not deterministic across builds with identical source (CSS names stay stable); use string counts + CSS hash for regression, treat JS names as info only.
4. `enabled_skills` / `SKILL.md` / `9109ee0` counts wobble ±1~6 on rebuild — info-only.
5. Default run ~45–60s; use `-SkipPrev` / `-SkipStrings` / `-OnlyGit` for lighter checks.
6. Built-in exact counts are version-coupled — sync the script when a release legitimately changes them (or `-LenientStrings`).
7. Doc-ledger wording is usually already written by the development task — step 2 verifies, only fixes gaps; still check「待发」and rewrite it in the placeholder commit (residual 0).
8. Never write a not-yet-integrated fix (e.g. BUG-168 `aionrs 1705cde` not in `Cargo.lock`) as included; keep「待接入 AionCore/后续版本；`<VERSION>` 及更早仍含」and say「本包不含」in CHANGELOG.
9. String array arguments (`-Strings`/`-AsarStrings`/`-AionCoreStrings`) are normalized in-script (comma split, quote/whitespace strip, dedupe); both `@('a','b')` and `"a,b"` / `'a','b'` are valid, including via `pwsh -File`.
10. `-OnlyGit` Summary prints `checks, failed, warned` like the full run (fork.55 gap fixed).
11. Offline cargo git cache can miss a newly bumped dependency tag (fork.58: aionrs `v0.2.19`): cargo exits `101` with `can't checkout ... offline mode`; import the tag from the local clone into the cargo git db, keep `bundle-failN.log`, then rerun — never disable offline or change dependency URLs.
12. N-API prebuilds are often flat files (`prebuilds/<platform>-<arch>.node`, better-sqlite3 13.x), not directories: native-module checks must accept both file and directory forms and verify a target-arch binary (fork.59 `c722e5751`); otherwise afterPack wrongly runs prebuild-install/electron-rebuild.
13. Three fork.59 traps: (a) `echo exit=%ERRORLEVEL%> file` writes an empty file when the code is 0 — redirect before `echo`/parenthesize and verify non-empty `exit=0`; (b) a failed build retry must never `taskkill` the running app (BUG-173, `f5860ca55`) — abort or clean pack output only; (c) resolve `include_dir!` ownership with `grep -rn "include_dir!" AionCore/crates` (fork.59: `aionui-extension`, not `aionui-app`) and clean that crate when assets change.

See `references/checklist.md` for the per-release tick list.
