# Fork Release Checklist

Tick every item. Items marked **必查** are required for every fork release; items marked
**按版本选查** apply only when the release touches that area or when the listed
condition holds. Any unchecked 必查 item blocks delivery.

**Execution order (mandatory):** A pre-flight → B placeholder commit → C AionCore bundle →
D NSIS → **E update-app.cmd → F verify script** → G version-selective checks → H backfill
commit + doc-center. The verify script asserts update-app.cmd line 22 equals this AppDir,
so E must happen before F; backfill commits before the final clean-tree verification.

## A. Pre-flight (必查)

- [ ] AionUi repo: branch `maintain/v2.2.x`, HEAD matches task baseline, `git status --porcelain` empty.
- [ ] AionCore repo: branch `maintain/v2.2.x`, HEAD matches task baseline, working tree clean (frozen).
- [ ] Unpushed counts recorded for both repos (`git rev-list --count origin/maintain/v2.2.x..HEAD`).
- [ ] No residual `cargo` / `rustc` / `makensis` processes; running app processes left untouched.
- [ ] `BUNDLE_DIR` and `PACK_OUT` do not exist; previous pack-out/bundle dirs retained as rollback.
- [ ] Own evidence dir `D:\AionUi\.build\tmp\p<NNNN>\` created for evidence and reusable artifacts; `%TEMP%\p<NNNN>\` is transit only and `%TEMP%\aionui-gate-<repo>\gate-<stamp>.log` is the gate script's native log (copy/record it into the evidence dir). Nothing written into repo/user data/desktop.
- [ ] `aionrs` tag/rev matches the task (fork.58 upgraded to `v0.2.19` = `0640155…`; earlier releases pinned `v0.2.18` = `9109ee0d…`).
- [ ] **Script (MVP-1)**: `pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId <NNNN> -Strict -OutFile "D:\AionUi\.build\tmp\p<NNNN>\collect.md"` → exit 0 and `verdict` != `BLOCK` (blockers: residual compile/build process, update-app chain not guarded, D: < 200 GiB); warnings recorded as-is.
- [ ] **Preflight args (MVP-1)**: `pwsh -NoProfile -File .claude/skills/fork-release/scripts/get-preflight-args.ps1 -Version <VERSION> -TaskId <NNNN> [-TaskAlias "P5-xxxx=<sha>[+<sha>]"]` → `ready=True` (exit 0); commits whose subject only carries a BUG id must be mapped with `-TaskAlias` (one task, several commits joined with `+`); unresolved → exit 3, never guess; the `PreflightScript` path exists.
- [ ] **Preflight args — post-push review (MVP-2)**: after the gate push (`origin/<branch>` == HEAD) pass `-Base <previous baseline sha>` to `get-preflight-args.ps1` (AionCore range becomes `<Base>..HEAD`, `-AionCoreBaseCommits` defaults to it → same COMMAND as pre-push); without `-Base` the derivation yields 0 commits and `ready=False` (exit 3).
- [ ] **Runbook (G6)**: either a filled `design-drafts/fork<N>-runbook.md` exists and is updated as the release proceeds, or the release records「runbook not used」in the prep/report — `references/runbook-template.md` is the command/expected/exit source when used. Precedent: fork.88 had no separate runbook file (prep + task messages carried it).
- [ ] **Review gate (G7)**: every code/tool candidate has an independent review PASS recorded, and the PASS verdict has already been written back to the candidate section / ledgers / manual / MT before the build commit (e.g. P5-1862 PASS → P5-1867 wording backfill). A candidate section still saying「复核进行中」blocks the build.
- [ ] **i18n (G8)**: when the release changes user-facing strings, run `git diff --name-only <base>..HEAD -- '**/i18n-keys.d.ts'` and `git diff --name-only <base>..HEAD -- packages/desktop/src/renderer/services/i18n/locales`; record「0 新键（`i18n-keys.d.ts` 无 diff）」or the new keys in the release section and the report.

## B. Documentation consistency before build (必查, AGENTS #5)

- [ ] `CHANGELOG.md` version-map + entry placeholders created (`<待 <TOPIC> 回填>`), all prior rows intact.
- [ ] `VERSIONING.md` placeholder row + backfill note updated.
- [ ] **核对** `ISSUES.md` / `FEATURES.md` / `bugs/BUG-<n>.md` / `features/<slug>.md` / `MANUAL-TESTS.md`: wording agrees「`<VERSION>` 起包含，`<PREV_VERSION>` 及更早不含」, status matches ledger (开发任务通常已写好；仅在缺漏/矛盾时修正), MT entry exists with `pending` and version column.
- [ ] **回写「待发」措辞**：`ISSUES.md` / `BUGFIXES.md` / `bugs/BUG-<n>.md` / `MANUAL-TESTS.md` 不得残留「待发」「待 <VERSION> 出包」「含本修复的新版本待发」「待 fork.N 出包后验证」；统一为「`<VERSION>` 起包含/可验；`<PREV_VERSION>` 及更早仍含（缺陷类：仍含 BUG-xxx）」，`grep -rn '待发\|待 fork' docs/fork` 残留 0。
- [ ] **未接入功能**：尚未接入 AionCore/未随包的修复（如 BUG-168 aionrs `1705cde`）未写成 `<VERSION>` 已含；保持「待接入 AionCore/后续版本；`<VERSION>` 及更早仍含」，CHANGELOG 注明「本包不含」。
- [ ] No contradictory commit hashes / statuses / known limitations across the five docs.
- [ ] `bun x oxfmt` run on changed docs; `git diff --check` exit 0.
- [ ] Build commit created locally (message `release: build <VERSION>` — measured precedent of fork.83–88, kept although `release` is not in the AGENTS.md type list; no AI signature) and recorded as build-time HEAD; it is committed on the wip branch and then fast-forwarded (ff-only) to `maintain/v2.2.x` before the AionUi gate.

## C. AionCore bundle

- [ ] **必查**: Decide rebuild vs reuse from source diff (`git -C D:\AionUi\AionCore diff --name-only <PREV_CORE_HEAD>..<AIONCORE_HEAD>`).
- [ ] If rebuild (**必查**):
  - [ ] Plain cargo release env: `RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`, `CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`, `CARGO_NET_OFFLINE=true`.
  - [ ] Launched detached (WMI/Start-Process) — agent turn would kill child processes.
  - [ ] **include_dir trap**: locate the embedding crate with `grep -rn "include_dir!" D:\AionUi\AionCore\crates` (fork.59: `aionui-extension/src/skill_service.rs` embeds `builtin-skills`, not `aionui-app`/`aionui-assistant`). When embedded assets changed without that crate's Rust source recompiling, run `cargo clean -p <that-crate> --release` before building and verify via a new unique feature string in `aioncore.exe`; not needed for pure Rust source changes.
  - [ ] `bundle.exit` is non-empty and contains `exit=0`. Write it as `> "%TEMP%\<TOPIC>\bundle.exit" echo exit=%ERRORLEVEL%` or `(echo exit=%ERRORLEVEL%)>...`; never `echo exit=%ERRORLEVEL%> file` (when 0, cmd parses `0>` as handle-0 redirection and writes an empty file). If empty/missing, re-capture the exit code or use a freshness re-run (`bundle-exit.exit=exit=0`) plus `bundle.log` ending in `Finished`, and record the gap.
  - [ ] **Offline cargo git cache (git dependency tag bumps)**: when the AionCore diff bumps a git dep tag (e.g. aionrs `v0.2.18` → `v0.2.19`), confirm `D:\AionUi\.tools\rust\git\db\<repo>-*` has `refs/remotes/origin/tags/<tag>` / the target commit before building; if missing, offline cargo fails `exit=101` (`can't checkout ... offline mode`) → import from the local clone `git -C <db> fetch <local-path> refs/tags/<tag>:refs/remotes/origin/tags/<tag>`, verify the commit, rerun; keep `bundle-failN.log`, record the failure text + import command in report/backfill; never disable offline or change dependency URLs.
  - [ ] Compile log includes the crates derived from the AionCore source diff (`git diff --name-only`) and their downstream re-link. `aionui-ai-agent` is mandatory only when the diff touches it (fork.53: 9 crates incl. `aionui-ai-agent`; fork.54: 7 crates, `aionui-ai-agent` not recompiled); `exit=0`; warning count recorded (compare with previous).
  - [ ] New `aioncore.exe` sha256/size **different** from previous bundle; `--version` → `aioncore 0.2.2`; mtime recorded.
