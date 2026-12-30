#Requires -Version 7.0
<#
.SYNOPSIS
  Fork release state collector (READ-ONLY) for the fork-release skill.
.DESCRIPTION
  Collects: 3 repos (HEAD/branch/origin/ahead/dirty), package.json version, update-app.cmd rollback chain,
  docs/fork placeholders, .build targets, environment (drives/proxy/processes) and tool versions.
  Writes nothing except -OutFile (UTF-8, no BOM). Never writes to repos, update-app.cmd or D:\AionUi\App.
  Exit: 0 normally; 2 when blockers exist and -Strict is set.
.PARAMETER Root
  Release root (default D:\AionUi; repos aionrs/AionCore/AionUi, .build and update-app.cmd live below it).
.PARAMETER TaskId
  Release task number (e.g. 1630); used to flag target-like .build dirs for this task.
.PARAMETER Branch
  Upstream branch name (default maintain/v2.2.x).
.PARAMETER OutFile
  Write the report (Markdown or JSON) to this path; stdout still receives the same text.
.PARAMETER Json
  Emit JSON instead of Markdown.
.PARAMETER Strict
  Exit 2 when any blocker is found (residual compile processes, missing/unguarded update-app chain, D: < 200 GiB ...).
.PARAMETER SkipNet
  Skip the 127.0.0.1:7897 TCP probe (faster/offline); env.proxy_7897 becomes "skipped".
.EXAMPLE
  pwsh -NoProfile -File .claude/skills/fork-release/scripts/collect-release-state.ps1 -TaskId 1630 -Strict -OutFile "$env:TEMP\p1630\collect.md"
#>
param(
  [string]$Root = 'D:\AionUi',
  [int]$TaskId = 0,
  [string]$Branch = 'maintain/v2.2.x',
  [string]$OutFile = '',
  [switch]$Json,
  [switch]$Strict,
  [switch]$SkipNet
)

$ErrorActionPreference = 'Continue'
$warn = [System.Collections.Generic.List[string]]::new()
$block = [System.Collections.Generic.List[string]]::new()

function Run([string]$exe, [string[]]$a) {
  $o = & $exe @a 2>$null
  return [pscustomobject]@{ Out = (($o | Out-String).Trim()); Code = $LASTEXITCODE }
}
function GitOut([string]$repo, [string[]]$a) { return Run 'git' (@('-C', $repo) + $a) }

# --- repos ---
$originRef = 'origin/' + $Branch
$repos = @()
foreach ($item in @(@('aionrs', (Join-Path $Root 'aionrs')), @('AionCore', (Join-Path $Root 'AionCore')), @('AionUi', (Join-Path $Root 'AionUi')))) {
  $name = $item[0]; $path = $item[1]
  if (-not (Test-Path -LiteralPath $path)) { $block.Add("$name repo missing: $path"); $repos += [pscustomobject]@{ name = $name; path = $path; exists = $false }; continue }
  $head = (GitOut $path @('rev-parse', 'HEAD')).Out
  $short = (GitOut $path @('rev-parse', '--short', 'HEAD')).Out
  $branch = (GitOut $path @('rev-parse', '--abbrev-ref', 'HEAD')).Out
  $origin = (GitOut $path @('rev-parse', '--short', $originRef)).Out
  $cnt = (GitOut $path @('rev-list', '--count', ($originRef + '..HEAD'))).Out
  $stRaw = (GitOut $path @('status', '--porcelain=v1')).Out
  $st = @($stRaw -split "`r?`n" | Where-Object { $_ -and $_.Trim() })
  $tracked = @($st | Where-Object { -not $_.StartsWith('?? ') } | ForEach-Object { $_.Trim() })
  $untracked = @($st | Where-Object { $_.StartsWith('?? ') } | ForEach-Object { $_.Substring(3).Trim() })
  if ($tracked.Count -gt 0) { $warn.Add(("{0}: {1} tracked change(s): {2}" -f $name, $tracked.Count, (($tracked | Select-Object -First 6) -join ' ; '))) }
  if ($branch -ne $Branch) { $warn.Add(("{0}: branch is '{1}' (expected {2})" -f $name, $branch, $Branch)) }
  $repos += [pscustomobject]@{ name = $name; path = $path; exists = $true; head = $head; short = $short; branch = $branch; origin_short = $origin; ahead = [int]$cnt; dirty_total = $st.Count; tracked_changed = $tracked.Count; tracked_sample = $tracked; untracked = $untracked }
}

