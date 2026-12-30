# fork-release scripts (MVP-1 + MVP-2 + MVP-3 smoke wrapper)

Helper scripts for the `fork-release` skill (MVP-1: state / preflight args / update-app / preflight check; MVP-2: the
pack-time tooling that was previously hand-built in `%TEMP%` for every release — probes, verify args, inventory,
backfill, archive helpers, launchers, smoke; MVP-3: the dry-run-first `smoke.ps1` wrapper around `sqlite-smoke.js`). They only **collect / derive / validate / generate** — they never replace
the manual gates in `SKILL.md` (user announces the milestone, Lead dispatches gates and the pack, the release owner
applies and reports). Every script is **read-only or dry-run by default** (writes happen only with an explicit switch
or `-OutFile`/`--out`), and none of them touches `D:\AionUi\App`, runs `update-app.cmd` itself, starts a build, kills
processes, or pushes.

No script contains fork/version-specific strings: release-specific data (candidate strings, backfill mapping, paths)
is passed in via JSON / parameters. `scripts/examples/` holds the **fork.83 (P5-1630) sample inputs** used for replay
checks (`examples/fork83-asar-candidates.json`, `examples/fork83-core-candidates.json`,
`examples/fork83-backfill-map.json`).

| Script                      | When (SKILL step)                                     | Mode                                                                                                                                          | Key parameters                                                                                                                                                                                                                                                                                  | Exit codes                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collect-release-state.ps1` | Before a gate or a pack (step 1)                      | read-only (writes only `-OutFile`)                                                                                                            | `-TaskId <NNNN>`, `-Strict`, `-Json`, `-SkipNet`                                                                                                                                                                                                                                                | 0 ok; 2 blockers with `-Strict` (residual compile process, unguarded/missing update-app chain, D: < 200 GiB)                                                                                                                                                                                                                                                                       |
| `get-preflight-args.ps1`    | Before preflight #1/#2 (steps 3, 7); post-push review | read-only (writes only `-OutFile`)                                                                                                            | `-Version 2.2.2-fork.N`, `-TaskId <NNNN>`, `-TaskAlias "P5-xxxx=<sha>[+<sha>]"`, `-AionUiCommit <sha>`, `-Base <sha>` (post-push mode), `-AionrsTag`, `-AionrsAncestors <shas>`, `-AionCoreBaseCommits <shas>`, `-AionrsTasks`, `-PreflightScript <path>`, `-Json`                              | 0 ready; 3 unresolved commits/tasks/ancestors/base (never guesses)                                                                                                                                                                                                                                                                                                                 |
| `preflight-check.ps1`       | Preflight #1/#2 (steps 3, 7)                          | read-only (writes only `-OutFile`)                                                                                                            | `-ExpectedVersion 2.2.2-fork.N`, `-ForkShort fork<N>`, `-TaskId P5-xxxx`, `-AionrsTag <tag>`, `-AionrsAncestors "sha,..."`, `-AionCoreBaseCommits "sha,..."`, `-AionUiCommit`, `-AionCoreCommits`, `-AionCoreTasks`, `-AionrsCommits`, `-PlaceholderPattern`, `-PackTaskId`, `-Root`, `-TbdTag` | 0 all PASS; 1 any FAIL; 2 missing mandatory parameters (no OutFile written)                                                                                                                                                                                                                                                                                                        |
| `rewrite-update-app.ps1`    | Step 5 (update-app, before verify)                    | dry-run; writes only with `-Apply`                                                                                                            | `-NewPackOut <pack-out ROOT>`, `-TaskId <NNNN>`, `-Sim`, `-Apply`, `-Json`                                                                                                                                                                                                                      | 0 ok; 1 validation error (incl. `-NewPackOut ...\win-unpacked` refused); 4 `-Sim` failed                                                                                                                                                                                                                                                                                           |
| `extract-src.py`            | Step 4 archive (after `git archive`)                  | writes only the new `--dst` dir (refuses an existing dst)                                                                                     | `--tar <src.tar> --dst <aioncore-src-p<NNNN>> [--show <relpath>]`                                                                                                                                                                                                                               | 0 ok; 2 input error (missing tar / dst exists)                                                                                                                                                                                                                                                                                                                                     |
| `cmp-src.py`                | Step 4 archive check                                  | read-only                                                                                                                                     | `--a <prev-src-dir> --b <new-src-dir>`                                                                                                                                                                                                                                                          | 0 ok; 2 input error                                                                                                                                                                                                                                                                                                                                                                |
| `cmp-dir.py`                | Step 4 bundle check (managed-resources)               | read-only                                                                                                                                     | `<dirA> <dirB>`                                                                                                                                                                                                                                                                                 | 0 ok (IDENTICAL=True/False is printed); 2 input error                                                                                                                                                                                                                                                                                                                              |
| `gen-launchers.ps1`         | Step 4 bundle / NSIS prep                             | writes only `bundle.cmd` / `nsis.cmd` into `-OutDir`                                                                                          | `-TaskId <NNNN> -ForkShort fork<N> [-Root D:\AionUi] [-OutDir] [-AionCoreSrcDir] [-BundleDir] [-PackOutDir] [-AionUiDir] [-ProxyUrl] [-NodeDir] [-BunDir] [-WinGetLinksDir] [-Force]`                                                                                                           | 0 ok; 1 refused (existing file differs, use `-Force`); 2 bad arguments; all path/variable values in the generated commands are quoted (`set "X=..."`, `cd /d "..."`)                                                                                                                                                                                                               |
| `probe-core.py`             | Step 4 probe C (bundle done, before NSIS)             | read-only (writes only `--out` / `--json-out`)                                                                                                | `--new <aioncore.exe> --old <prev.exe> --candidates <core-candidates.json> [--out <txt>] [--json-out <json>]`                                                                                                                                                                                   | 0 ok; 2 input error; 3 recommended id not OK (zero-new / prev>0 / ASCII comma); stdout forced UTF-8 (errors=replace), `--out`/`--json-out` written before printing; regression zero hits are info only                                                                                                                                                                             |
| `probe-asar.py`             | Step 5 asar probe (after NSIS)                        | read-only (writes only `--out` / `--json-out`)                                                                                                | `--new <app.asar> --old <prev.asar> --candidates <asar-candidates.json> [--out <txt>] [--json-out <json>] [--strict-builtin]`                                                                                                                                                                   | 0 ok; 2 input error; 3 recommended id not OK (or builtin mismatch with `-strict-builtin`); stdout forced UTF-8, `--out`/`--json-out` written before printing; the `toolSteps` display line uses the builtin entry's own expected value                                                                                                                                             |
| `gen-verify-args.ps1`       | Step 5/7 before verify (first run / post)             | read-only (writes only `-OutFile` / `-WrapperOut`)                                                                                            | `-AsarCandidates <json> -CoreCandidates <json> [-ProbeAsarJson] [-ProbeCoreJson] [-PackPath -BundlePath -PrevPackOut -AionCoreCommit] [-KeepRepoClean] [-WrapperOut <verify-run.ps1>] [-LogFile] [-OutFile] [-Json]`                                                                            | 0 ok; 1 validation error (unknown id, duplicate, ASCII comma, probe not OK, incomplete verify args)                                                                                                                                                                                                                                                                                |
| `sqlite-smoke.js`           | Step 6 smoke (packaged better-sqlite3)                | read-only w.r.t. the package (creates + removes only the db file it created)                                                                  | `node`-style args: `<this.js> <better-sqlite3 module dir> <db path>` — the db path must NOT exist yet; run via `AionUi.exe` with `ELECTRON_RUN_AS_NODE=1` + `Start-Process -Wait` (see file header)                                                                                             | 0 with `SMOKE_ROW={"v":"ok"} SQLITE_VERSION=...` + `SMOKE_OK`, empty stderr; 2 refused: db path already exists (`SMOKE_REFUSED`, file NOT deleted)                                                                                                                                                                                                                                 |
| `smoke.ps1`                 | Step 6 smoke (dry-run first, then `-Run`)             | **dry-run by default**; `-Run` launches the packaged `AionUi.exe` as Node (`ELECTRON_RUN_AS_NODE=1`: set + read back + restored in `finally`) | `-PackOut <pack-out ROOT> -WorkDir <evidence dir> [-DbName smoke.db] [-Run] [-Json]` (`-PackOut` with a `win-unpacked` segment is refused; the wrapper appends `\win-unpacked` itself; the db path must NOT exist; `-WorkDir` must be a directory path — created only with `-Run`)              | 0 dry-run ok / run passed (`SMOKE_EXIT=0`, `SMOKE_ROW={"v":"ok"} SQLITE_VERSION=...`, `SMOKE_OK`, `stderr_bytes=0`, `db_removed=True` → `RESULT: PASS`); 1 run assertion/launch failure (`RESULT: FAIL (...)`); 2 precondition error (bad/missing `-PackOut`/`-WorkDir`/`-DbName`, missing exe/module/js, db already exists `SMOKE_DB_EXISTS` — nothing launched, nothing deleted) |
| `inventory.py`              | Step 6 backfill prep (before editing docs)            | read-only (writes only `--out`)                                                                                                               | `--root <docs/fork> [--token "待回填（"] [--extra-token <literal>]... [--extra-scope fork.] [--out <txt>]`                                                                                                                                                                                      | 0 ok; 2 input error; stdout forced UTF-8 (errors=replace), `--out` written before printing                                                                                                                                                                                                                                                                                         |
| `backfill.py`               | Step 6 backfill                                       | dry-run by default; `--apply` backs up then writes                                                                                            | `--docs <docs/fork> --map <mapping.json> --backup-dir <dir> [--apply]` (`--backup-dir` is REQUIRED with `--apply` and must not be inside `--docs`)                                                                                                                                              | 0 ok (dry-run OK / APPLIED); 1 validation failed (nothing written); 2 usage/input error: invalid rule (empty/non-string `find`, non-string `replace`, invalid `count`), missing/inside backup dir — nothing written                                                                                                                                                                |

## Templates (`references/`)

MVP-3 document templates live in `references/` (no fork-specific values; fill every `<PLACEHOLDER>`; keep the header comment, and the report's fixed first line): `references/prep-template.md` (pre-announcement prep), `references/runbook-template.md` (per-release runbook: stage table, per-step commands with expected output / exit codes, preflight ×2, Go/No-Go G1–G8), `references/report-template.md` (delivery report + doc-center archive), `references/notice-template.md` (rule-19 release notice draft), `references/first-run-acceptance.md` (fork.84 first-run scorecard K1–K6). Generic tick list: `references/checklist.md`.

## Examples

```powershell
# 1) state snapshot (no blockers expected before a gate/pack)
pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId <NNNN> -Strict -OutFile "$env:TEMP\p<NNNN>\collect.md"