- [ ] If reuse (**必查**): record reused `PREV_BUNDLE_DIR`, sha256/size and `--version`; do not claim a rebuild.
- [ ] `managed-resources` copied from previous bundle (no redownload); `diff -rq` exit 0.
- [ ] String regression vs previous: 5 design assistants (`frontend-design`, `hallmark`, `ux-ui-agent-skills`, `huashu-design`, `unslop`), `sloplint`, `design_lint.py`; old REQ-033 `ContextResetAdvisory`=0 and `AIONUI_TEAM_CONTEXT_ADVISORY`=0.
- [ ] `enabled_skills` / `SKILL.md` / `9109ee0` are **non-regression metrics** — record deltas as info only (±1~6 seen on unchanged assets across fork.52→54 rebuilds).
- [ ] **Script (MVP-2)**: archive → `git -C D:\AionUi\AionCore archive <sha> -o <src.tar>` → `python -I .claude/skills/fork-release/scripts/extract-src.py --tar <src.tar> --dst D:\AionUi\.build\aioncore-src-p<NNNN>` (UTF-8 names kept; refuses an existing dst); file-list diff `cmp-src.py --a <prev-src> --b <new-src>`; `gen-launchers.ps1 -TaskId <NNNN> -ForkShort fork<N> -OutDir <own dir>` writes `bundle.cmd`/`nsis.cmd` and prints the WMI detached-launch templates (run manually); after the bundle run `python -I .claude/skills/fork-release/scripts/probe-core.py --new <new aioncore.exe> --old <prev aioncore.exe> --candidates <core-candidates.json> --out <txt> --json-out <json>` (`new>0 & old==0` = OK; zero-new candidates reported, never silently dropped; exit 3 if a recommended id is not OK).

