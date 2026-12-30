#Requires -Version 7.0
<#
.SYNOPSIS
  Derive fork preflight-check arguments from live git state (READ-ONLY) for the fork-release skill.
.DESCRIPTION
  - AionCore commits = origin/<Branch>..HEAD (oldest -> newest, short shas as git prints).
  - Tasks come from commit subject "(P5-xxxx)"; commits whose subject only carries a BUG id (or nothing)
    must be mapped explicitly via -TaskAlias "P5-1623=d6ec24e6,P5-1626=09d24ec6+72214b88"
    (task=sha[,sha...]; several commits of one task are joined with '+'; TaskShas keeps the first,
    the rest stay covered by -AionCoreCommits).
  - Never guesses: unresolved commits (or an underivable aionrs task) => exit 3, ready=false.
  - AionUi commit = -AionUiCommit or HEAD short; aionrs commits = <AionrsTag>..HEAD.
  - Emits a ready-to-paste preflight command line + JSON / text. Writes nothing except -OutFile.
.PARAMETER Root
  Release root (default D:\AionUi).
.PARAMETER Version
  Target fork version, strictly 2.2.2-fork.N (e.g. 2.2.2-fork.83). Mandatory.
.PARAMETER TaskId
  Pack task number used for %TEMP%\p<TaskId>\ paths (e.g. 1630). Mandatory.
.PARAMETER AionUiCommit
  AionUi commit for -AionUiCommit (short sha); default = current HEAD short.
.PARAMETER TaskAlias
  Explicit task mapping for commits without "(P5-xxxx)" in the subject: "P5-xxxx=<sha>[+<sha>]".
.PARAMETER AionrsTag
  aionrs tag; default = `git -C aionrs describe --tags --abbrev=0` (latest tag reachable from HEAD).
.PARAMETER AionrsTasks
  aionrs task id(s) for -AionrsTasks; default = "(P5-xxxx)" found in aionrs HEAD subject.
.PARAMETER PlaceholderPattern
  docs/fork placeholder pattern passed to preflight C5 (default 待回填（).
.PARAMETER PreflightScript
  Path to the preflight script passed in the emitted command (default %TEMP%\p<TaskId>\preflight-check-<forkShort>.fixed.ps1).
.PARAMETER Branch
  Upstream branch name (default maintain/v2.2.x).
.PARAMETER OutFile
  Write the report to this path; stdout still receives the same text.
.PARAMETER Json
  Emit JSON instead of Markdown.
.EXAMPLE
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/get-preflight-args.ps1 -Version 2.2.2-fork.83 -TaskId 1630 -TaskAlias "P5-1623=d6ec24e6,P5-1626=09d24ec6+72214b88" -OutFile "$env:TEMP\p1630\preflight-args.txt"
#>
param(
  [string]$Root = 'D:\AionUi',
  [Parameter(Mandatory)][string]$Version,
  [Parameter(Mandatory)][int]$TaskId,
  [string]$AionUiCommit = '',
  [string]$TaskAlias = '',
  [string]$AionrsTag = '',
  [string]$AionrsTasks = '',
  [string]$PlaceholderPattern = '待回填（',
  [string]$PreflightScript = '',
  [string]$Branch = 'maintain/v2.2.x',
  [string]$OutFile = '',
  [switch]$Json
)

$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^2\.2\.2-fork\.(\d+)$') { throw "Version must look like 2.2.2-fork.N (got: $Version)" }
$forkShort = 'fork' + $Matches[1]
$originRef = 'origin/' + $Branch

function GitOut([string]$repo, [string[]]$a) {
  $o = & git -C $repo @a 2>$null
  return (($o | Out-String).Trim())
}
function Parse-Alias([string]$spec) {
  $m = [ordered]@{}
  foreach ($p in ($spec -split ',')) {
    $t = $p.Trim(); if (-not $t) { continue }
    $kv = $t -split '=', 2
    if ($kv.Count -ne 2 -or -not $kv[0].Trim() -or -not $kv[1].Trim()) { throw "bad -TaskAlias entry '$t' (expect P5-xxxx=<sha>[+<sha>])" }
    foreach ($s in ($kv[1].Trim() -split '\+')) {
      $s2 = $s.Trim().ToLowerInvariant()
      if ($s2 -notmatch '^[0-9a-f]{4,40}$') { throw "bad -TaskAlias sha '$s' in '$t'" }
      $m[$s2] = $kv[0].Trim()
    }
  }
  return $m
}