# 2) derive preflight args; map BUG-only commits with -TaskAlias (task=sha[+sha])
#    COMMAND defaults to the in-repo scripts/preflight-check.ps1 and includes all mandatory parameters
#    (-AionrsAncestors = <prevTag>..<AionrsTag>, -AionCoreBaseCommits = origin/<Branch> short sha; both overridable)
pwsh -NoProfile -File .claude/skills/fork-release/scripts/get-preflight-args.ps1 `
  -Version 2.2.2-fork.<NN> -TaskId <NNNN> -TaskAlias "P5-1623=d6ec24e6,P5-1626=09d24ec6+72214b88" `
  -OutFile "$env:TEMP\p<NNNN>\preflight-args.txt"

# 2b) post-push review mode (origin/<Branch> == HEAD after the gate push): pass -Base <previous baseline sha>
#     e.g. -Base 087f4e04 -> AionCore range becomes 087f4e04..HEAD, AionCoreBaseCommits = 087f4e04, ready=True
pwsh -NoProfile -File .claude/skills/fork-release/scripts/get-preflight-args.ps1 `
  -Version 2.2.2-fork.<NN> -TaskId <NNNN> -Base <prev-baseline-sha> -TaskAlias "P5-1623=d6ec24e6,P5-1626=09d24ec6+72214b88" `
  -OutFile "$env:TEMP\p<NNNN>\preflight-args-post.txt"

