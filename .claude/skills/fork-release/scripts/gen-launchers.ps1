#Requires -Version 7.0
<#
.SYNOPSIS
  Generate the detached bundle.cmd / nsis.cmd launchers for a fork pack (fork.N / task id / paths parameterized).
.DESCRIPTION
  Writes <OutDir>\bundle.cmd (aioncore release build via cargo) and <OutDir>\nsis.cmd (AionUi NSIS pack via
  scripts/build-with-builder.js) and prints the WMI Win32_Process.Create launch templates (NOT executed here).
  Only writes those two files (refuses to overwrite a different existing file without -Force; an identical
  file is reported unchanged). Never starts a build, never runs update-app.cmd, never kills processes.
  The launchers are plain cmd.exe scripts: they write <name>.start.iso / <name>.log / <name>.exit / <name>.end
  (bundle: start.iso/log/exit/end; nsis: start/log/exit/end) markers under -OutDir and set the same
  environment as the fork.82/fork.83 packs (RUSTUP_HOME/CARGO_HOME/CARGO_TARGET_DIR offline, sccache,
  AIONUI_HUB_SKIP=1, AIONUI_BUILD_OUT_DIR=, AIONUI_BACKEND_LOCAL_BUNDLE_DIR, AIONUI_PACK_OUT_DIR, proxy).
