# fork-release scripts (MVP-1)

Three helper scripts for the `fork-release` skill. They only **collect / derive / validate** — they never replace the
manual gates in `SKILL.md` (user announces the milestone, Lead dispatches gates and the pack, the release owner
applies and reports). All three are **read-only or dry-run by default** and never touch `D:\AionUi\App` or run
`update-app.cmd` itself.

| Script                      | When                                     | Mode                               | Key parameters                                                                                                                                | Exit codes                                                                                                   |
| --------------------------- | ---------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `collect-release-state.ps1` | Before a gate or a pack (SKILL step 1)   | read-only (writes only `-OutFile`) | `-TaskId <NNNN>`, `-Strict`, `-Json`, `-SkipNet`                                                                                              | 0 ok; 2 blockers with `-Strict` (residual compile process, unguarded/missing update-app chain, D: < 200 GiB) |
| `get-preflight-args.ps1`    | Before preflight #1/#2 (SKILL step 3/7)  | read-only (writes only `-OutFile`) | `-Version 2.2.2-fork.N`, `-TaskId <NNNN>`, `-TaskAlias "P5-xxxx=<sha>[+<sha>]"`, `-AionUiCommit <sha>`, `-AionrsTag`, `-AionrsTasks`, `-Json` | 0 ready; 3 unresolved commits/tasks (never guesses)                                                          |
| `rewrite-update-app.ps1`    | SKILL step 5 (update-app, before verify) | dry-run; writes only with `-Apply` | `-NewPackOut <PACK_OUT>`, `-TaskId <NNNN>`, `-Sim`, `-Apply`, `-Json`                                                                         | 0 ok; 1 validation error; 4 `-Sim` failed                                                                    |

## Examples

```powershell
# 1) state snapshot (no blockers expected before a gate/pack)
pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId <NNNN> -Strict -OutFile "$env:TEMP\p<NNNN>\collect.md"

# 2) derive preflight args; map BUG-only commits with -TaskAlias (task=sha[+sha])
pwsh -NoProfile -File .claude/skills/fork-release/scripts/get-preflight-args.ps1 `
  -Version 2.2.2-fork.<NN> -TaskId <NNNN> -TaskAlias "P5-1623=d6ec24e6,P5-1626=09d24ec6+72214b88" `
  -OutFile "$env:TEMP\p<NNNN>\preflight-args.txt"

# 3) rewrite update-app.cmd: dry-run first, then apply, then static rollback simulations
pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -TaskId <NNNN> -Sim
pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -TaskId <NNNN> -Apply -Sim
```

## Safety notes

- `rewrite-update-app.ps1` refuses CRLF/BOM files, a line22 that is not `set "PACKSRC=..."`, or any line from line23 on
  that contains `set "PACKSRC=` without the `if not exist "%PACKSRC%\AionUi.exe" ` prefix (BUG-215 guard). It replaces
  line22 and inserts the old line22 as guarded line23, asserts every other line is byte-identical, backs up to
  `%TEMP%\p<TaskId>\update-app.cmd.before` (refuses to overwrite an existing backup) and re-reads the written file to
  confirm the sha256.
- `-Sim` writes only `sim-*.cmd` under `-SimDir` (default `%TEMP%\p<TaskId>\sim`); the sim files contain only
  `@echo off`, `setlocal`, the rollback chain lines and `echo PACKSRC=%PACKSRC%` — no kill/copy/start. The five cases:
  S1 normal, S2 new pack missing, S3 new + previous missing, S4 three missing, S0 before-file control.
- Logs and one-off data stay under `%TEMP%\p<TaskId>\`; reusable scripts/templates live here in the skill.
