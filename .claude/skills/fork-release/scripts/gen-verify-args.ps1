#Requires -Version 7.0
<#
.SYNOPSIS
  Build verify-fork-pack.ps1 string arguments (-AsarStrings / -AionCoreStrings) from candidates JSON (READ-ONLY).
.DESCRIPTION
  Reads the A (asar) and C (aioncore) candidates JSON files that probe-asar.py / probe-core.py consume:
    list = regression (file order) + recommended ids (in the "recommended" array order; each id must exist in groups)
  Then asserts: non-empty, no duplicates, no ASCII comma in any string (verify-fork-pack.ps1 splits on ',').
  With -ProbeAsarJson / -ProbeCoreJson (the probe --json-out files) it also asserts that every recommended id is
  OK there (new_line > 0 and old_line == 0); a not-OK or missing entry is an error (exit 1) — finalizing the list
  is never silently done on zero-count candidates.
  Prints counts, the comma-joined strings and (when -PackPath is given) a ready-to-paste verify command.
  With -WrapperOut it writes a self-contained verify-run.ps1 wrapper (string arrays + ARGS_CHECK + verify call +
  log redirect) that can be run as-is. Writes only -OutFile / -WrapperOut; never runs verify or any build.
.PARAMETER AsarCandidates   candidates JSON for app.asar (probe-asar.py format)
.PARAMETER CoreCandidates   candidates JSON for aioncore.exe (probe-core.py format)
.PARAMETER ProbeAsarJson    optional probe-asar.py --json-out result (recommended ids must be ok there)
.PARAMETER ProbeCoreJson    optional probe-core.py --json-out result (recommended ids must be ok there)
.PARAMETER PackPath         installer path for the emitted verify command (e.g. D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\AionUi-<ver>-win-x64.exe)
.PARAMETER BundlePath       aioncore bundle dir
.PARAMETER PrevPackOut      previous pack-out dir (prev asar / prev core baseline)
.PARAMETER UpdateAppCmd     update-app.cmd path (default D:\AionUi\update-app.cmd)
.PARAMETER AionCoreCommit   AionCore build commit sha (verify -AionCoreCommit)
.PARAMETER VerifyScript     verify-fork-pack.ps1 path (default: <repo>/scripts/verify-fork-pack.ps1)
.PARAMETER KeepRepoClean    do NOT pass -SkipRepoClean in the emitted command (default: -SkipRepoClean is emitted, as in fork.82/fork.83)
.PARAMETER LogFile          log path embedded in the wrapper (default: verify.log next to the wrapper)
.PARAMETER WrapperOut       write a runnable verify-run.ps1 wrapper to this path
.PARAMETER OutFile          write the report text to this path (optional)
.PARAMETER Json             emit JSON instead of text
.EXAMPLE
  pwsh -NoProfile -File gen-verify-args.ps1 -AsarCandidates examples\fork83-asar-candidates.json -CoreCandidates examples\fork83-core-candidates.json `
    -ProbeAsarJson probe-asar.json -ProbeCoreJson probe-core.json -PackPath <exe> -BundlePath <bundle> -PrevPackOut <prev> -AionCoreCommit <sha> `
    -WrapperOut <dir>\verify-run.ps1 -LogFile <dir>\verify.log -OutFile <dir>\verify-args.txt
Exit: 0 ok; 1 validation error (missing input, unknown id, duplicate, ASCII comma, probe not OK).
#>
param(
  [Parameter(Mandatory)][string]$AsarCandidates,
  [Parameter(Mandatory)][string]$CoreCandidates,
  [string]$ProbeAsarJson = '',
  [string]$ProbeCoreJson = '',
  [string]$PackPath = '',
  [string]$BundlePath = '',
  [string]$PrevPackOut = '',
  [string]$UpdateAppCmd = 'D:\AionUi\update-app.cmd',
  [string]$AionCoreCommit = '',
  [string]$VerifyScript = '',
  [switch]$KeepRepoClean,
  [string]$LogFile = '',
  [string]$WrapperOut = '',
  [string]$OutFile = '',
  [switch]$Json
)
$ErrorActionPreference = 'Stop'