$core = Join-Path $Root 'AionCore'
$aionrs = Join-Path $Root 'aionrs'
$ui = Join-Path $Root 'AionUi'
$alias = Parse-Alias $TaskAlias
$coreBase = GitOut $core @('rev-parse', '--short', $originRef)
$rawLog = GitOut $core @('log', '--reverse', '--format=%h%x09%s', ($originRef + '..HEAD'))
$lines = @($rawLog -split "`r?`n" | Where-Object { $_.Trim() })
$commits = @(); $tasks = [System.Collections.Generic.List[string]]::new(); $taskShas = [ordered]@{}; $multi = [ordered]@{}; $unresolved = @(); $resolvedRows = @()
foreach ($ln in $lines) {
  $p = $ln -split "`t", 2
  $sha = $p[0].Trim(); $subj = if ($p.Count -gt 1) { $p[1].Trim() } else { '' }
  $commits += $sha
  $task = ''
  $mm = [regex]::Match($subj, '\((P5-\d+)\)')
  if ($mm.Success) { $task = $mm.Groups[1].Value }
  if (-not $task) {
    foreach ($k in $alias.Keys) { if ($sha.StartsWith($k) -or $k.StartsWith($sha)) { $task = $alias[$k]; break } }
  }
  if ($task) {
    if (-not $tasks.Contains($task)) { $tasks.Add($task); $taskShas[$task] = $sha }
    else { if (-not $multi.Contains($task)) { $multi[$task] = @($taskShas[$task]) }; $multi[$task] = @($multi[$task]) + @($sha) }
    $resolvedRows += ('{0} -> {1}  [{2}]' -f $sha, $task, $subj)
  } else { $unresolved += ('{0}  [{1}]' -f $sha, $subj) }
}

# aionrs tag: param or latest tag reachable from HEAD
$aionrsTagSource = 'param'
if (-not $AionrsTag) { $AionrsTag = GitOut $aionrs @('describe', '--tags', '--abbrev=0'); $aionrsTagSource = 'git-describe' }
$rsCommits = @()
if ($AionrsTag) {
  $rsRaw = GitOut $aionrs @('log', '--reverse', '--format=%h', ($AionrsTag + '..HEAD'))
  $rsCommits = @($rsRaw -split "`r?`n" | Where-Object { $_.Trim() })
}
if ($rsCommits.Count -eq 0) { $rsCommits = @((GitOut $aionrs @('log', '--reverse', '--format=%h', ($originRef + '..HEAD'))) -split "`r?`n" | Where-Object { $_.Trim() }) }

# aionrs task: param or "(P5-xxxx)" in aionrs HEAD subject
$aionrsTasksSource = 'param'
$aionrsUnresolved = @()
if (-not $AionrsTasks) {
  $rsSubj = GitOut $aionrs @('log', '-1', '--format=%s', 'HEAD')
  $rm = [regex]::Match($rsSubj, '\((P5-\d+)\)')
  if ($rm.Success) { $AionrsTasks = $rm.Groups[1].Value; $aionrsTasksSource = 'head-subject' } else { $aionrsTasksSource = 'unresolved'; $aionrsUnresolved += ("aionrs HEAD subject has no (P5-xxxx): [{0}] -> pass -AionrsTasks" -f $rsSubj) }
}

