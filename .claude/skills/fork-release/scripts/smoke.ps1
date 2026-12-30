#Requires -Version 7.0
<#
.SYNOPSIS
  Smoke-test wrapper for the packaged better-sqlite3 (delegates to sqlite-smoke.js inside the packaged AionUi.exe with
  ELECTRON_RUN_AS_NODE=1 + Start-Process -Wait) for the fork-release skill.
.DESCRIPTION
  DRY-RUN by default: validates the preconditions and prints the exact Start-Process command — launches NOTHING and
  writes nothing. Pass -Run to actually launch the smoke (the child is AionUi.exe run as Node via
  ELECTRON_RUN_AS_NODE=1, exactly the documented sqlite-smoke.js invocation; it creates a fresh db, inserts/reads one
  row and removes only the db file it created).

  Preconditions (any failure => exit 2, nothing launched, no file written/deleted):
    - -PackOut is the pack-out ROOT (e.g. D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>); a value with a `win-unpacked`
      path segment anywhere (any slash style or case) is refused — the wrapper appends `win-unpacked` itself.
      Each segment is normalized by trimming trailing dots/spaces before the comparison (Windows ignores them
      in a path segment), so `win-unpacked.`, `win-unpacked..`, `win-unpacked ` are refused too.
      win-unpacked\AionUi.exe, win-unpacked\resources\app.asar.unpacked\node_modules\better-sqlite3 and the sibling
      sqlite-smoke.js must exist.
    - -WorkDir is a valid directory path (file => refused; missing => created only with -Run); -DbName is a plain file
      name under -WorkDir; the db path MUST NOT EXIST yet (an existing path is refused, never deleted).
    - No involved path (pack-out, module dir, sqlite-smoke.js, -WorkDir or the -DbName file name) may contain a space
      (the documented Start-Process -ArgumentList array form does not quote elements) => exit 2.

  With -Run: saves the previous ELECTRON_RUN_AS_NODE value, sets it to '1', reads it back (not '1' / empty => exit 2,
  nothing launched), launches
    Start-Process -FilePath <exe> -Wait -PassThru -NoNewWindow -ArgumentList @(<js>, <module dir>, <db>) -RedirectStandardOutput <smoke.out> -RedirectStandardError <smoke.err>
  and restores the previous env value in `finally`.
  Pass criteria (exit 0): child exit code 0, stdout matches `SMOKE_ROW={"v":"ok"} SQLITE_VERSION=<ver>` and a
  `SMOKE_OK` line, stderr is empty (0 bytes), and the fresh db file was removed by the child. Otherwise exit 1
  (assertion / launch failure) with `RESULT: FAIL (...)`; exit 2 = precondition failure.
  Never touches D:\AionUi\App, never runs update-app.cmd, never kills processes, never runs sqlite-smoke.js itself.
.EXAMPLE
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/smoke.ps1 -PackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -WorkDir "D:\AionUi\.build\tmp\p<NNNN>\smoke"
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/smoke.ps1 -PackOut "D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>" -WorkDir "D:\AionUi\.build\tmp\p<NNNN>\smoke" -Run
#>
param(
  [string]$PackOut = '',
  [string]$WorkDir = '',
  [string]$DbName = 'smoke.db',
  [switch]$Run,
  [switch]$Json
)

$ErrorActionPreference = 'Stop'
function Fail([string]$msg) { [Console]::Error.WriteLine('ERROR: ' + $msg); exit 2 }