## D. NSIS package (必查)

- [ ] Env: `AIONUI_BACKEND_LOCAL_BUNDLE_DIR=<BUNDLE_DIR>`, `AIONUI_PACK_OUT_DIR=<PACK_OUT>`, `AIONUI_HUB_SKIP=1`, `AIONUI_BUILD_OUT_DIR=` empty.
- [ ] Launched detached via WMI; PID recorded.
- [ ] `nsis.log` contains `Using local aioncore bundle: <BUNDLE_DIR>` and `Build completed!`; `nsis.exit` = `exit=0`.
- [ ] Wall time, Vite module counts, warning counts (`(!)`, prebuild-install warn, DEP0190) recorded **vs previous log**.
- [ ] No failure hidden/retried; `D:\AionUi\App` untouched.
- [ ] Build/package scripts did **not** `taskkill` running user processes (`AionUi.exe`/`aioncore.exe`/`electron.exe`); locked pack output is cleaned or aborts with an error (BUG-173 / `f5860ca55`), and the running app stayed alive during the build.
- [ ] AfterPack accepted the N-API file-form prebuild (`Found existing N-API prebuild ... skipping rebuild` + `Binary verification passed`); packaged `app.asar.unpacked\node_modules\better-sqlite3\prebuilds\win32-x64.node` exists and passes a minimal `ELECTRON_RUN_AS_NODE=1` require/DB smoke (fork.59 `c722e5751`).
- [ ] Migration file count recorded (`ls crates/aionui-db/migrations/*.sql | wc -l`) vs previous.
- [ ] **Script (MVP-2)**: package strings measured with `python -I .claude/skills/fork-release/scripts/probe-asar.py --new <new app.asar> --old <prev app.asar> --candidates <asar-candidates.json> --out <txt> --json-out <json>` — check the `builtin checks` line (`toolSteps` etc.; `MISMATCH`/`--strict-builtin` exits 3) and the recommended verdict before verify; better-sqlite3 smoke with `.claude/skills/fork-release/scripts/sqlite-smoke.js` (`ELECTRON_RUN_AS_NODE=1` + `Start-Process -Wait`; the db path must NOT exist yet — an existing path is refused exit 2 `SMOKE_REFUSED` and not deleted) → `SMOKE_ROW=...` + `SMOKE_OK`, empty stderr, exit 0.
- [ ] **Script (MVP-3)**: dry-run-first wrapper `pwsh -NoProfile -File .claude/skills/fork-release/scripts/smoke.ps1 -PackOut "<PACK_OUT>" -WorkDir "<own dir>\smoke"` (dry-run: validates + prints the Start-Process command, launches nothing) → same with `-Run`; require `RESULT: PASS` (`SMOKE_EXIT=0`, `SMOKE_ROW={"v":"ok"} SQLITE_VERSION=...`, `SMOKE_OK`, `stderr_bytes=0`, `db_removed=True`); exit 2 without launching on any precondition failure (`-PackOut` with a `win-unpacked` segment, missing exe/module/js, `-WorkDir` invalid, existing db `SMOKE_DB_EXISTS` — never deleted); `-Run` sets + reads back `ELECTRON_RUN_AS_NODE=1` and restores it in `finally`; keep paths space-free.