# 3) rewrite update-app.cmd: -NewPackOut is the pack-out ROOT (the script appends \win-unpacked itself);
#    dry-run first, then apply, then static rollback simulations
pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -TaskId <NNNN> -Sim
pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -TaskId <NNNN> -Apply -Sim

# 4) parameterized preflight check (fork-agnostic: fork constants come from parameters)
pwsh -NoProfile -File .claude/skills/fork-release/scripts/preflight-check.ps1 `
  -ExpectedVersion 2.2.2-fork.<NN> -ForkShort fork<NN> -TaskId P5-<xxxx> `
  -AionrsTag <tag> -AionrsAncestors "<sha1>,<sha2>,<sha3>" -AionCoreBaseCommits "<prev-tip-sha>" `
  -PackTaskId <NNNN> -AionUiCommit <sha> -AionCoreCommits "<sha1>,<sha2>" -AionCoreTasks "P5-xxx,P5-yyy" `
  -PlaceholderPattern "待回填（" -OutFile "$env:TEMP\p<NNNN>\preflight.out.txt"

# 5) MVP-2 pack tooling (scripts live in the skill; work/evidence dirs should be a persistent own dir,
#    e.g. D:\AionUi\.build\tmp\p<NNNN>\ — never rely on %TEMP% for reusable artifacts)
$S = '.claude/skills/fork-release/scripts'; $W = 'D:\AionUi\.build\tmp\p<NNNN>'