function Fail([string]$msg) { [Console]::Error.WriteLine('ERROR: ' + $msg); exit 1 }

function Read-JsonFile([string]$p, [string]$label) {
  if (-not (Test-Path -LiteralPath $p)) { Fail ("missing {0}: {1}" -f $label, $p) }
  try { return (Get-Content -LiteralPath $p -Raw -Encoding utf8 | ConvertFrom-Json) } catch { Fail ("bad JSON in {0}: {1} ({2})" -f $label, $p, $_.Exception.Message) }
}

function Build-List($cand, [string]$label, $probe) {
  $reg = @()
  if ($cand.PSObject.Properties.Name -contains 'regression') { $reg = @($cand.regression | ForEach-Object { [string]$_ }) }
  $items = @{}
  foreach ($g in @($cand.groups)) {
    foreach ($it in @($g.items)) { $items[[string]$it.id] = [string]$it.s }
  }
  $rec = @()
  if ($cand.PSObject.Properties.Name -contains 'recommended') { $rec = @($cand.recommended | ForEach-Object { [string]$_ }) }
  $unknown = @($rec | Where-Object { -not $items.ContainsKey($_) })
  if ($unknown.Count -gt 0) { Fail ("{0}: recommended id(s) not found in groups: {1}" -f $label, ($unknown -join ', ')) }
  $list = [System.Collections.Generic.List[string]]::new()
  foreach ($s in $reg) { $list.Add($s) }
  foreach ($id in $rec) { $list.Add($items[$id]) }
  if ($list.Count -eq 0) { Fail ("{0}: empty string list" -f $label) }
  $badComma = @($list | Where-Object { $_.Contains(',') })
  $uniq = @($list | ForEach-Object { $_.Trim() } | Sort-Object -Unique)
  if ($badComma.Count -gt 0) { Fail ("{0}: string(s) contain an ASCII comma (verify splits on ','): {1}" -f $label, (($badComma | ForEach-Object { $_.Substring(0, [Math]::Min(70, $_.Length)) }) -join ' | ')) }
  if ($uniq.Count -ne $list.Count) { Fail ("{0}: duplicate strings after trim (total={1} unique={2})" -f $label, $list.Count, $uniq.Count) }
  # optional: probe result must confirm every recommended id is OK (new>0 & old==0)
  $probeBad = @()
  if ($probe) {
    $pr = @{}
    if ($probe.PSObject.Properties.Name -contains 'recommended') { foreach ($r in @($probe.recommended)) { $pr[[string]$r.id] = $r } }
    foreach ($id in $rec) {
      if (-not $pr.ContainsKey($id)) { $probeBad += ($id + '(missing)'); continue }
      $row = $pr[$id]
      if (-not ($row.ok -eq $true)) { $probeBad += ($id + '=' + [string]$row.state) }
    }
    if ($probeBad.Count -gt 0) { Fail ("{0}: probe result does not confirm recommended ids (new>0 & old==0): {1}" -f $label, ($probeBad -join ', ')) }
  }
  return [pscustomobject]@{ Total = $list.Count; Regression = $reg.Count; Recommended = $rec.Count; Unique = $uniq.Count; BadComma = $badComma.Count; List = @($list.ToArray()); RecommendedIds = $rec; ProbeChecked = [bool]$probe }
}

$pa = $null; $pc = $null
if ($ProbeAsarJson) { $pa = Read-JsonFile $ProbeAsarJson 'ProbeAsarJson' }
if ($ProbeCoreJson) { $pc = Read-JsonFile $ProbeCoreJson 'ProbeCoreJson' }
$ca = Read-JsonFile $AsarCandidates 'AsarCandidates'
$cc = Read-JsonFile $CoreCandidates 'CoreCandidates'
$A = Build-List $ca 'asar' $pa
$C = Build-List $cc 'aioncore' $pc