## E. update-app.cmd (必查 — before verify)

- [ ] **Script (MVP-1)**: `pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "<PACK_OUT>" -TaskId <NNNN> -Sim` (dry-run first) → then `-Apply -Sim`; require `sims_all_pass=True` (5/5: S0 before control, S1 normal → new dir once built, S2 new missing → previous, S3 → next rollback, S4 → next), backup kept (`-BackupDir`, e.g. `<own dir>\backup\update-app.cmd.before`; the script default is `%TEMP%\p<NNNN>\update-app.cmd.before`), before/after sha256 recorded. The script refuses CRLF/BOM or any unguarded `set "PACKSRC=` line from line 23 on.
- [ ] `-NewPackOut` is the pack-out **ROOT** (e.g. `D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>`); the script appends `\win-unpacked` itself — a value whose path has a `win-unpacked` segment anywhere (last or nested, e.g. `...\win-unpacked` or `...\win-unpacked\sub`; segments are normalized by trimming trailing dots/spaces first, so `win-unpacked.` is refused too) is refused (exit 1); it would otherwise produce `...\win-unpacked\win-unpacked` or nest the new dir under a `win-unpacked` dir.
- [ ] **Never insert** a new line above the old unconditional line 22 (BUG-215, fork.82: verify 149/0/0 PASS yet the double-click still installed fork.81); every line from line 23 on that sets `PACKSRC` carries the `if not exist "%PACKSRC%\AionUi.exe" ` prefix.
- [ ] Line 22 `PACKSRC` → new `<PACK_OUT>\win-unpacked`.
- [ ] Line 23 fallback → previous `<PREV_PACK_OUT>\win-unpacked`.
- [ ] Line 24+ shows older pack-out dirs shifted down, none removed.
- [ ] File encoding/line endings preserved; `D:\AionUi\App` not referenced as copy target and not modified.
- [ ] Script verification (`verify-fork-pack.ps1`) later confirms lines 22–25.
- [ ] (P5-951) `update-app.cmd` appends `D:\AionUi\update-app.log` (header with time/selected PACKSRC/source+target FileVersion, step results, robocopy full output + exit code, after-copy FileVersion, error/STATUS, final `Log:` line); edits verified only in a `%TEMP%` copy with paths rewritten and `taskkill`/`Start-Process`/`Get-Process` neutralized — never run the real script while AionUi is running.

## F. Package verification (`scripts/verify-fork-pack.ps1`, 必查 — after E)