# 5a) archive: git archive <sha> -> extract (Python tarfile keeps UTF-8 names; refuses an existing dst) -> compare
git -C D:\AionUi\AionCore archive <sha> -o "$W\src.tar"
python -I $S\extract-src.py --tar "$W\src.tar" --dst "D:\AionUi\.build\aioncore-src-p<NNNN>" --show <relpath>
python -I $S\cmp-src.py --a D:\AionUi\.build\aioncore-src-p<prev> --b D:\AionUi\.build\aioncore-src-p<NNNN>
python -I $S\cmp-dir.py D:\AionUi\.build\aioncore-bundle-p<prev>\managed-resources D:\AionUi\.build\aioncore-bundle-p<NNNN>\managed-resources

# 5b) launchers: generate bundle.cmd / nsis.cmd (parameterized) and print the WMI detached-launch templates
pwsh -NoProfile -File $S\gen-launchers.ps1 -TaskId <NNNN> -ForkShort fork<NN> -OutDir $W

# 5c) probes (candidate JSON = regression + groups + info + recommended; no fork strings in the scripts)
python -I $S\probe-core.py --new D:\AionUi\.build\aioncore-bundle-p<NNNN>\aioncore.exe --old D:\AionUi\.build\aioncore-bundle-p<prev>\aioncore.exe --candidates "$S\examples\fork83-core-candidates.json" --out "$W\probe-core.out" --json-out "$W\probe-core.json"
python -I $S\probe-asar.py --new "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\win-unpacked\resources\app.asar" --old "D:\AionUi\.build\pack-out-p<prev>-fork<prev>\win-unpacked\resources\app.asar" --candidates "$S\examples\fork83-asar-candidates.json" --out "$W\probe-asar.out" --json-out "$W\probe-asar.json"

# 5d) verify args from the finalized candidates + probe results (asserts counts / duplicates / no ASCII comma / probe OK);
#     -WrapperOut writes a runnable verify-run.ps1 wrapper
pwsh -NoProfile -File $S\gen-verify-args.ps1 -AsarCandidates "$S\examples\fork83-asar-candidates.json" -CoreCandidates "$S\examples\fork83-core-candidates.json" `
  -ProbeAsarJson "$W\probe-asar.json" -ProbeCoreJson "$W\probe-core.json" `
  -PackPath "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\AionUi-2.2.2-fork.<NN>-win-x64.exe" -BundlePath "D:\AionUi\.build\aioncore-bundle-p<NNNN>" `
  -PrevPackOut "D:\AionUi\.build\pack-out-p<prev>-fork<prev>" -AionCoreCommit <sha> `
  -WrapperOut "$W\verify-run.ps1" -LogFile "$W\evidence\verify.log" -OutFile "$W\verify-args.txt"
pwsh -NoProfile -File "$W\verify-run.ps1"    # runs verify-fork-pack.ps1 with the generated string args