if (-not $VerifyScript) {
  $repoRoot = Split-Path (Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent) -Parent
  $VerifyScript = Join-Path $repoRoot 'scripts\verify-fork-pack.ps1'
}
$asarStr = ($A.List -join ',')
$coreStr = ($C.List -join ',')
$argsCheck = ("ARGS_CHECK asar={0}/{1} core={2}/{3} badCommaA={4} badCommaC={5} regA={6} recA={7} regC={8} recC={9}" -f $A.Total, $A.Unique, $C.Total, $C.Unique, $A.BadComma, $C.BadComma, $A.Regression, $A.Recommended, $C.Regression, $C.Recommended)

$cmdLine = ''
if ($PackPath -or $BundlePath -or $PrevPackOut -or $AionCoreCommit) {
  if (-not ($PackPath -and $BundlePath -and $PrevPackOut -and $AionCoreCommit)) { Fail 'VERIFY_CMD needs all of -PackPath -BundlePath -PrevPackOut -AionCoreCommit (or none of them)' }
  $cmdParts = @('pwsh', '-NoProfile', '-File', ('"' + $VerifyScript + '"'), '-PackPath', ('"' + $PackPath + '"'), '-BundlePath', ('"' + $BundlePath + '"'), '-PrevPackOut', ('"' + $PrevPackOut + '"'), '-UpdateAppCmd', ('"' + $UpdateAppCmd + '"'), '-AionCoreCommit', $AionCoreCommit, '-AsarStrings', ('"' + $asarStr + '"'), '-AionCoreStrings', ('"' + $coreStr + '"'))
  if (-not $KeepRepoClean) { $cmdParts += '-SkipRepoClean' }
  $cmdLine = ($cmdParts -join ' ')
}

$wrapperText = ''
if ($WrapperOut) {
  function PsQuote([string]$s) { return ("'" + $s.Replace("'", "''") + "'") }
  $aLines = @($A.List | ForEach-Object { '  ' + (PsQuote $_) })
  $cLines = @($C.List | ForEach-Object { '  ' + (PsQuote $_) })
  $logPath = if ($LogFile) { $LogFile } else { Join-Path (Split-Path -Parent $WrapperOut) 'verify.log' }
  $verifySlice = @()
  if ($cmdLine) {
    $verifySlice = @(
      ('$verifyArgs = @('),
      ("  '-NoProfile', '-File', " + (PsQuote $VerifyScript) + ','),
      ("  '-PackPath', " + (PsQuote $PackPath) + ','),
      ("  '-BundlePath', " + (PsQuote $BundlePath) + ','),
      ("  '-PrevPackOut', " + (PsQuote $PrevPackOut) + ','),
      ("  '-UpdateAppCmd', " + (PsQuote $UpdateAppCmd) + ','),
      ("  '-AionCoreCommit', " + (PsQuote $AionCoreCommit) + ','),
      ("  '-AsarStrings', `$asarStr,"),
      ("  '-AionCoreStrings', `$coreStr" + $(if (-not $KeepRepoClean) { ',' } else { '' })),
      $(if (-not $KeepRepoClean) { "  '-SkipRepoClean'" } else { '' }),
      ')'
    ) | Where-Object { $_ -ne '' }
    $verifySlice += @(
      ("Write-Host ('VERIFY_CMD: pwsh ' + (`$verifyArgs -join ' '))"),
      ('& pwsh @verifyArgs *> ' + (PsQuote $logPath)),
      ('$code = $LASTEXITCODE'),
      ('Write-Host "VERIFY_EXIT=$code"'),
      ('exit $code')
    )
  } else {
    $verifySlice = @('Write-Host ''(no verify command emitted: pass -PackPath -BundlePath -PrevPackOut -AionCoreCommit to embed one)''')
  }
  $w = @()
  $w += '# verify-run.ps1 — generated by gen-verify-args.ps1 (read-only verifier wrapper; edit the candidates JSON and regenerate instead of hand-editing)'
  $w += '$ErrorActionPreference = ''Stop'''
  $w += '$asar = @('
  $w += $aLines
  $w += ')'
  $w += '$core = @('
  $w += $cLines
  $w += ')'
  $w += '$badA = @($asar | Where-Object { $_.Contains('','') })'
  $w += '$badC = @($core | Where-Object { $_.Contains('','') })'
  $w += '$uA = @($asar | ForEach-Object { $_.Trim() } | Sort-Object -Unique)'
  $w += '$uC = @($core | ForEach-Object { $_.Trim() } | Sort-Object -Unique)'
  $w += ("`$fmt = 'ARGS_CHECK asar={0}/{1} core={2}/{3} badCommaA={4} badCommaC={5} regA=" + $A.Regression + ' recA=' + $A.Recommended + ' regC=' + $C.Regression + ' recC=' + $C.Recommended + "'")
  $w += 'Write-Host ($fmt -f $asar.Count, $uA.Count, $core.Count, $uC.Count, $badA.Count, $badC.Count)'
  $w += ('if ($asar.Count -ne ' + $A.Total + ' -or $core.Count -ne ' + $C.Total + ' -or $uA.Count -ne ' + $A.Unique + ' -or $uC.Count -ne ' + $C.Unique + ' -or $badA.Count -gt 0 -or $badC.Count -gt 0) { throw ''ARG_CHECK_FAILED'' }')
  $w += '$asarStr = ($asar -join '','')'
  $w += '$coreStr = ($core -join '','')'
  $w += $verifySlice
  $wrapperText = ($w -join "`n") + "`n"
  $wd = Split-Path -Parent $WrapperOut
  if ($wd -and -not (Test-Path -LiteralPath $wd)) { $null = New-Item -ItemType Directory -Path $wd -Force }
  [IO.File]::WriteAllText($WrapperOut, $wrapperText, (New-Object System.Text.UTF8Encoding($false)))
}