# --- package.json ---
$uiVer = ''
$pkgPath = Join-Path (Join-Path $Root 'AionUi') 'package.json'
if (Test-Path -LiteralPath $pkgPath) { $uiVer = [string](Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json).version }

# --- update-app.cmd ---
$uaPath = Join-Path $Root 'update-app.cmd'
$ua = [ordered]@{ path = $uaPath; exists = $false; sha256 = ''; size = 0; lf = 0; crlf = 0; bom = $false; tail_nl = $false; total_lines = 0; line22 = ''; line23 = ''; line24 = ''; line22_dir = ''; line22_dir_exists = $false; unguarded_lines = @(); guarded_ok = $false }
if (Test-Path -LiteralPath $uaPath) {
  $bytes = [IO.File]::ReadAllBytes($uaPath)
  $sha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
  $text = [Text.Encoding]::UTF8.GetString($bytes)
  $lines = @($text -split "`n")
  $ua.exists = $true; $ua.sha256 = $sha; $ua.size = $bytes.Length; $ua.lf = $text.Split("`n").Count - 1; $ua.crlf = $text.Split("`r`n").Count - 1; $ua.bom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF); $ua.tail_nl = $text.EndsWith("`n"); $ua.total_lines = $lines.Count
  if ($lines.Count -gt 22) { $ua.line22 = $lines[21]; $ua.line23 = $lines[22]; $ua.line24 = $lines[23] }
  if ($lines.Count -ge 22) {
    $m = [regex]::Match($lines[21], '^set "PACKSRC=(.+)"$')
    if ($m.Success) { $ua.line22_dir = $m.Groups[1].Value.TrimEnd('\'); $ua.line22_dir_exists = (Test-Path -LiteralPath (Join-Path $ua.line22_dir 'AionUi.exe')) } else { $block.Add('update-app.cmd line22 is not set "PACKSRC=..." shaped') }
  }
  $pfx = 'if not exist "%PACKSRC%\AionUi.exe" '
  $ung = @()
  for ($i = 22; $i -lt $lines.Count; $i++) { if ($lines[$i].Contains('set "PACKSRC=') -and -not $lines[$i].StartsWith($pfx, [StringComparison]::Ordinal)) { $ung += ($i + 1) } }
  $ua.unguarded_lines = $ung
  $ua.guarded_ok = ($lines.Count -gt 22 -and $lines[22].StartsWith($pfx, [StringComparison]::Ordinal) -and $ung.Count -eq 0)
  if (-not $ua.guarded_ok) { $block.Add("update-app.cmd rollback chain not guarded (line23 prefix / unguarded lines=$($ung -join ','))") }
  if ($ua.line22_dir -and -not $ua.line22_dir_exists) { $warn.Add("update-app.cmd line22 dir missing AionUi.exe: $($ua.line22_dir)") }
} else { $block.Add("update-app.cmd missing: $uaPath") }

# --- docs/fork placeholders ---
$phFiles = [ordered]@{}
$phTotal = 0
$docsFork = Join-Path (Join-Path $Root 'AionUi') 'docs\fork'
if (Test-Path -LiteralPath $docsFork) {
  foreach ($f in Get-ChildItem -LiteralPath $docsFork -Recurse -File -Filter '*.md') {
    $t = [IO.File]::ReadAllText($f.FullName)
    $c = ([regex]::Matches($t, '待回填（')).Count
    if ($c -gt 0) { $phFiles[$f.FullName.Substring($docsFork.Length).TrimStart('\')] = $c; $phTotal += $c }
  }
} else { $warn.Add("docs/fork missing: $docsFork") }

# --- .build ---
$buildRoot = Join-Path $Root '.build'
$b = [ordered]@{ root = $buildRoot; exists = (Test-Path -LiteralPath $buildRoot); top_dirs = 0; pack_out_count = 0; recent_pack_out = @(); task_matches = @() }
if ($b.exists) {
  $dirs = @(Get-ChildItem -LiteralPath $buildRoot -Directory -ErrorAction SilentlyContinue)
  $b.top_dirs = $dirs.Count
  $po = @($dirs | Where-Object { $_.Name -like 'pack-out-p*' })
  $b.pack_out_count = $po.Count
  $b.recent_pack_out = @($po | Sort-Object LastWriteTime -Descending | Select-Object -First 3 | ForEach-Object { $_.Name })
  if ($TaskId -gt 0) {
    $tf = @($dirs | Where-Object { $_.Name -match ("p{0}(\D|$)" -f $TaskId) } | ForEach-Object { $_.Name })
    $b.task_matches = $tf
    if ($tf.Count -gt 0) { $warn.Add(("target-like dirs exist for task {0}: {1}" -f $TaskId, ($tf -join ', '))) }
  }
}

# --- environment ---
$dDrive = Get-PSDrive -Name D -ErrorAction SilentlyContinue
$cDrive = Get-PSDrive -Name C -ErrorAction SilentlyContinue
$dFree = if ($dDrive) { [math]::Round($dDrive.Free / 1GB, 2) } else { -1 }
$cFree = if ($cDrive) { [math]::Round($cDrive.Free / 1GB, 2) } else { -1 }
if ($dFree -ge 0 -and $dFree -lt 200) { $block.Add("D: free $dFree GiB < 200 GiB") }
if ($cFree -ge 0 -and $cFree -lt 10) { $warn.Add("C: free $cFree GiB < 10 GiB") }
$proxy = $null
if (-not $SkipNet) {
  $proxy = [bool](Test-NetConnection -ComputerName '127.0.0.1' -Port 7897 -WarningAction SilentlyContinue).TcpTestSucceeded
  if (-not $proxy) { $warn.Add('proxy 127.0.0.1:7897 TCP closed (gates need it; local pack does not)') }
}
$procNames = @('cargo', 'rustc', 'nextest', 'just', 'bun', 'makensis', 'sccache')
$procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $procNames -contains $_.ProcessName })
$procBy = @($procs | Group-Object ProcessName | Sort-Object Name | ForEach-Object { $_.Name + '=' + $_.Count })
if ($procs.Count -gt 0) { $block.Add("residual compile/build processes: $($procBy -join ', ')") }
$gateCount = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe' OR Name='cmd.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'gate-push|run-gate|aionui-gate' }).Count
if ($gateCount -gt 0) { $warn.Add("gate-push/run-gate process(es) running: $gateCount") }
$aionUiProcs = @(Get-Process -Name AionUi -ErrorAction SilentlyContinue).Count

