#Requires -Version 7.0
<#
.SYNOPSIS
  Rewrite update-app.cmd for a new fork pack-out (replace line22 + guard old line22 as line23) for the fork-release skill.
.DESCRIPTION
  Default = DRY-RUN (prints before/after sha256/size/LF and lines 22-25; writes nothing).
  -Apply  = backup to <BackupDir>\update-app.cmd.before, then write (UTF-8 no BOM, LF; trailing-newline state
            preserved) and re-read the file to confirm the written sha256. Refuses to overwrite an existing backup.
  -Sim    = run cmd /c static rollback-chain simulations (sim files contain only set / if not exist / echo).
  Refuses (exit 1) when: CRLF/BOM present, line22 is not `set "PACKSRC=..."`, or any line from line23 on contains
  `set "PACKSRC=` without the guarded prefix (BUG-215 protection). Never runs update-app.cmd itself.
  Exit: 0 ok; 1 validation error; 4 -Sim ran and at least one simulation failed.
.PARAMETER File
  update-app.cmd path (default D:\AionUi\update-app.cmd).
.PARAMETER NewPackOut
  New pack-out ROOT directory (e.g. D:\AionUi\.build\pack-out-p1630-fork83) — do NOT append \win-unpacked: the script
  appends it itself; line22 becomes set "PACKSRC=<NewPackOut>\win-unpacked". A value that has a
  win-unpacked path segment anywhere (last segment or nested: `win-unpacked`, `...\win-unpacked`,
  `D:/.../win-unpacked`, `...\win-unpacked\sub`, `win-unpacked.`, any slash style or case) is refused
  (it would otherwise produce ...\win-unpacked\win-unpacked or nest the new dir under a win-unpacked
  dir). Each segment is normalized by trimming trailing dots/spaces before the comparison (Windows
  ignores them in a path segment), so `win-unpacked.`, `win-unpacked..`, `win-unpacked ` are refused too.
.PARAMETER TaskId
  Release task number; when > 0, default BackupDir = %TEMP%\p<TaskId> and default SimDir = %TEMP%\p<TaskId>\sim.
.PARAMETER BackupDir
  Directory for update-app.cmd.before (default %TEMP%\p<TaskId>, else %TEMP%\fork-release).
.PARAMETER SimDir
  Directory for sim-*.cmd files (default %TEMP%\p<TaskId>\sim, else %TEMP%\fork-release\sim).
.PARAMETER Apply
  Write the change (after backup). Without -Apply nothing is written.
.PARAMETER Sim
  Run 5 cmd /c simulations: S1 normal, S2 new missing, S3 new+previous missing, S4 three missing, S0 before control.
.PARAMETER Json
  Emit JSON instead of Markdown.
.EXAMPLE
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p1630-fork83" -TaskId 1630 -Sim
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/rewrite-update-app.ps1 -NewPackOut "D:\AionUi\.build\pack-out-p1630-fork83" -TaskId 1630 -Apply -Sim
#>
param(
  [string]$File = 'D:\AionUi\update-app.cmd',
  [Parameter(Mandatory)][string]$NewPackOut,
  [int]$TaskId = 0,
  [string]$BackupDir = '',
  [string]$SimDir = '',
  [switch]$Apply,
  [switch]$Sim,
  [switch]$Json
)

$ErrorActionPreference = 'Stop'
$PFX = 'if not exist "%PACKSRC%\AionUi.exe" '
function Fail([string]$msg) { [Console]::Error.WriteLine('ERROR: ' + $msg); exit 1 }