$result = [ordered]@{
  asar = [ordered]@{ total = $A.Total; regression = $A.Regression; recommended = $A.Recommended; unique = $A.Unique; bad_comma = $A.BadComma; probe_checked = $A.ProbeChecked; ids = $A.RecommendedIds }
  core = [ordered]@{ total = $C.Total; regression = $C.Regression; recommended = $C.Recommended; unique = $C.Unique; bad_comma = $C.BadComma; probe_checked = $C.ProbeChecked; ids = $C.RecommendedIds }
  args_check = $argsCheck
  asar_strings = $asarStr
  core_strings = $coreStr
  verify_cmd = $cmdLine
  wrapper_out = $WrapperOut
  log_file = $LogFile
}
if ($Json) {
  $outText = ($result | ConvertTo-Json -Depth 8)
} else {
  $L = [System.Collections.Generic.List[string]]::new()
  $L.Add('# verify args (gen-verify-args.ps1, read-only)')
  $L.Add($argsCheck)
  $L.Add(('asar: total={0} = regression {1} + recommended {2} ; probe_checked={3}' -f $A.Total, $A.Regression, $A.Recommended, $A.ProbeChecked))
  $L.Add(('core: total={0} = regression {1} + recommended {2} ; probe_checked={3}' -f $C.Total, $C.Regression, $C.Recommended, $C.ProbeChecked))
  $L.Add('ASAR_STRINGS=' + $asarStr)
  $L.Add('CORE_STRINGS=' + $coreStr)
  if ($cmdLine) { $L.Add('VERIFY_CMD: ' + $cmdLine) }
  if ($WrapperOut) { $L.Add('wrapper: ' + $WrapperOut) }
  $outText = ($L -join "`n")
}
if ($OutFile) {
  $od = Split-Path -Parent $OutFile
  if ($od -and -not (Test-Path -LiteralPath $od)) { $null = New-Item -ItemType Directory -Path $od -Force }
  [IO.File]::WriteAllText($OutFile, $outText + "`n", (New-Object System.Text.UTF8Encoding($false)))
}
Write-Output $outText
exit 0