.PARAMETER TaskId          pack task number (e.g. 1630) — used for p<NNNN> dir names
.PARAMETER ForkShort       fork short name, forkN (e.g. fork84)
.PARAMETER Root            release root (default D:\AionUi)
.PARAMETER OutDir          marker/log directory (default %TEMP%\p<TaskId>)
.PARAMETER AionCoreSrcDir  default <Root>\.build\aioncore-src-p<TaskId>
.PARAMETER BundleDir       default <Root>\.build\aioncore-bundle-p<TaskId>
.PARAMETER PackOutDir      default <Root>\.build\pack-out-p<TaskId>-<ForkShort>
.PARAMETER AionUiDir       default <Root>\AionUi
.PARAMETER ProxyUrl        http(s)_proxy value for nsis.cmd (default http://127.0.0.1:7897; empty = omit the proxy lines)
.PARAMETER NodeDir         first PATH entry for nsis.cmd (default C:\Program Files\nodejs)
.PARAMETER BunDir          bun dir for nsis.cmd PATH (default <LOCALAPPDATA>\Microsoft\WinGet\Packages\Oven-sh.Bun_Microsoft.Winget.Source_8wekyb3d8bbwe\.bun-windows-x64)
.PARAMETER WinGetLinksDir  WinGet links dir for nsis.cmd PATH (default <LOCALAPPDATA>\Microsoft\WinGet\Links)
.PARAMETER Force           overwrite an existing launcher with different content
.EXAMPLE
  pwsh -NoProfile -File gen-launchers.ps1 -TaskId 1700 -ForkShort fork84 -OutDir D:\AionUi\.build\tmp\p1700
Exit: 0 ok; 1 refused (existing file differs and no -Force); 2 bad arguments.
#>
param(
  [Parameter(Mandatory)][int]$TaskId,
  [Parameter(Mandatory)][string]$ForkShort,
  [string]$Root = 'D:\AionUi',
  [string]$OutDir = '',
  [string]$AionCoreSrcDir = '',
  [string]$BundleDir = '',
  [string]$PackOutDir = '',
  [string]$AionUiDir = '',
  [string]$ProxyUrl = 'http://127.0.0.1:7897',
  [string]$NodeDir = 'C:\Program Files\nodejs',
  [string]$BunDir = '',
  [string]$WinGetLinksDir = '',
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
if ($TaskId -le 0) { Write-Host '[ERROR] -TaskId must be > 0'; exit 2 }
if ($ForkShort -notmatch '^fork\d+$') { Write-Host "[ERROR] -ForkShort must look like forkN (got: $ForkShort)"; exit 2 }
$Root = $Root.TrimEnd('\')
if (-not $OutDir) { $OutDir = Join-Path $env:TEMP ("p{0}" -f $TaskId) }
if (-not $AionCoreSrcDir) { $AionCoreSrcDir = Join-Path $Root ("\.build\aioncore-src-p{0}" -f $TaskId) }
if (-not $BundleDir) { $BundleDir = Join-Path $Root ("\.build\aioncore-bundle-p{0}" -f $TaskId) }
if (-not $PackOutDir) { $PackOutDir = Join-Path $Root ("\.build\pack-out-p{0}-{1}" -f $TaskId, $ForkShort) }
if (-not $AionUiDir) { $AionUiDir = Join-Path $Root 'AionUi' }
if (-not $BunDir) { $BunDir = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Oven-sh.Bun_Microsoft.Winget.Source_8wekyb3d8bbwe\.bun-windows-x64' }
if (-not $WinGetLinksDir) { $WinGetLinksDir = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links' }
$targetSlash = (($Root -replace '\\', '/') + '/.build/aioncore-target')

$bundleLines = @(
  '@echo off',
  ('set "RUSTUP_HOME=' + $Root + '\.tools\rust"'),
  ('set "CARGO_HOME=' + $Root + '\.tools\rust"'),
  ('set "CARGO_TARGET_DIR=' + $targetSlash + '"'),
  'set "CARGO_NET_OFFLINE=true"',
  ('set "SCCACHE_DIR=' + $Root + '\.build\sccache"'),
  ('set "PATH=' + $Root + '\.tools\sccache;' + $Root + '\.tools\rust\bin;%PATH%"'),
  ('cd /d "' + $AionCoreSrcDir + '"'),
  ('> "' + $OutDir + '\bundle.start.iso" echo %DATE% %TIME%'),
  ('cargo build --release > "' + $OutDir + '\bundle.log" 2>&1'),
  ('> "' + $OutDir + '\bundle.exit" echo exit=%ERRORLEVEL%'),
  ('> "' + $OutDir + '\bundle.end" echo done')
)
$nsisLines = [System.Collections.Generic.List[string]]::new()
$nsisLines.Add('@echo off')
$nsisLines.Add('set "PATH=' + $NodeDir + ';' + $BunDir + ';' + $WinGetLinksDir + ';' + $Root + '\.tools\rust\bin;' + $Root + '\.tools\sccache;%PATH%"')
if ($ProxyUrl) {
  foreach ($v in 'http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY') { $nsisLines.Add('set "' + $v + '=' + $ProxyUrl + '"') }
}
$nsisLines.Add('> "' + $OutDir + '\nsis.start" echo %DATE% %TIME%')
$nsisLines.Add('cd /d "' + $AionUiDir + '"')
$nsisLines.Add('set "AIONUI_HUB_SKIP=1"')
$nsisLines.Add('set "AIONUI_BUILD_OUT_DIR="')
$nsisLines.Add('set "AIONUI_BACKEND_LOCAL_BUNDLE_DIR=' + $BundleDir + '"')
$nsisLines.Add('set "AIONUI_PACK_OUT_DIR=' + $PackOutDir + '"')
$nsisLines.Add('node scripts/build-with-builder.js x64 --win --x64 > "' + $OutDir + '\nsis.log" 2>&1')
$nsisLines.Add('> "' + $OutDir + '\nsis.exit" echo exit=%ERRORLEVEL%')
$nsisLines.Add('> "' + $OutDir + '\nsis.end" echo %DATE% %TIME%')

if (-not (Test-Path -LiteralPath $OutDir)) { $null = New-Item -ItemType Directory -Path $OutDir -Force }
$enc = New-Object System.Text.UTF8Encoding($false)
$refused = $false
$summary = @()
$bundleText = ($bundleLines -join "`n") + "`n"
$nsisText = (($nsisLines.ToArray()) -join "`n") + "`n"
foreach ($pair in @(@('bundle.cmd', $bundleText), @('nsis.cmd', $nsisText))) {
  $name = $pair[0]; $text = $pair[1]
  $path = Join-Path $OutDir $name
  $bytes = $enc.GetBytes($text)
  $sha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
  if (Test-Path -LiteralPath $path) {
    $old = [IO.File]::ReadAllBytes($path)
    $oldSha = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($old)).ToLowerInvariant()
    if ($oldSha -eq $sha) { $summary += ('{0}: unchanged sha256={1} bytes={2}' -f $path, $sha, $bytes.Length); continue }
    if (-not $Force) { [Console]::Error.WriteLine('ERROR: exists with different content (use -Force to overwrite): ' + $path); $refused = $true; continue }
  }
  [IO.File]::WriteAllBytes($path, $bytes)
  $summary += ('{0}: written sha256={1} bytes={2}' -f $path, $sha, $bytes.Length)
}
if ($refused) { exit 1 }
$summary | ForEach-Object { Write-Output $_ }
Write-Output ''
Write-Output 'WMI detached launch templates (NOT executed by this script; run manually from PowerShell):'
Write-Output ('  bundle: $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ''cmd.exe /c "' + (Join-Path $OutDir 'bundle.cmd') + '"''; CurrentDirectory = ''' + (Join-Path $Root '.build') + ''' }')
Write-Output ('          wait for "' + (Join-Path $OutDir 'bundle.start.iso') + '" then "' + (Join-Path $OutDir 'bundle.exit') + '" (log: bundle.log)')
Write-Output ('  nsis  : $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ''cmd.exe /c "' + (Join-Path $OutDir 'nsis.cmd') + '"''; CurrentDirectory = ''' + $AionUiDir + ''' }')
Write-Output ('          wait for "' + (Join-Path $OutDir 'nsis.start') + '" then "' + (Join-Path $OutDir 'nsis.exit') + '" (log: nsis.log)')
exit 0