# --- tools ---
$tools = [ordered]@{}
try { $tools.node = ((Run 'node' @('--version')).Out) } catch { $tools.node = '' }
try { $tools.bun = ((Run 'bun' @('--version')).Out) } catch { $tools.bun = '' }
try { $tools.pwsh = ((Run 'pwsh' @('-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()')).Out) } catch { $tools.pwsh = '' }
try { $tools.git = ((Run 'git' @('--version')).Out) } catch { $tools.git = '' }
$rustDir = Join-Path $Root '.tools\rust'
if (Test-Path -LiteralPath (Join-Path $rustDir 'bin\cargo.exe')) {
  $oldR = $env:RUSTUP_HOME; $oldC = $env:CARGO_HOME
  $env:RUSTUP_HOME = $rustDir; $env:CARGO_HOME = $rustDir
  try {
    $tools.cargo = ((Run (Join-Path $rustDir 'bin\cargo.exe') @('--version')).Out)
    $tools.rustc = ((Run (Join-Path $rustDir 'bin\rustc.exe') @('--version')).Out)
  } finally { $env:RUSTUP_HOME = $oldR; $env:CARGO_HOME = $oldC }
} else { $tools.cargo = ''; $tools.rustc = ''; $warn.Add("rust toolchain missing at $rustDir") }
$scc = Join-Path $Root '.tools\sccache\sccache.exe'
if (Test-Path -LiteralPath $scc) { $tools.sccache = ((Run $scc @('--version')).Out) } else { $tools.sccache = '' }