# ---- argument / path preconditions (no launch, no write) ----
if (-not $PackOut) { Fail '-PackOut is required (the pack-out ROOT, e.g. D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>)' }
$PackOutNorm = ($PackOut -replace '/', '\').TrimEnd('\')
$npSegs = @($PackOutNorm -split '\\')
if (@($npSegs | Where-Object { $_.TrimEnd([char[]]@('.', ' ')) -ieq 'win-unpacked' }).Count -gt 0) { Fail 'PackOut must be the pack-out ROOT (e.g. D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>), not a path with a win-unpacked segment (win-unpacked, ...\win-unpacked, win-unpacked., any case; a segment is normalized by trimming trailing dots/spaces first): the wrapper appends \win-unpacked itself' }
if (-not $WorkDir) { Fail '-WorkDir is required (an evidence directory, e.g. D:\AionUi\.build\tmp\p<NNNN>\smoke)' }
if ($WorkDir -match '[<>"|?*\x00-\x1F]') { Fail ('-WorkDir contains characters that are invalid in a path: ' + $WorkDir) }
try { $wdFull = [IO.Path]::GetFullPath($WorkDir) } catch { Fail ('-WorkDir is not a valid path: ' + $_.Exception.Message) }
$wdRoot = [IO.Path]::GetPathRoot($wdFull)
if ($wdRoot -and -not (Test-Path -LiteralPath $wdRoot)) { Fail ('-WorkDir root does not exist: ' + $wdRoot) }
if (Test-Path -LiteralPath $wdFull -PathType Leaf) { Fail ('-WorkDir is an existing FILE, not a directory: ' + $wdFull) }
if (-not $DbName) { Fail '-DbName must not be empty (default smoke.db)' }
if ($DbName.IndexOfAny([char[]]@('\', '/', ':')) -ge 0 -or $DbName -eq '.' -or $DbName -eq '..' -or $DbName.Contains('..')) { Fail ('-DbName must be a plain file name under -WorkDir: ' + $DbName) }

$po = Join-Path $PackOutNorm 'win-unpacked'
$exe = Join-Path $po 'AionUi.exe'
$modDir = Join-Path $po 'resources\app.asar.unpacked\node_modules\better-sqlite3'
$js = Join-Path $PSScriptRoot 'sqlite-smoke.js'
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { Fail ('packaged AionUi.exe not found (is -PackOut the pack-out ROOT that already contains win-unpacked?): ' + $exe) }
if (-not (Test-Path -LiteralPath $modDir -PathType Container)) { Fail ('better-sqlite3 module dir not found: ' + $modDir) }
if (-not (Test-Path -LiteralPath $js -PathType Leaf)) { Fail ('sqlite-smoke.js not found next to this script: ' + $js) }
$dbPath = Join-Path $wdFull $DbName
if (($exe + '|' + $modDir + '|' + $js + '|' + $WorkDir + '|' + $dbPath) -match ' ') { Fail 'paths (including the -DbName file name) contain spaces; the documented Start-Process -ArgumentList array form does not quote elements — pass a pack-out / -WorkDir / -DbName without spaces (e.g. D:\AionUi\.build\tmp\p<NNNN>\smoke)' }
if (Test-Path -LiteralPath $dbPath) { Fail ('SMOKE_DB_EXISTS: db path already exists; refusing to delete it: ' + $dbPath + ' (pass a fresh -WorkDir or -DbName; nothing launched)') }
$outPath = Join-Path $wdFull 'smoke.out'
$errPath = Join-Path $wdFull 'smoke.err'
$exeBytes = (Get-Item -LiteralPath $exe).Length
$mode = if ($Run) { 'RUN' } else { 'DRY-RUN' }
$cmdShown = 'Start-Process -FilePath "' + $exe + '" -Wait -PassThru -NoNewWindow -ArgumentList @(''' + $js + ''', ''' + $modDir + ''', ''' + $dbPath + ''') -RedirectStandardOutput ''' + $outPath + ''' -RedirectStandardError ''' + $errPath + ''''

if (-not $Run) {
  $lines = [System.Collections.Generic.List[string]]::new()
  $lines.Add('# better-sqlite3 smoke wrapper (smoke.ps1 -> sqlite-smoke.js via ELECTRON_RUN_AS_NODE=1)')
  $lines.Add('mode=' + $mode)
  $lines.Add('packOut=' + $PackOutNorm)
  $lines.Add('exe=' + $exe + ' bytes=' + $exeBytes)
  $lines.Add('module=' + $modDir)
  $lines.Add('js=' + $js)
  $lines.Add('db=' + $dbPath + ' exists=False')
  $lines.Add('workDir=' + $wdFull + ' exists=' + (Test-Path -LiteralPath $wdFull -PathType Container))
  $lines.Add('cmd: ' + $cmdShown)
  $lines.Add('DRY-RUN: nothing launched, nothing written (pass -Run to execute)')
  if ($Json) {
    $res = [ordered]@{ mode = $mode; packOut = $PackOutNorm; exe = $exe; exe_bytes = $exeBytes; module = $modDir; js = $js; db = $dbPath; db_exists = $false; work_dir = $wdFull; work_dir_exists = (Test-Path -LiteralPath $wdFull -PathType Container); command = $cmdShown; launched = $false; result = 'DRY-RUN' }
    Write-Output ($res | ConvertTo-Json -Depth 6)
  } else { Write-Output ($lines -join "`n") }
  exit 0
}

# ---- -Run: create WorkDir, set env (+read back), launch, restore env in finally ----
if (-not (Test-Path -LiteralPath $wdFull -PathType Container)) {
  try { $null = New-Item -ItemType Directory -Path $wdFull -Force } catch { Fail ('cannot create -WorkDir: ' + $_.Exception.Message) }
}
if (Test-Path -LiteralPath $dbPath) { Fail ('SMOKE_DB_EXISTS: db path already exists; refusing to delete it: ' + $dbPath + ' (nothing launched)') }

$prevEnv = [Environment]::GetEnvironmentVariable('ELECTRON_RUN_AS_NODE', 'Process')
$envFail = ''
$startError = ''
$started = $false
$childExit = -1
$elapsedMs = 0
try {
  try {
    $env:ELECTRON_RUN_AS_NODE = '1'
    $envRead = [Environment]::GetEnvironmentVariable('ELECTRON_RUN_AS_NODE', 'Process')
  } catch { $envRead = '' }
  if ($envRead -ne '1') {
    $envFail = "ELECTRON_RUN_AS_NODE read-back was '$envRead' (expected '1'); refusing to launch"
  } elseif (Test-Path -LiteralPath $dbPath) {
    $envFail = 'SMOKE_DB_EXISTS: db path already exists; refusing to delete it: ' + $dbPath + ' (nothing launched)'
  } else {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $p = Start-Process -FilePath $exe -Wait -PassThru -NoNewWindow `
      -ArgumentList @($js, $modDir, $dbPath) `
      -RedirectStandardOutput $outPath -RedirectStandardError $errPath
    $sw.Stop()
    $started = $true
    $childExit = $p.ExitCode
    $elapsedMs = $sw.ElapsedMilliseconds
  }
} catch {
  $startError = $_.Exception.Message
} finally {
  if ($null -eq $prevEnv) { Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue }
  else { $env:ELECTRON_RUN_AS_NODE = $prevEnv }
}
if ($envFail) { [Console]::Error.WriteLine('ERROR: ' + $envFail); exit 2 }

$outText = ''
$errBytes = -1
if (Test-Path -LiteralPath $outPath -PathType Leaf) { $outText = [IO.File]::ReadAllText($outPath) }
if (Test-Path -LiteralPath $errPath -PathType Leaf) { $errBytes = (Get-Item -LiteralPath $errPath).Length }
$dbRemoved = -not (Test-Path -LiteralPath $dbPath)

$reasons = [System.Collections.Generic.List[string]]::new()
if ($startError) { $reasons.Add('launch failed: ' + $startError) }
if (-not $started -and -not $startError) { $reasons.Add('not started') }
if ($started) {
  if ($childExit -ne 0) { $reasons.Add('child exit=' + $childExit) }
  if ($outText -notmatch 'SMOKE_ROW=\{"v":"ok"\} SQLITE_VERSION=\S+') { $reasons.Add('stdout missing SMOKE_ROW={"v":"ok"} SQLITE_VERSION=<ver>') }
  if ($outText -notmatch '(?m)^SMOKE_OK\s*$') { $reasons.Add('stdout missing SMOKE_OK') }
  if ($errBytes -ne 0) { $reasons.Add('stderr not empty (' + $errBytes + ' bytes)') }
  if (-not $dbRemoved) { $reasons.Add('fresh db file was not removed: ' + $dbPath) }
}
$pass = ($reasons.Count -eq 0)
$result = if ($pass) { 'PASS' } else { 'FAIL (' + ($reasons -join '; ') + ')' }
$outLines = @($outText -split "`r?`n" | Where-Object { $_ -ne '' })

if ($Json) {
  $res = [ordered]@{ mode = $mode; packOut = $PackOutNorm; exe = $exe; exe_bytes = $exeBytes; module = $modDir; js = $js; db = $dbPath; work_dir = $wdFull; launched = $started; child_exit = $childExit; elapsed_ms = $elapsedMs; stdout_lines = $outLines; stderr_bytes = $errBytes; db_removed = $dbRemoved; result = $result; pass = $pass; reasons = @($reasons) }
  Write-Output ($res | ConvertTo-Json -Depth 6)
} else {
  $lines = [System.Collections.Generic.List[string]]::new()
  $lines.Add('# better-sqlite3 smoke wrapper (smoke.ps1 -> sqlite-smoke.js via ELECTRON_RUN_AS_NODE=1)')
  $lines.Add('mode=' + $mode)
  $lines.Add('packOut=' + $PackOutNorm)
  $lines.Add('exe=' + $exe + ' bytes=' + $exeBytes)
  $lines.Add('module=' + $modDir)
  $lines.Add('js=' + $js)
  $lines.Add('db=' + $dbPath + ' exists_before=False')
  $lines.Add('workDir=' + $wdFull)
  if ($started) { $lines.Add('SMOKE_EXIT=' + $childExit + ' elapsed_ms=' + $elapsedMs) } else { $lines.Add('SMOKE_EXIT=(not launched)') }
  foreach ($l in $outLines) { $lines.Add('stdout: ' + $l) }
  $lines.Add('stderr_bytes=' + $errBytes)
  $lines.Add('db_removed=' + $dbRemoved)
  $lines.Add('RESULT: ' + $result)
  Write-Output ($lines -join "`n")
}
if ($pass) { exit 0 }
exit 1