- [ ] Run after E: `pwsh -NoProfile -File scripts/verify-fork-pack.ps1 -PackPath <exe> -BundlePath <bundle> -PrevPackOut <prev pack-out>`; default full run ~45–60s.
- [ ] Installer size + sha256 recorded; latest.yml `version` matches and sha512 equals installer SHA512 base64.
- [ ] `win-unpacked\AionUi.exe` FileVersion / ProductVersion / FileDescription recorded.
- [ ] asar root `package.json` `version`/`main` matches.
- [ ] Bundled `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256/size equals bundle dir; `--version` matches.
- [ ] Script exit code 0; output archived in report/backfill.
- [ ] New release strings included via `-Strings` (asar OR aioncore), `-AsarStrings`, `-AionCoreStrings` when built-in defaults miss them; array `@('a','b')` and comma string `"a,b"` / `'a','b'` are normalized identically (split, trim, strip quotes, drop empty, dedupe) — in-session `& .\scripts\verify-fork-pack.ps1 ... -AsarStrings @('a','b')` avoids quoting pitfalls.
- [ ] **Cross-process args (fork.82)**: when invoking via `pwsh -NoProfile -File` from another shell, pass `-AsarStrings` / `-AionCoreStrings` as one comma-joined string (`$asarStr = ($asar -join ',')`) and assert item count / dedupe count / no ASCII comma first — a `string[]` splatted to child `pwsh` is split into positional args (`verify-fork-pack.ps1: 找不到接受自变量 'subagent_count' 的位置参数。`).
- [ ] **Script (MVP-2)**: derive the string args from the candidates JSON + probe results with `pwsh -NoProfile -File .claude/skills/fork-release/scripts/gen-verify-args.ps1 -AsarCandidates <json> -CoreCandidates <json> -ProbeAsarJson <json> -ProbeCoreJson <json> -PackPath <exe> -BundlePath <bundle> -PrevPackOut <prev> -AionCoreCommit <sha> -WrapperOut <dir>\verify-run.ps1 -LogFile <dir>\verify.log -OutFile <dir>\verify-args.txt`: asserts counts / duplicates / no ASCII comma / probe OK (recommended ids only when `new>0 & old==0`); the wrapper embeds the arrays and runs `verify-fork-pack.ps1` (`-SkipRepoClean` emitted by default, `-KeepRepoClean` to omit).
- [ ] Built-in exact counts are **release-coupled**: when a release legitimately changes `sessionDisplayMode` / `contextWindow` / key counts, update the default list in the script (and SKILL reference) or record use of `-LenientStrings`; never silently ignore a red result.
- [ ] Optional lighter checks (default remains full): `-SkipPrev` (no previous-pack scan), `-SkipStrings` (skip string counts), `-OnlyGit` (repos only, no PackPath needed), `-LenientStrings` (string failures → WARN), `-AionCoreCommit <sha>` (replace the AionCore clean check with a build-commit-exists check when the AionCore worktree is concurrently dirty), `-SkipAionCoreClean` (skip only the AionCore clean check); every Summary (including `-OnlyGit`) prints `checks, failed, warned`.

## G. Version-selective checks (按版本选查)

- [ ] No regression in existing UI folds: `teammate-fold-toggle`=1, `teammate-fold-body`=1（fork.62 起 vite 8/rolldown 产物；fork.61 及更早为 2）, `teammate-fold-toolbar`=1, `teammate-fold-all`=1, `teammate-fold`=3.
- [ ] Turn ledger/tail strings: `turn-activity-tail`∈{1,2}（行数容忍 1–2，逐字出现 8/8 稳定；fork.63–66 实测 1/2/1/2）, `turn-activity-truncated-chip`=1, `truncatedTail`=27, `turn-activity-row-toggle`=1, `data-scroll-mode`=1, `turn-activities`=3.
- [ ] Settings/display: `sessionDisplayMode`=80, `TurnActivity`=3, `toolSteps`=33, `查看步骤`=3, `停止任务`=3, `后台任务`=3（fork.62 起 vite 8/rolldown 产物；fork.61 及更早为 146/46/2/2/3）.
- [ ] Encoding/channel: `unsupportedEncoding`=27, `saveUnmappable`=27, `AIONUI_CHANNEL_SEND`=1, `UNSUPPORTED_ENCODING`=1, `ENCODING_UNMAPPABLE`=1 (asar); `AIONUI_CHANNEL_SEND`=5, `channel-file-send`=4, `im/v1/files`=1 (aioncore).
- [ ] REQ-033 absent: `ContextResetAdvisory`=0, `AIONUI_TEAM_CONTEXT_ADVISORY`=0 (both asar & aioncore).
- [ ] BUG-166 CSS (when `MessageList-*.css` contains `._tf*_`): all three `._tfShell_` / `._tfToggle_` / `._tfBody_` rules contain `box-sizing:border-box` (3/3); CSS file name/hash unchanged vs previous when no CSS edits.
- [ ] REQ-041 / context window (when release includes it): `contextWindow`=174, `contextWindowPlaceholder/Tip/Range/ClearUnsupported`=40 each (fork.52 baseline: 174→30, new keys 0; fork.62 vite 8/rolldown 实测 109 / 27 each，仅 `gt0` 断言).
- [ ] REQ-040 design assistants (when present): 5 assistant counts 32/247/419/519/69, `sloplint`=64, `design_lint.py`=49; non-stable `enabled_skills` / `SKILL.md` / `9109ee0` deltas noted as info only.
- [ ] REQ-038 / REQ-039 / other earlier features: compare key counts against previous asar/exe and explain every change.
- [ ] **Frontend asset names**: JS chunk file names (`MessageList-*.js`, `index-*.js`) are **not deterministic** — fork.54 changed them with zero AionUi source change while all CSS names stayed identical. Treat JS names as info only; regression verdict comes from string counts + CSS hash.
- [ ] If new binary differs only by a rebuild with no unique embedded string: evidence = sha/size delta + change-set-derived `Compiling <crate>` log lines; state it explicitly.
- [ ] **未接入功能不写成已含**：尚未接入 AionCore/未随包的修复（如 BUG-168 aionrs `1705cde` 仍钉 `Cargo.lock` v0.2.18）不得写成 `<VERSION>` 已含；保持「待接入 AionCore/后续版本；`<VERSION>` 及更早仍含」，CHANGELOG 与报告注明本包不含。

## H. Backfill, archive, report (必查)

- [ ] CHANGELOG/VERSIONING placeholders fully replaced (search `<待 <TOPIC>` returns 0).
- [ ] Backfill includes actual fingerprints, cargo/NSIS timings, warning comparison, verification summary, update-app lines, unpushed before/after, migration count.
- [ ] **Script (MVP-2)**: `python -I .claude/skills/fork-release/scripts/inventory.py --root D:\AionUi\AionUi\docs\fork` (read-only placeholder inventory) → `python -I .claude/skills/fork-release/scripts/backfill.py --docs D:\AionUi\AionUi\docs\fork --map <mapping.json> --backup-dir <own dir>\before_docs` dry-run → `--apply --backup-dir <own dir>\before_docs` (`--backup-dir` is REQUIRED with `--apply` and must not be inside docs; `--docs`/`--backup-dir` must be local drive-letter paths — a UNC/network/device/extended-length value in any mixed-slash or leading-whitespace form (leading `\\` or `//`, `\/`, `/\`, blanks/tab + UNC; a whitespace-only `--backup-dir` is rejected as blank) is rejected (exit 2); relative local paths stay allowed and resolve against cwd; local paths are resolved with `os.path.realpath` (junctions/symlinks/existing 8.3 short names) and compared with `os.path.normcase`; a `realpath` result that still starts with `\\` (resolves to UNC/network) and a `realpath` `OSError` are both refused fail-closed (exit 2); backs up all scanned `.md` first; nothing written on any count mismatch / residual token; invalid rules — empty/non-string `find`, non-string `replace`, invalid `count` — exit 2 before any write; the mapping JSON carries every release value).
- [ ] `bun x oxfmt` + `git diff --check`; backfill commit local only, message `docs(release): backfill <VERSION> release record (<PACK_TASK>)`, no AI signature.
- [ ] `verify-fork-pack.ps1` re-run after backfill (`-OnlyGit` minimum, full recommended) shows clean repos and expected unpushed counts.
- [ ] doc-center report written (conclusion / evidence / unverified + assumptions + 与你描述有出入 if any), explicit `git add`, Chinese commit, no AI signature, pushed to local Gitea.
- [ ] Memory index line appended with topic + conclusion + doc-center path.
- [ ] Lead report sent with fixed first line + all fingerprints + unverified items + skill/script gaps found.
- [ ] **Templates (MVP-3)**: `prep` / `runbook` / `report` / `notice` follow `references/*-template.md` (fill every `<PLACEHOLDER>`, keep the header comment and the report's fixed first line; templates carry zero fork/version-specific values); doc-center report uses `references/report-template.md` (frontmatter `title/date/area/summary`), notice draft uses `references/notice-template.md` (AGENTS #19; `update-app.cmd` inline code, no fenced block; Lead verifies before sending).
- [ ] No push to GitHub, no `just push`, no tag unless milestone explicitly declared.

## I. First-run acceptance (only the first release on the new toolchain: fork.84)

- [ ] **Scorecard (MVP-3)**: fill `references/first-run-acceptance.md` (K1–K6: definition, baseline, target, measured value, evidence, verdict) as the release proceeds; stage 8 writes the verdict into the report §② row「首跑验收（仅 fork.84 首版）」and runbook G8; scorecard + evidence are archived with the doc-center report, never into `docs/fork` ledgers.
- [ ] K1 new one-off executable scripts under `<WORK_DIR>` ≤3 (only data/rule JSON may be new files; repo scripts, script-generated files — `bundle.cmd`/`nsis.cmd`, `verify-run*.ps1`, `sim-*.cmd` — data JSON and evidence are not counted); record the source-classification table.
- [ ] K2 actual preflight command line == `get-preflight-args.ps1` `COMMAND:` (only `-OutFile` differs), for #1 and #2; `ready=True`.
- [ ] K3 update-app only via `rewrite-update-app.ps1` with `sims (all_pass=True)` 5/5 and `APPLIED backup=…`.
- [ ] K4 verify first run exit 0 (`0 failed, 0 warned`, `RESULT: PASS`, `VERIFY_EXIT=0`) with no re-run.
- [ ] K5 backfill residual 0 (`RESULT: APPLIED`, residual 0, `inventory.py` 0 tokens, grep 0).
- [ ] K6 primary metric: hand-written one-off scripts (baseline fork.82 ≥15 per design.md §1.4 — statistical value, originals lost) → ≤3 (≥50% ⇔ ≤7); secondary metric: prep + runbook bytes recorded as-is (fork.82 68.9 KB); any miss is escalated to Lead, the definition is never changed.