if (-not $AionUiCommit) { $AionUiCommit = GitOut $ui @('rev-parse', '--short', 'HEAD') }
if (-not $PreflightScript) { $PreflightScript = Join-Path $env:TEMP ("p{0}\preflight-check-{1}.fixed.ps1" -f $TaskId, $forkShort) }
$outPath = Join-Path $env:TEMP ("p{0}\preflight-1.out.txt" -f $TaskId)
$taskShasStr = (@($tasks | ForEach-Object { $_ + '=' + $taskShas[$_] }) -join ',')
$ready = ($unresolved.Count -eq 0 -and $aionrsUnresolved.Count -eq 0 -and $commits.Count -gt 0)
$cmdLine = 'pwsh -NoProfile -File "' + $PreflightScript + '" -OutFile "' + $outPath + '" -PackTaskId ' + $TaskId + ' -AionUiCommit ' + $AionUiCommit + ' -AionCoreCommits "' + ($commits -join ',') + '" -AionCoreTasks "' + (($tasks.ToArray()) -join ',') + '" -AionCoreTaskShas "' + $taskShasStr + '" -AionrsCommits "' + ($rsCommits -join ',') + '" -AionrsTag ' + $AionrsTag + ' -AionrsTasks ' + $AionrsTasks + ' -AionrsTaskRef HEAD -PlaceholderPattern "' + $PlaceholderPattern + '"'

$result = [ordered]@{
  time = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
  version = $Version; fork_short = $forkShort; task_id = $TaskId; branch = $Branch
  aionui_commit = $AionUiCommit
  aion_core = [ordered]@{ base_origin = $coreBase; commit_count = $commits.Count; commits = $commits; tasks = @($tasks.ToArray()); task_shas = $taskShasStr; multi_commit_tasks = $multi; resolved = $resolvedRows; unresolved = $unresolved }
  aionrs = [ordered]@{ tag = $AionrsTag; tag_source = $aionrsTagSource; tasks = $AionrsTasks; tasks_source = $aionrsTasksSource; commits = $rsCommits; unresolved = $aionrsUnresolved }
  placeholder_pattern = $PlaceholderPattern
  preflight_script = $PreflightScript; preflight_script_exists = (Test-Path -LiteralPath $PreflightScript); out_path = $outPath
  ready = $ready
  command = $cmdLine
}

if ($Json) { $outText = ($result | ConvertTo-Json -Depth 8) } else {
  $L = [System.Collections.Generic.List[string]]::new()
  $L.Add('# fork preflight args (get-preflight-args.ps1, read-only)')
  $L.Add(('version={0} forkShort={1} taskId={2} aionuiCommit={3} aionCore={4}..{5} ({6} commits) aionrsTag={7} ({8}) aionrsCommits=[{9}] aionrsTasks={10} ({11})' -f $Version, $forkShort, $TaskId, $AionUiCommit, $coreBase, $(if ($commits.Count -gt 0) { $commits[-1] } else { '' }), $commits.Count, $AionrsTag, $aionrsTagSource, ($rsCommits -join ','), $AionrsTasks, $aionrsTasksSource))
  $L.Add('')
  $L.Add('AionCore mapping:')
  foreach ($r in $resolvedRows) { $L.Add('  ' + $r) }
  if ($unresolved.Count -gt 0) { $L.Add('UNRESOLVED (need -TaskAlias P5-xxxx=<sha>[+<sha>]):'); foreach ($u in $unresolved) { $L.Add('  ' + $u) } }
  if ($multi.Count -gt 0) { $L.Add('multi-commit tasks (TaskShas keeps first; others covered by -AionCoreCommits): ' + (($multi.Keys | ForEach-Object { $_ + '=' + (@($multi[$_]) -join '/') }) -join ' ')) }
  foreach ($u in $aionrsUnresolved) { $L.Add('AIONRS UNRESOLVED: ' + $u) }
  $L.Add('')
  $L.Add('AionCoreTasks   = ' + (@($tasks.ToArray()) -join ','))
  $L.Add('AionCoreTaskShas= ' + $taskShasStr)
  $L.Add('')
  $L.Add('ready=' + $ready + '  preflight_script_exists=' + $result.preflight_script_exists)
  $L.Add('COMMAND: ' + $cmdLine)
  $outText = ($L -join "`n")
}

if ($OutFile) { [IO.File]::WriteAllText($OutFile, $outText + "`n", (New-Object System.Text.UTF8Encoding($false))) }
Write-Output $outText
if (-not $ready) { exit 3 }
exit 0