$verdict = if ($block.Count -gt 0) { 'BLOCK' } elseif ($warn.Count -gt 0) { 'OK-WITH-WARNINGS' } else { 'OK' }
$proxyShown = if ($SkipNet) { 'skipped' } else { $proxy }
$result = [ordered]@{
  time = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'); host = $env:COMPUTERNAME; root = $Root; task_id = $TaskId; branch = $Branch
  verdict = $verdict
  repos = $repos
  aionui_package_version = $uiVer
  update_app = $ua
  docs_fork_placeholders = [ordered]@{ pattern = '待回填（'; total = $phTotal; files = $phFiles }
  build = $b
  env = [ordered]@{ d_free_gib = $dFree; c_free_gib = $cFree; proxy_7897 = $proxyShown; compile_procs = @($procBy); gate_procs = $gateCount; aionui_app_procs = $aionUiProcs }
  tools = $tools
  warnings = @($warn); blockers = @($block)
}

if ($Json) {
  $outText = ($result | ConvertTo-Json -Depth 8)
} else {
  $L = [System.Collections.Generic.List[string]]::new()
  $L.Add('# fork release state (collect-release-state.ps1, read-only)')
  $L.Add(('time={0} host={1} root={2} taskId={3} verdict=**{4}**' -f $result.time, $result.host, $Root, $TaskId, $verdict))
  $L.Add('')
  $L.Add('| repo | HEAD | origin | ahead | dirty | tracked | untracked | branch |')
  $L.Add('| --- | --- | --- | --- | --- | --- | --- | --- |')
  foreach ($r in $repos) { if ($r.exists) { $L.Add(('| {0} | `{1}` | `{2}` | {3} | {4} | {5} | {6} | {7} |' -f $r.name, $r.short, $r.origin_short, $r.ahead, $r.dirty_total, $r.tracked_changed, @($r.untracked).Count, $r.branch)) } else { $L.Add("| $($r.name) | (missing) | | | | | | |") } }
  $L.Add('')
  $L.Add(('package.json version = `{0}`' -f $uiVer))
  $L.Add(('update-app.cmd sha256=`{0}` size={1} LF={2} CRLF={3} BOM={4} lines={5} guarded_ok={6} unguarded={7}' -f $ua.sha256, $ua.size, $ua.lf, $ua.crlf, $ua.bom, $ua.total_lines, $ua.guarded_ok, @($ua.unguarded_lines).Count))
  $L.Add(('  line22: {0}' -f $ua.line22)); $L.Add(('  line23: {0}' -f $ua.line23)); $L.Add(('  line24: {0}' -f $ua.line24))
  $L.Add(('  line22 dir exists(AionUi.exe)={0}' -f $ua.line22_dir_exists))
  $L.Add(('docs/fork 待回填（ total = {0} {1}' -f $phTotal, ($(if ($phFiles.Count -gt 0) { '(' + (($phFiles.Keys | ForEach-Object { $_ + ':' + $phFiles[$_] }) -join ', ') + ')' } else { '' }))))
  $L.Add(('.build exists={0} top_dirs={1} pack_out_count={2} recent=[{3}] task_matches=[{4}]' -f $b.exists, $b.top_dirs, $b.pack_out_count, ($b.recent_pack_out -join ', '), ($b.task_matches -join ', ')))
  $L.Add(('env: D_free={0} GiB, C_free={1} GiB, proxy_7897={2}, compile_procs=[{3}], gate_procs={4}, aionui_app_procs={5}' -f $dFree, $cFree, $proxyShown, ($procBy -join ', '), $gateCount, $aionUiProcs))
  $L.Add(('tools: node={0} bun={1} cargo={2} rustc={3} sccache={4} pwsh={5} git={6}' -f $tools.node, $tools.bun, $tools.cargo, $tools.rustc, $tools.sccache, $tools.pwsh, $tools.git))
  $L.Add('')
  if ($warn.Count -gt 0) { $L.Add('## warnings'); foreach ($w in $warn) { $L.Add('- WARN: ' + $w) } } else { $L.Add('## warnings: (none)') }
  if ($block.Count -gt 0) { $L.Add('## blockers'); foreach ($x in $block) { $L.Add('- BLOCK: ' + $x) } } else { $L.Add('## blockers: (none)') }
  $outText = ($L -join "`n")
}

if ($OutFile) { [IO.File]::WriteAllText($OutFile, $outText + "`n", (New-Object System.Text.UTF8Encoding($false))) }
Write-Output $outText
if ($Strict -and $block.Count -gt 0) { exit 2 }
exit 0