# 5e) smoke (packaged better-sqlite3): wrapper dry-run first, then -Run — the db path must NOT exist yet
#     (an existing path is refused exit 2 SMOKE_DB_EXISTS, nothing launched, nothing deleted); -WorkDir is the evidence dir
pwsh -NoProfile -File $S\smoke.ps1 -PackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -WorkDir "$W\smoke"
pwsh -NoProfile -File $S\smoke.ps1 -PackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -WorkDir "$W\smoke" -Run
#     underlying sqlite-smoke.js invocation (what the wrapper runs; kept for reference / manual fallback):
#     $po = 'D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\win-unpacked'; $env:ELECTRON_RUN_AS_NODE = '1'
#     $p = Start-Process -FilePath "$po\AionUi.exe" -Wait -PassThru -NoNewWindow -ArgumentList @("$PWD\$S\sqlite-smoke.js", "$po\resources\app.asar.unpacked\node_modules\better-sqlite3", "$W\smoke.db") -RedirectStandardOutput "$W\smoke.out" -RedirectStandardError "$W\smoke.err"
#     Remove-Item Env:ELECTRON_RUN_AS_NODE

# 5f) backfill: inventory (read-only) -> mapping JSON -> backfill dry-run -> --apply -> oxfmt / git diff --check
python -I $S\inventory.py --root D:\AionUi\AionUi\docs\fork --out "$W\inventory.txt"
python -I $S\backfill.py --docs D:\AionUi\AionUi\docs\fork --map "$S\examples\fork83-backfill-map.json" --backup-dir "$W\before_docs"
python -I $S\backfill.py --docs D:\AionUi\AionUi\docs\fork --map "$S\examples\fork83-backfill-map.json" --backup-dir "$W\before_docs" --apply
```

## Input JSON formats (see `scripts/examples/`)

- **Candidates JSON** (`probe-core.py` / `probe-asar.py` / `gen-verify-args.ps1`): `{ "regression": ["...", ...],
  "groups": [ {"name": "...", "items": [ {"id": "Y16", "s": "..."}, ... ]}, ... ], "info": [ {"id": "I1", "s": "..."} ],
  "recommended": ["Y16", ...] }`; asar candidates also carry `"builtin": [ {"s": "...", "req": "gt0"|"eq"|"range",
  "n"|"min"/"max"}, ... ]`. `recommended` lists the ids (in order) that make up the release table; a recommended item
  only passes when `new_line > 0` and `old_line == 0` (and it contains no ASCII comma). The verify string list is
  `regression` (file order) + `recommended` (that order).
- **Mapping JSON** (`backfill.py`): `{ "rules": [ {"find": "...", "replace": "...", "count": 6}, {"find": "...",
  "replace": "..."} ], "residual": ["待回填", ...] }`. `count` (optional) is the exact expected total hit count; a rule
  without `count` must hit at least once. The run fails (nothing written) on any count mismatch or any residual token.
  The mapping holds the release-specific values; `backfill.py` itself holds none.
- **`-Base <sha>` (get-preflight-args.ps1)**: after the gate push, `origin/<Branch>..HEAD` is empty, so the default
  derivation yields 0 commits and `ready=False` (exit 3). Pass `-Base <previous baseline sha>` to derive the AionCore
  commits/tasks from `<Base>..HEAD` and default `-AionCoreBaseCommits` to that sha — with the fork.83 state
  (`-Base 087f4e04`) the emitted COMMAND is byte-identical to the pre-push one (verified, see the P5-1666 report).

## Safety notes

- `rewrite-update-app.ps1` refuses CRLF/BOM files, a line22 that is not `set "PACKSRC=..."`, any line from line23 on
  that contains `set "PACKSRC=` without the `if not exist "%PACKSRC%\AionUi.exe" ` prefix (BUG-215 guard), and a
  `-NewPackOut` whose path has a `win-unpacked` segment anywhere (last or nested, any slash style or case:
  `win-unpacked`, `...\win-unpacked`, `D:/.../win-unpacked`, `...\win-unpacked\sub`, `win-unpacked.`; pass the pack-out ROOT — the script
  appends `\win-unpacked` itself). Each segment is normalized by trimming trailing dots/spaces before the comparison
  (Windows ignores them in a path segment), so `win-unpacked.`, `win-unpacked..`, `win-unpacked ` are refused too. It replaces line22 and inserts the old
  line22 as guarded line23, asserts every other line is byte-identical, backs up to
  `%TEMP%\p<TaskId>\update-app.cmd.before` (refuses to overwrite an existing backup) and re-reads the written file to
  confirm the sha256.