if (-not (Test-Path -LiteralPath $File)) { Fail "missing: $File" }
$NewPackOut = $NewPackOut.TrimEnd('\')
$npSegs = @((($NewPackOut -replace '/', '\').TrimEnd('\')) -split '\\')
if (@($npSegs | Where-Object { $_.TrimEnd([char[]]@('.', ' ')) -ieq 'win-unpacked' }).Count -gt 0) { Fail 'NewPackOut must be the pack-out ROOT (e.g. D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>), not a path with a win-unpacked segment (win-unpacked, ...\win-unpacked, D:/.../win-unpacked, ...\win-unpacked\sub, win-unpacked., any case; a segment is normalized by trimming trailing dots/spaces first): the script appends \win-unpacked itself (passing it would produce ...\win-unpacked\win-unpacked or nest the new dir under a win-unpacked dir)' }
$bytes = [IO.File]::ReadAllBytes($File)
$shaBefore = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
$text = [Text.Encoding]::UTF8.GetString($bytes)
if ($text.Contains("`r")) { Fail 'CRLF line endings detected; refusing' }
if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { Fail 'UTF-8 BOM detected; refusing' }
$tailNL = $text.EndsWith("`n")
$lines = [System.Collections.Generic.List[string]]::new()
foreach ($x in ($text -split "`n")) { $lines.Add($x) }
if ($lines.Count -lt 25) { Fail ("too few lines: {0}" -f $lines.Count) }
$m22 = [regex]::Match($lines[21], '^set "PACKSRC=(.+)"$')
if (-not $m22.Success) { Fail ('line22 is not set "PACKSRC=..." : ' + $lines[21]) }
$oldLine22 = $lines[21]; $oldDir = $m22.Groups[1].Value.TrimEnd('\')
if (-not $lines[22].StartsWith($PFX, [StringComparison]::Ordinal)) { Fail ('line23 is not guarded: ' + $lines[22]) }
$ung = @()
for ($i = 22; $i -lt $lines.Count; $i++) { if ($lines[$i].Contains('set "PACKSRC=') -and -not $lines[$i].StartsWith($PFX, [StringComparison]::Ordinal)) { $ung += ($i + 1) } }
if ($ung.Count -gt 0) { Fail ("unguarded PACKSRC set lines from line23: {0}" -f ($ung -join ',')) }

$newDir = Join-Path $NewPackOut 'win-unpacked'
if ($newDir -eq $oldDir) { Fail "NewPackOut resolves to the same dir as current line22: $newDir" }
$newDirExists = Test-Path -LiteralPath (Join-Path $newDir 'AionUi.exe')
$newLine22 = 'set "PACKSRC=' + $newDir + '"'
$newLines = [System.Collections.Generic.List[string]]::new()
foreach ($x in $lines) { $newLines.Add($x) }
$newLines[21] = $newLine22
$newLines.Insert(22, ($PFX + $oldLine22))
for ($i = 0; $i -lt 21; $i++) { if ($newLines[$i] -cne $lines[$i]) { Fail "header line $($i + 1) changed unexpectedly" } }
if ($newLines.Count -ne ($lines.Count + 1)) { Fail 'line count invariant broken' }
for ($i = 24; $i -lt $newLines.Count; $i++) { if ($newLines[$i] -cne $lines[$i - 1]) { Fail "tail line $($i + 1) changed unexpectedly" } }
$ung2 = @()
for ($i = 22; $i -lt $newLines.Count; $i++) { if ($newLines[$i].Contains('set "PACKSRC=') -and -not $newLines[$i].StartsWith($PFX, [StringComparison]::Ordinal)) { $ung2 += ($i + 1) } }
if ($ung2.Count -gt 0) { Fail ("draft still has unguarded lines: {0}" -f ($ung2 -join ',')) }
$newText = ($newLines -join "`n")
$newBytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($newText)
$shaAfter = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($newBytes)).ToLowerInvariant()

function Get-PackVal([string]$line) { $m = [regex]::Match($line, 'set "PACKSRC=([^"]+)"'); if ($m.Success) { return $m.Groups[1].Value } else { return '' } }
function Run-Sim([string]$name, [string[]]$chain, [string]$expect, [string]$note) {
  $dir = if ($SimDir) { $SimDir } elseif ($TaskId -gt 0) { Join-Path $env:TEMP ("p{0}\sim" -f $TaskId) } else { Join-Path $env:TEMP 'fork-release\sim' }
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $sim = Join-Path $dir ($name + '.cmd')
  $txt = "@echo off`nsetlocal`n" + ($chain -join "`n") + "`necho PACKSRC=%PACKSRC%`n"
  [IO.File]::WriteAllText($sim, $txt, (New-Object System.Text.UTF8Encoding($false)))
  $o = & cmd /c $sim 2>&1
  $out = (($o | Out-String).Trim())
  $want = 'PACKSRC=' + $expect
  return [pscustomobject]@{ name = $name; lines = $chain.Count; out = $out; expected = $want; pass = ($out -ceq $want); note = $note }
}

$simRows = @()
if ($Sim) {
  $d22 = Get-PackVal $newLines[21]; $d23 = Get-PackVal $newLines[22]; $d24 = Get-PackVal $newLines[23]; $d25 = if ($newLines.Count -gt 24) { Get-PackVal $newLines[24] } else { '' }
  $s1expect = if ($newDirExists) { $d22 } else { $d23 }
  $s1note = if ($newDirExists) { 'new pack exists -> selects new' } else { 'new pack not built yet -> falls back to previous (expected before pack exists)' }
  $simRows += Run-Sim 'sim-s1-normal' @($newLines[21], $newLines[22], $newLines[23]) $s1expect $s1note
  $l22n = $newLines[21].Replace($NewPackOut, ($NewPackOut + '-NOPE'))
  $simRows += Run-Sim 'sim-s2-new-missing' @($l22n, $newLines[22], $newLines[23]) $d23 'new missing -> previous'
  $oldPO = Split-Path $oldDir -Parent
  $l23n = $newLines[22].Replace($oldPO, ($oldPO + '-NOPE'))
  $simRows += Run-Sim 'sim-s3-new-and-prev-missing' @($l22n, $l23n, $newLines[23]) $d24 'new+previous missing -> next rollback'
  $p24 = Split-Path $d24 -Parent
  $l24n = $newLines[23].Replace($p24, ($p24 + '-NOPE'))
  if ($d25) { $simRows += Run-Sim 'sim-s4-three-missing' @($l22n, $l23n, $l24n, $newLines[24]) $d25 'three missing -> next rollback' }
  $simRows += Run-Sim 'sim-s0-before' @($lines[21], $lines[22], $lines[23]) $oldDir 'before file: old line22 stays (no overwrite)'
}

$mode = if ($Apply) { 'APPLY' } else { 'DRY-RUN' }
$applied = $false; $backupPath = ''
if ($Apply) {
  $bdir = if ($BackupDir) { $BackupDir } elseif ($TaskId -gt 0) { Join-Path $env:TEMP ("p{0}" -f $TaskId) } else { Join-Path $env:TEMP 'fork-release' }
  if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
  $backupPath = Join-Path $bdir 'update-app.cmd.before'
  if (Test-Path -LiteralPath $backupPath) { Fail "backup already exists (refuse to overwrite): $backupPath" }
  [IO.File]::WriteAllBytes($backupPath, $bytes)
  [IO.File]::WriteAllBytes($File, $newBytes)
  $chk = [IO.File]::ReadAllBytes($File)
  $chkSha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($chk)).ToLowerInvariant()
  if ($chkSha -ne $shaAfter) { Fail ("post-write sha256 mismatch: wrote {0} but read {1} (backup kept at {2})" -f $shaAfter, $chkSha, $backupPath) }
  $applied = $true
}

$result = [ordered]@{
  time = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'); mode = $mode; file = $File
  old_pack_out = (Split-Path $oldDir -Parent); new_pack_out = $NewPackOut; new_dir_exists = $newDirExists
  before = [ordered]@{ sha256 = $shaBefore; size = $bytes.Length; lf = ($text.Split("`n").Count - 1); lines = $lines.Count; tail_nl = $tailNL }
  after = [ordered]@{ sha256 = $shaAfter; size = $newBytes.Length; lf = ($newText.Split("`n").Count - 1); lines = $newLines.Count }
  lines = [ordered]@{ L22 = $newLines[21]; L23 = $newLines[22]; L24 = $newLines[23]; L25 = $(if ($newLines.Count -gt 24) { $newLines[24] } else { '' }) }
  applied = $applied; backup = $backupPath
  sims = $simRows
  sims_all_pass = (@($simRows | Where-Object { -not $_.pass }).Count -eq 0)
}

if ($Json) { $outText = ($result | ConvertTo-Json -Depth 8) } else {
  $L = [System.Collections.Generic.List[string]]::new()
  $L.Add('# update-app rewrite (rewrite-update-app.ps1) mode=' + $mode)
  $L.Add(('file={0}' -f $File))
  $L.Add(('before: sha256={0} size={1} LF={2} lines={3} tail_nl={4}' -f $result.before.sha256, $result.before.size, $result.before.lf, $result.before.lines, $result.before.tail_nl))
  $L.Add(('after : sha256={0} size={1} LF={2} lines={3} (delta={4:+0;-0})' -f $result.after.sha256, $result.after.size, $result.after.lf, $result.after.lines, ($result.after.size - $result.before.size)))
  $L.Add('L22: ' + $result.lines.L22); $L.Add('L23: ' + $result.lines.L23); $L.Add('L24: ' + $result.lines.L24); $L.Add('L25: ' + $result.lines.L25)
  $L.Add(('old_pack_out={0} new_pack_out={1} new_dir_exists={2}' -f $result.old_pack_out, $result.new_pack_out, $result.new_dir_exists))
  if ($applied) { $L.Add('APPLIED backup=' + $backupPath) } else { $L.Add('DRY-RUN: nothing written') }
  if ($simRows.Count -gt 0) { $L.Add('sims (all_pass=' + $result.sims_all_pass + '):'); foreach ($s in $simRows) { $L.Add(('  [{0}] {1} :: out=[{2}] expected=[{3}] ({4})' -f $(if ($s.pass) { 'PASS' } else { 'FAIL' }), $s.name, $s.out, $s.expected, $s.note)) } }
  $outText = ($L -join "`n")
}

Write-Output $outText
if ($Sim -and -not $result.sims_all_pass) { exit 4 }
exit 0