- `-Sim` writes only `sim-*.cmd` under `-SimDir` (default `%TEMP%\p<TaskId>\sim`); the sim files contain only
  `@echo off`, `setlocal`, the rollback chain lines and `echo PACKSRC=%PACKSRC%` — no kill/copy/start. The five cases:
  S1 normal, S2 new pack missing, S3 new + previous missing, S4 three missing, S0 before-file control.
- `preflight-check.ps1` is the parameterized version of the fork.N preflight check (same A/B/C/D rows and semantics as
  the hand-patched fork.83 script): every fork-specific constant is a parameter (`-ExpectedVersion`, `-ForkShort`,
  `-AionrsTag`, `-AionrsAncestors`, `-AionCoreBaseCommits`); missing mandatory parameters exit 2 without writing
  `-OutFile`. It is strictly read-only (git queries, file reads, `Get-PSDrive`, `Test-NetConnection`,
  `Get-Process`/`Get-CimInstance`) and writes only `-OutFile`. `-TbdTag` defaults to the `fork.NN` segment of
  `-ExpectedVersion`; unset optional inputs still produce `FAIL` + `待填（fork.NN）` notes.
- `get-preflight-args.ps1` emits `COMMAND` for the in-repo `scripts/preflight-check.ps1` by default (`-PreflightScript`
  overrides) with every mandatory parameter: `-ExpectedVersion`/`-ForkShort` from `-Version`, `-AionrsAncestors` =
  commits `<prevTag>..<AionrsTag>` (`prevTag` = `git describe --tags --abbrev=0 <AionrsTag>^`; 1..4 entries = A3..A6),
  `-AionCoreBaseCommits` = short sha of `origin/<Branch>` (or `-Base`); both can be overridden on the command line.
  Underivable (no tag / no prev tag, 0 or >4 commits, unresolved origin/base) → `ready=False` + exit 3 instead of a
  command with missing parameters. `-Base <sha>` = post-push review mode (see above).
- `probe-core.py` / `probe-asar.py` are read-only line counters (verify semantics: split on `\n`, a line matches when
  it contains the literal). They exit 3 when a `recommended` id is not OK (zero-new, prev>0, or contains an ASCII
  comma), so an unverified candidate can never be finalized silently; a newLine=0 candidate is reported as `ZERO`
  but is not deleted from the evidence. `probe-asar.py --strict-builtin` also exits 3 on a builtin mismatch
  (`toolSteps` etc.); by default builtin mismatches are printed (`MISMATCH`). Regression zero hits are printed as
  info only (they do not change the exit code). All Python helpers force UTF-8 stdout/stderr
  (`sys.stdout.reconfigure(encoding='utf-8', errors='replace')`) so redirected/piped runs on a GBK console never
  crash, and `--out`/`--json-out` are written before anything is printed.
- `gen-verify-args.ps1` never runs verify: it prints the counts / comma-joined strings / `VERIFY_CMD` and optionally
  writes a wrapper (`-WrapperOut`) that embeds the arrays and calls `scripts/verify-fork-pack.ps1`. `-SkipRepoClean`
  is emitted by default (fork.82/fork.83 convention: 70 built-in checks); pass `-KeepRepoClean` to omit it (then the
  AionUi tracked-clean assertion is included → one more check).
- `gen-launchers.ps1` only writes `bundle.cmd` / `nsis.cmd` into `-OutDir` (LF, UTF-8 no BOM; identical re-run is
  reported `unchanged`; a different existing file needs `-Force`). It never launches a build; it prints the WMI
  `Win32_Process.Create` templates to run manually (detached build, waiting on `bundle.start.iso`/`bundle.exit` or
  `nsis.start`/`nsis.exit` markers). `nsis.cmd` embeds the proxy URL (`-ProxyUrl`, default `http://127.0.0.1:7897`;
  empty = omit) and the node/bun/WinGet PATH prefix (derived from `$env:LOCALAPPDATA` unless overridden). All
  path/variable values in the generated commands are quoted (`set "X=..."`, `cd /d "..."`) so roots/out dirs with
  spaces work.
- `sqlite-smoke.js` runs inside the packaged `AionUi.exe` with `ELECTRON_RUN_AS_NODE=1`; the db path argument MUST
  NOT EXIST yet: an existing path is refused with exit 2 (`SMOKE_REFUSED: ... refusing to delete it`) and the file
  is left untouched. On a fresh path it creates one row, prints `SMOKE_ROW=... SQLITE_VERSION=...` and `SMOKE_OK`,
  and removes only the db file it created itself. Always await it with `Start-Process -Wait` (a bare `&` returns
  immediately); never pass an existing file (e.g. a user database) as the db path. A missing `<module dir>` or
  `<db path>` argument prints `SMOKE_USAGE: ...` and exits 2 before the module is required. `SMOKE_USAGE` is
  verified with system `node` (0-arg and missing-db invocations exit 2 before `require(modPath)`; nothing is loaded
  or written); the Electron-as-Node missing-arg path is not run separately (the argv layout is proven by the positive smoke).
- `smoke.ps1` is the dry-run-first wrapper around `sqlite-smoke.js`: it validates `-PackOut` (pack-out ROOT; a
  `win-unpacked` segment is refused; segments are normalized by trimming trailing dots/spaces first, so `win-unpacked.` is refused too), `-WorkDir` (directory path; an existing file / invalid path / missing drive
  root → exit 2; created only with `-Run`), `-DbName` (plain file name) and the fresh db path (`SMOKE_DB_EXISTS` →
  exit 2, never deleted), prints the exact Start-Process command and launches nothing unless `-Run` is given. With
  `-Run` it saves/sets `ELECTRON_RUN_AS_NODE=1`, reads it back (not `1` → exit 2, nothing launched), runs
  `Start-Process -FilePath <exe> -Wait -PassThru -NoNewWindow -ArgumentList @(<js>, <module dir>, <db>) -RedirectStandardOutput <smoke.out> -RedirectStandardError <smoke.err>`
  (the documented 5e form) and restores the previous env value in `finally`. Pass = child exit 0 + `SMOKE_ROW={"v":"ok"} SQLITE_VERSION=…`
  - `SMOKE_OK` + empty stderr (0 bytes) + fresh db removed → `RESULT: PASS` (exit 0); otherwise `RESULT: FAIL (...)`
    (exit 1). Paths must not contain spaces (the Start-Process array form does not quote elements).
- `inventory.py` is read-only (`--out` is written before printing; stdout is forced to UTF-8). `backfill.py` is
  dry-run unless `--apply` is given. Rules are validated before any file is read: an empty/non-string `find`, a
  non-string `replace` or an invalid `count` exits 2 with nothing written (an empty `find` would corrupt every
  file). With `--apply` an explicit `--backup-dir` is REQUIRED and must not be inside `--docs`. Only local
  drive-letter paths are accepted: a `--docs` or `--backup-dir` that is a UNC / network / device /
  extended-length path is rejected (exit 2, nothing written); the prefix test strips leading/trailing
  whitespace and normalises `/` to `\` first, so mixed-slash and leading-whitespace forms (`\\`, `//`, `\/`,
  `/\`, `" \\server\share"`, tab + UNC; e.g. `\\localhost\d$\…`, `\\?\UNC\…`, `\\?\D:\…`) are rejected too,
  and a whitespace-only `--backup-dir` is rejected as blank; relative local paths (`bk`, `.\bk`) stay
  allowed and resolve against the current working directory. For local
  paths containment resolves both sides with `os.path.realpath` — junctions / symlinks / existing 8.3 short names —
  and compares them after `os.path.normcase`, so a different drive-letter/directory case, slash style or a directory
  alias pointing inside `--docs` cannot bypass it; as a second line of defence, a resolved (`realpath`) path that
  still starts with `\\` (resolves to UNC / network) is refused (fail-closed, exit 2); if `realpath` raises `OSError`
  the run is refused (fail-closed, exit 2);
  it first copies every scanned `.md` there and then writes the changed files (all writes happen before anything is
  printed). On any rule count mismatch or residual token it writes nothing and exits 1.
- `extract-src.py` refuses to touch an existing `--dst` (never deletes a directory); use a fresh directory per pack.
- Logs, probes, sims, backups and other evidence belong in a persistent own directory (`D:\AionUi\.build\tmp\p<TaskId>\`),
  not in the shared `%TEMP%` (which gets cleaned); `%TEMP%\p<TaskId>\` is a transport/scratch location only.
