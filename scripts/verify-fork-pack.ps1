#Requires -Version 5.1
<#
.SYNOPSIS
  Read-only verification for an AionUi fork release package (2.2.2-fork.N).
.DESCRIPTION
  Verifies installer/latest.yml/bundled aioncore/asar strings/update-app.cmd/ledger
  state without writing or modifying any file. Exits non-zero if any check fails.
  Section 5b also asserts the bundled managed node/npm runtime is complete (BUG-068):
  npm tree file count 2115, key npm files, npm package.json version 11.6.1, and
  `npx --version` == 11.6.1 executed with the bundled node.exe.

  Run this AFTER update-app.cmd has been repointed at the new pack-out directory:
  the default checks assert that update-app.cmd line 22 equals this AppDir.

  Typical usage:
    pwsh -NoProfile -File scripts/verify-fork-pack.ps1 `
      -PackPath  D:\AionUi\.build\pack-out-p890\AionUi-2.2.2-fork.53-win-x64.exe `
      -BundlePath D:\AionUi\.build\aioncore-bundle-p890 `
      -PrevPackOut D:\AionUi\.build\pack-out-p880

  Release-specific strings can be added with -Strings (checked in asar OR aioncore),
  -AsarStrings (asar only) or -AionCoreStrings (aioncore only). Values may be an array
  (`-AsarStrings @('a','b')`) or a comma-joined string (`-AsarStrings a,b` or
  `-AsarStrings "a,b"`): the script splits on commas, strips surrounding single/double
  quotes and whitespace, drops empty items and de-duplicates, so both forms behave the
  same (including when the argument was flattened by `pwsh -File`).

  Lightweight options (default behavior stays the full check):
    -SkipPrev        do not read/scan the previous pack (no old/delta string counts)
    -SkipStrings     skip the whole string-count section
    -OnlyGit         only report git HEAD/branch/clean/unpushed for both repos
    -LenientStrings  string-count failures are reported as [WARN] and do not fail the run
    -SkipGit         skip the git state section
    -AionCoreRepo    git repo inspected for AionCore (default D:\AionUi\AionCore); point it
                     at another clone/checkout (must contain .git) to run the AionCore
                     branch/build-commit checks against that repo's HEAD
    -AionCoreCommit  expected AionCore build commit (sha, 4-40 hex): replaces the AionCore
                     "working tree clean (tracked)" assertion with a "build commit exists"
                     check (HEAD == commit is reported as info only). Use it when the
                     package was built from an archive of a pushed commit while the
                     AionCore worktree is concurrently dirty or on another commit.
    -SkipAionCoreClean
                     skip only the AionCore working-tree-clean assertion (e.g. the repo is
                     being edited by someone else, or -AionCoreRepo has no .git checkout);
                     the AionUi clean check and every other check stay unchanged.
                     Default (neither option): both repos must be clean, same as before.
    -SkipRepoClean   skip only the working-tree-clean (tracked) assertion for both repos
                     (AionUi and AionCore). Branch checks, the build-commit/HEAD alignment
                     info and the unpushed info stay unchanged. The clean check only looks
                     at tracked changes (`git status --porcelain --untracked-files=no`);
                     untracked files are always info-only. Combine with -AionCoreCommit /
                     -AionCoreRepo when the worktree is concurrently edited.

  Note: the built-in exact counts (sessionDisplayMode=146, contextWindow=174, etc.) are
  release-coupled. When a release legitimately changes them, update the default list in
  this script (or pass -Strings / use -LenientStrings) and record it in the release report.
  Checks with `req = 'range'` accept an inclusive line-count range (min..max): the
  `turn-activity-tail` literal occurs 8 times byte-wise but rolldown alternates between
  merging and splitting its CSS/JS hits onto 1 or 2 lines (fork.63–66: 1/2/1/2), so it is
  asserted as 1–2 lines instead of a fixed count.
#>
[CmdletBinding()]
param(
  [string]$PackPath,
  [string]$BundlePath,
  [string]$AppDir,
  [string]$PrevPackOut,
  [string]$UpdateAppCmd = 'D:\AionUi\update-app.cmd',
  [string]$AionUiRepo = 'D:\AionUi\AionUi',
  [string]$AionCoreRepo = 'D:\AionUi\AionCore',
  [string]$AionCoreCommit = '',
  [string[]]$Strings = @(),
  [string[]]$AsarStrings = @(),
  [string[]]$AionCoreStrings = @(),
  [switch]$SkipGit,
  [switch]$SkipAionCoreClean,
  [switch]$SkipRepoClean,
  [switch]$SkipPrev,
  [switch]$SkipStrings,
  [switch]$OnlyGit,
  [switch]$LenientStrings
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:Failures = New-Object System.Collections.Generic.List[string]
$script:Checks = 0
$script:Warns = 0
$script:LenientMode = [bool]$LenientStrings

function Add-Check {
  param([bool]$Ok, [string]$Name, [string]$Detail = '', [bool]$Lenient = $false)
  $script:Checks++
  if ($Ok) {
    Write-Host ("[PASS] {0}{1}" -f $Name, $(if ($Detail) { " :: $Detail" } else { '' }))
  } elseif ($Lenient) {
    $script:Warns++
    Write-Host ("[WARN] {0}{1}" -f $Name, $(if ($Detail) { " :: $Detail" } else { '' }))
  } else {
    $script:Failures.Add($Name)
    Write-Host ("[FAIL] {0}{1}" -f $Name, $(if ($Detail) { " :: $Detail" } else { '' }))
  }
}

function Add-StringCheck {
  param([bool]$Ok, [string]$Name, [string]$Detail = '')
  Add-Check $Ok $Name $Detail -Lenient $script:LenientMode
}

function Write-Info {
  param([string]$Text)
  Write-Host ("[info] {0}" -f $Text)
}

function Normalize-StringList {
  param([string[]]$Values)
  $result = New-Object System.Collections.Generic.List[string]
  $seen = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
  if ($null -eq $Values) { return ,$result.ToArray() }
  foreach ($value in $Values) {
    if ($null -eq $value) { continue }
    foreach ($part in ([string]$value).Split(',')) {
      $item = $part.Trim()
      while ($item.Length -ge 2 -and (
          ($item[0] -eq [char]39 -and $item[$item.Length - 1] -eq [char]39) -or
          ($item[0] -eq [char]34 -and $item[$item.Length - 1] -eq [char]34))) {
        $item = $item.Substring(1, $item.Length - 2).Trim()
      }
      if ($item.Length -gt 0 -and $seen.Add($item)) { $result.Add($item) }
    }
  }
  return ,$result.ToArray()
}

$Strings = Normalize-StringList $Strings
$AsarStrings = Normalize-StringList $AsarStrings
$AionCoreStrings = Normalize-StringList $AionCoreStrings

$script:Latin1 = if ($PSVersionTable.PSVersion.Major -ge 6) { [Text.Encoding]::Latin1 } else { [Text.Encoding]::GetEncoding(28591) }

function Get-FileSha256Lower {
  param([string]$Path)
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-FileSha512Base64 {
  param([string]$Path)
  $sha = [Security.Cryptography.SHA512]::Create()
  $fs = [IO.File]::OpenRead($Path)
  try { $hash = $sha.ComputeHash($fs) } finally { $fs.Close(); $sha.Dispose() }
  return [Convert]::ToBase64String($hash)
}

function Count-LineContainsMany {
  param([string]$Path, [string[]]$Needles)
  $orig = New-Object System.Collections.Generic.List[string]
  $pat = New-Object System.Collections.Generic.List[string]
  foreach ($n in $Needles) {
    if (-not [string]::IsNullOrEmpty($n) -and -not $orig.Contains($n)) {
      $orig.Add($n)
      $pat.Add($script:Latin1.GetString([Text.Encoding]::UTF8.GetBytes($n)))
    }
  }
  $counts = New-Object int[] $orig.Count
  $chunkSize = 16MB
  $carry = ''
  $fs = [IO.File]::OpenRead($Path)
  try {
    $buf = New-Object byte[] $chunkSize
    while (($n = $fs.Read($buf, 0, $chunkSize)) -gt 0) {
      $s = $carry + $script:Latin1.GetString($buf, 0, $n)
      $parts = $s.Split("`n")
      $last = $parts.Length - 1
      for ($i = 0; $i -lt $last; $i++) {
        $line = $parts[$i]
        for ($j = 0; $j -lt $pat.Count; $j++) {
          if ($line.Contains($pat[$j])) { $counts[$j]++ }
        }
      }
      $carry = $parts[$last]
    }
    for ($j = 0; $j -lt $pat.Count; $j++) {
      if ($carry.Contains($pat[$j])) { $counts[$j]++ }
    }
  } finally { $fs.Close() }
  $result = @{}
  for ($j = 0; $j -lt $orig.Count; $j++) { $result[$orig[$j]] = $counts[$j] }
  return $result
}

function Read-AsarIndex {
  param([string]$Path)
  $fs = [IO.File]::OpenRead($Path)
  try {
    $br = New-Object IO.BinaryReader($fs)
    $null = $br.ReadUInt32()        # offset 0
    $headerSize = $br.ReadUInt32()  # offset 4
    $null = $br.ReadUInt32()        # offset 8
    $jsonLen = $br.ReadUInt32()     # offset 12
    $jsonBytes = $br.ReadBytes([int]$jsonLen)
    $json = [Text.Encoding]::UTF8.GetString($jsonBytes)
    return @{ Header = ($json | ConvertFrom-Json -Depth 100); Base = [int64](8 + $headerSize) }
  } finally { $fs.Close() }
}

function Get-AsarNode {
  param($Index, [string[]]$Parts)
  $node = $Index.Header
  foreach ($part in $Parts) {
    $prop = $node.files.PSObject.Properties[$part]
    if ($null -eq $prop) { return $null }
    $node = $prop.Value
  }
  return $node
}

function Get-AsarFileBytes {
  param([string]$AsarPath, $Index, $Node)
  $fs = [IO.File]::OpenRead($AsarPath)
  try {
    $null = $fs.Seek($Index.Base + [int64]$Node.offset, [IO.SeekOrigin]::Begin)
    $buf = New-Object byte[] ([int]$Node.size)
    $read = 0
    while ($read -lt $buf.Length) {
      $n = $fs.Read($buf, $read, $buf.Length - $read)
      if ($n -le 0) { break }
      $read += $n
    }
    return $buf
  } finally { $fs.Close() }
}

function Get-GitState {
  param([string]$Repo, [string]$Label, [string]$ExpectedCommit = '', [bool]$SkipClean = $false, [string]$SkipCleanOption = '-SkipAionCoreClean')
  Write-Host ''
  Write-Host "== Git: $Label ($Repo) =="
  if (-not (Test-Path -LiteralPath (Join-Path $Repo '.git'))) {
    if ($ExpectedCommit) {
      Add-Check $false "git:$Label repo exists" "$Repo (cannot verify -AionCoreCommit without a git checkout)"
    } elseif ($SkipClean) {
      Write-Info "$Label repo has no .git at $Repo; skipped ($SkipCleanOption)"
    } else {
      Add-Check $false "git:$Label repo exists" $Repo
    }
    return
  }
  $head = (& git -C $Repo rev-parse HEAD 2>&1 | Out-String).Trim()
  $branch = (& git -C $Repo branch --show-current 2>&1 | Out-String).Trim()
  $status = (& git -C $Repo status --porcelain 2>&1 | Out-String).Trim()
  $tracked = (& git -C $Repo status --porcelain --untracked-files=no 2>&1 | Out-String).Trim()
  $untracked = @($status -split "`r?`n" | Where-Object { $_ -match '^\?\?' })
  $origin = & git -C $Repo rev-parse --verify --quiet "origin/$branch" 2>$null
  $unpushed = if ($LASTEXITCODE -eq 0 -and $origin) { (& git -C $Repo rev-list --count "origin/$branch..HEAD" 2>&1 | Out-String).Trim() } else { 'n/a' }
  Write-Info "$Label HEAD=$head branch=$branch unpushed=$unpushed"
  if ($untracked.Count -gt 0) { Write-Info ("$Label untracked (info only, not part of the clean check): " + (($untracked | ForEach-Object { $_.Substring(2).Trim() }) -join ', ')) }
  Add-Check ($branch -eq 'maintain/v2.2.x') "git:$Label branch maintain/v2.2.x" $branch
  if ($ExpectedCommit) {
    $commitSpec = if ($ExpectedCommit -match '^[0-9a-fA-F]{4,40}$') { "$ExpectedCommit^{commit}" } else { $null }
    $resolved = if ($commitSpec) { (& git -C $Repo rev-parse --verify --quiet $commitSpec 2>$null | Out-String).Trim() } else { '' }
    Add-Check (-not [string]::IsNullOrEmpty($resolved)) "git:$Label build commit exists" $(if ($resolved) { $resolved } else { $ExpectedCommit })
    if ($resolved) { Write-Info ("$Label HEAD matches build commit: " + $(if ($head -eq $resolved) { 'True' } else { 'False' }) + " (expected=$ExpectedCommit)") }
  } elseif ($SkipClean) {
    Write-Info "$Label working tree clean check skipped ($SkipCleanOption)"
  } else {
    Add-Check ([string]::IsNullOrEmpty($tracked)) "git:$Label working tree clean (tracked)" $(if ($tracked) { $tracked -replace "`r?`n", '; ' } else { 'clean' })
  }
}

# ---------------------------------------------------------------------------
Write-Host '== AionUi fork package verification (read-only) =='
$failBefore = $script:Failures.Count

if ($OnlyGit) {
  Write-Host 'Mode: -OnlyGit (skip installer/asar/strings/update-app)'
  Get-GitState $AionUiRepo 'AionUi' -SkipClean ([bool]$SkipRepoClean) -SkipCleanOption '-SkipRepoClean'
  Get-GitState $AionCoreRepo 'AionCore' -ExpectedCommit $AionCoreCommit -SkipClean ([bool]($SkipAionCoreClean -or $SkipRepoClean)) -SkipCleanOption $(if ($SkipRepoClean) { '-SkipRepoClean' } else { '-SkipAionCoreClean' })
  Write-Host ''
  Write-Host ("== Summary: {0} checks, {1} failed, {2} warned ==" -f $script:Checks, ($script:Failures.Count - $failBefore), $script:Warns)
  if ($script:Failures.Count - $failBefore -gt 0) {
    foreach ($f in $script:Failures) { Write-Host ("FAILED: {0}" -f $f) }
    Write-Host 'RESULT: FAIL'
    exit 1
  }
  Write-Host 'RESULT: PASS'
  exit 0
}

if ([string]::IsNullOrWhiteSpace($PackPath) -or [string]::IsNullOrWhiteSpace($BundlePath)) {
  Write-Host '[FAIL] -PackPath and -BundlePath are required unless -OnlyGit is used'
  Write-Host 'RESULT: FAIL'
  exit 1
}

# 1. Installer
if (-not (Test-Path -LiteralPath $PackPath)) {
  Add-Check $false 'installer exists' $PackPath
  Write-Host ''
  Write-Host 'RESULT: FAIL (installer missing)'
  exit 1
}
$packDir = Split-Path -Parent (Resolve-Path -LiteralPath $PackPath).Path
$packItem = Get-Item -LiteralPath $PackPath
if (-not $AppDir) { $AppDir = Join-Path $packDir 'win-unpacked' }
$AppDir = (Resolve-Path -LiteralPath $AppDir).Path
$packSha = Get-FileSha256Lower $PackPath
Write-Host ''
Write-Host '== Installer =='
Write-Info ("path   = {0}" -f $packItem.FullName)
Write-Info ("size   = {0:N0} B ({0})" -f $packItem.Length)
Write-Info ("sha256 = {0}" -f $packSha)
$nameMatch = [regex]::Match($packItem.Name, '^AionUi-(.+)-win-x64\.exe$')
$expectedVersion = if ($nameMatch.Success) { $nameMatch.Groups[1].Value } else { $null }
Add-Check ($null -ne $expectedVersion) 'installer filename carries version' $(if ($expectedVersion) { $expectedVersion } else { $packItem.Name })
$expectedProductVersion = if ($expectedVersion -match '^(\d+\.\d+\.\d+)-fork\.\d+$') { $Matches[1] + '.0' } else { $null }

# 2. latest.yml
Write-Host ''
Write-Host '== latest.yml =='
$latestPath = Join-Path $packDir 'latest.yml'
if (-not (Test-Path -LiteralPath $latestPath)) {
  Add-Check $false 'latest.yml exists' $latestPath
} else {
  $latest = Get-Content -LiteralPath $latestPath -Raw
  $ymlVersion = [regex]::Match($latest, '(?m)^version:\s*(\S+)\s*$').Groups[1].Value
  $ymlSha512 = [regex]::Match($latest, '(?m)^sha512:\s*(\S+)\s*$').Groups[1].Value
  $actualSha512 = Get-FileSha512Base64 $PackPath
  Write-Info "latest.yml version=$ymlVersion"
  Write-Info "latest.yml sha512=$ymlSha512"
  Add-Check ($ymlVersion -eq $expectedVersion) 'latest.yml version matches installer filename' "$ymlVersion vs $expectedVersion"
  Add-Check ($ymlSha512 -eq $actualSha512) 'latest.yml sha512 matches installer SHA512(base64)' $(if ($ymlSha512 -eq $actualSha512) { 'match' } else { "expected=$actualSha512" })
}

# 3. AionUi.exe version info
Write-Host ''
Write-Host '== AionUi.exe =='
$mainExe = Join-Path $AppDir 'AionUi.exe'
if (-not (Test-Path -LiteralPath $mainExe)) {
  Add-Check $false 'win-unpacked AionUi.exe exists' $mainExe
} else {
  $vi = (Get-Item -LiteralPath $mainExe).VersionInfo
  Write-Info ("FileVersion={0} ProductVersion={1} FileDescription={2}" -f $vi.FileVersion, $vi.ProductVersion, $vi.FileDescription)
  Add-Check ($vi.FileVersion -eq $expectedVersion) 'AionUi.exe FileVersion matches version' "$($vi.FileVersion) vs $expectedVersion"
  if ($expectedProductVersion) {
    Add-Check ($vi.ProductVersion -eq $expectedProductVersion) 'AionUi.exe ProductVersion matches' "$($vi.ProductVersion) vs $expectedProductVersion"
  }
}

# 4. asar root package.json + CSS BUG-166
Write-Host ''
Write-Host '== app.asar =='
$asarPath = Join-Path $AppDir 'resources\app.asar'
$asarIndex = $null
if (-not (Test-Path -LiteralPath $asarPath)) {
  Add-Check $false 'app.asar exists' $asarPath
} else {
  $asarIndex = Read-AsarIndex $asarPath
  $pkgNode = Get-AsarNode $asarIndex @('package.json')
  if ($null -eq $pkgNode) {
    Add-Check $false 'asar root package.json present' ''
  } else {
    $pkgText = [Text.Encoding]::UTF8.GetString((Get-AsarFileBytes $asarPath $asarIndex $pkgNode))
    $pkgJson = $pkgText | ConvertFrom-Json
    Write-Info ("asar package.json name={0} version={1} main={2}" -f $pkgJson.name, $pkgJson.version, $pkgJson.main)
    Add-Check ($pkgJson.version -eq $expectedVersion) 'asar root package.json version matches' "$($pkgJson.version) vs $expectedVersion"
  }
  # BUG-166 fold CSS check (only when MessageList CSS contains ._tf*_ selectors)
  $assetsNode = Get-AsarNode $asarIndex @('out', 'renderer', 'assets')
  if ($null -ne $assetsNode -and $assetsNode.files) {
    $cssNames = @($assetsNode.files.PSObject.Properties | Where-Object { $_.Name -match '^MessageList-.*\.css$' } | ForEach-Object { $_.Name })
    if ($cssNames.Count -eq 0) {
      Write-Info 'BUG-166 CSS: no MessageList-*.css in asar (skip)'
    } else {
      foreach ($cssName in $cssNames) {
        $cssNode = $assetsNode.files.PSObject.Properties[$cssName].Value
        $cssText = [Text.Encoding]::UTF8.GetString((Get-AsarFileBytes $asarPath $asarIndex $cssNode))
        $hasFold = ($cssText.Contains('._tfShell_') -or $cssText.Contains('._tfToggle_') -or $cssText.Contains('._tfBody_'))
        Write-Info ("{0} size={1}" -f $cssName, $cssNode.size)
        if (-not $hasFold) { Write-Info 'BUG-166 CSS: no ._tf*_ selectors (skip)'; continue }
        foreach ($cls in @('._tfShell_', '._tfToggle_', '._tfBody_')) {
          $pos = $cssText.IndexOf($cls, [StringComparison]::Ordinal)
          $ok = $false
          if ($pos -ge 0) {
            $brace = $cssText.IndexOf('{', $pos)
            if ($brace -ge 0) {
              $depth = 0; $end = $brace
              for ($k = $brace; $k -lt $cssText.Length; $k++) {
                if ($cssText[$k] -eq '{') { $depth++ }
                elseif ($cssText[$k] -eq '}') { $depth--; if ($depth -eq 0) { $end = $k; break } }
              }
              $rule = $cssText.Substring($brace, $end - $brace + 1)
              $ok = $rule.Contains('box-sizing:border-box')
            }
          }
          Add-Check $ok "BUG-166 CSS $cls rule has box-sizing:border-box" ''
        }
      }
    }
  }
}

# 5. Bundled aioncore
Write-Host ''
Write-Host '== Bundled aioncore =='
$bundleExe = Join-Path $BundlePath 'aioncore.exe'
$bundledExe = Join-Path $AppDir 'resources\bundled-aioncore\win32-x64\aioncore.exe'
if (-not (Test-Path -LiteralPath $bundledExe)) {
  Add-Check $false 'bundled aioncore.exe exists' $bundledExe
} elseif (-not (Test-Path -LiteralPath $bundleExe)) {
  Add-Check $false 'bundle aioncore.exe exists' $bundleExe
} else {
  $bSha = Get-FileSha256Lower $bundledExe
  $bsSha = Get-FileSha256Lower $bundleExe
  $bSize = (Get-Item -LiteralPath $bundledExe).Length
  $bsSize = (Get-Item -LiteralPath $bundleExe).Length
  $ver = (& $bundledExe --version 2>&1 | Out-String).Trim()
  Write-Info ("bundled aioncore.exe size={0} sha256={1}" -f $bSize, $bSha)
  Write-Info ("bundle  aioncore.exe size={0} sha256={1}" -f $bsSize, $bsSha)
  Write-Info ("--version -> {0}" -f $ver)
  Add-Check ($bSha -eq $bsSha -and $bSize -eq $bsSize) 'bundled aioncore matches bundle dir' ''
  Add-Check ($ver -match '^aioncore \d+\.\d+\.\d+') 'aioncore --version format' $ver
}

# 5b. Managed Node/npm runtime (BUG-068)
Write-Host ''
Write-Host '== Managed Node/npm runtime (BUG-068) =='
$managedRoot = Join-Path $AppDir 'resources\bundled-aioncore\win32-x64\managed-resources'
$nodeRuntimeRel = 'node\node-v24.11.0-win-x64'
$managedManifestPath = Join-Path $managedRoot 'manifest.json'
if (Test-Path -LiteralPath $managedManifestPath -PathType Leaf) {
  try {
    $managedManifest = Get-Content -LiteralPath $managedManifestPath -Raw | ConvertFrom-Json
    $nodeEntry = $managedManifest.PSObject.Properties['node']
    if ($null -ne $nodeEntry -and $null -ne $nodeEntry.Value) {
      $rootEntry = $nodeEntry.Value.PSObject.Properties['root']
      if ($null -ne $rootEntry -and -not [string]::IsNullOrWhiteSpace([string]$rootEntry.Value)) {
        $nodeRuntimeRel = ([string]$rootEntry.Value) -replace '/', '\'
      }
    }
  } catch {
    Write-Info "managed-resources manifest unreadable: $($_.Exception.Message)"
  }
}
$nodeRoot = Join-Path $managedRoot $nodeRuntimeRel
$npmDir = Join-Path $nodeRoot 'node_modules\npm'
$npxVersionExpected = '11.6.1'
$npmTreeExpectedFiles = 2115
if (-not (Test-Path -LiteralPath $nodeRoot -PathType Container)) {
  Add-Check $false 'managed node runtime dir exists' $nodeRoot
} else {
  Write-Info ("node runtime = {0}" -f $nodeRoot)
  foreach ($wrapper in @('node.exe', 'npm.cmd', 'npx.cmd')) {
    Add-Check (Test-Path -LiteralPath (Join-Path $nodeRoot $wrapper) -PathType Leaf) "managed node wrapper exists: $wrapper" ''
  }
  if (-not (Test-Path -LiteralPath $npmDir -PathType Container)) {
    Add-Check $false 'managed npm tree dir exists' $npmDir
  } else {
    $npmFileCount = @([IO.Directory]::EnumerateFiles($npmDir, '*', [IO.SearchOption]::AllDirectories)).Count
    Add-Check ($npmFileCount -eq $npmTreeExpectedFiles) 'managed npm tree file count == 2115 (BUG-068)' "count=$npmFileCount expected=$npmTreeExpectedFiles"
    $npmKeyFiles = @(
      'package.json',
      'index.js',
      'lib\cli.js',
      'bin\npm-cli.js',
      'bin\npx-cli.js',
      'bin\npm-prefix.js',
      'node_modules\@sigstore\protobuf-specs\dist\__generated__\google\protobuf\timestamp.js',
      'node_modules\@tufjs\models\node_modules\minimatch\dist\commonjs\assert-valid-pattern.js',
      'node_modules\spdx-expression-parse\package.json'
    )
    foreach ($rel in $npmKeyFiles) {
      Add-Check (Test-Path -LiteralPath (Join-Path $npmDir $rel) -PathType Leaf) "managed npm key file exists: $rel" ''
    }
    $npmPkgPath = Join-Path $npmDir 'package.json'
    if (Test-Path -LiteralPath $npmPkgPath -PathType Leaf) {
      $npmPkg = Get-Content -LiteralPath $npmPkgPath -Raw | ConvertFrom-Json
      Write-Info ("npm package.json name={0} version={1}" -f $npmPkg.name, $npmPkg.version)
      Add-Check ($npmPkg.name -eq 'npm' -and $npmPkg.version -eq $npxVersionExpected) 'managed npm package.json version == 11.6.1 (BUG-068)' "name=$($npmPkg.name) version=$($npmPkg.version) expected=$npxVersionExpected"
    }
    $nodeExe = Join-Path $nodeRoot 'node.exe'
    $npxCli = Join-Path $npmDir 'bin\npx-cli.js'
    $npxOut = ''
    $npxExit = -1
    if ((Test-Path -LiteralPath $nodeExe -PathType Leaf) -and (Test-Path -LiteralPath $npxCli -PathType Leaf)) {
      # npm writes user-config warnings to stderr; keep stdout only and avoid
      # NativeCommandError on Windows PowerShell 5.1 (ErrorActionPreference=Stop).
      $prevEap = $ErrorActionPreference
      $ErrorActionPreference = 'Continue'
      try {
        $npxOut = (& $nodeExe $npxCli --version 2>$null | Out-String).Trim()
        $npxExit = $LASTEXITCODE
      } finally {
        $ErrorActionPreference = $prevEap
      }
    }
    $npxOutDetail = $npxOut -replace "`r?`n", ' | '
    Write-Info ("npx --version -> {0} (exit={1})" -f $npxOutDetail, $npxExit)
    Add-Check ($npxExit -eq 0 -and $npxOut -eq $npxVersionExpected) 'managed npx --version == 11.6.1 (BUG-068)' "exit=$npxExit output=$npxOutDetail expected=$npxVersionExpected"
  }
}

# 6. String counts
if ($SkipStrings) {
  Write-Host ''
  Write-Host '== Key string counts skipped (-SkipStrings) =='
} else {
Write-Host ''
Write-Host '== Key string counts (grep -cF equivalent: lines containing literal) =='
$asarChecks = @(
  @{ s = 'contextWindow'; req = 'gt0' },
  @{ s = 'contextWindowPlaceholder'; req = 'gt0' },
  @{ s = 'contextWindowTip'; req = 'gt0' },
  @{ s = 'contextWindowRange'; req = 'gt0' },
  @{ s = 'contextWindowClearUnsupported'; req = 'gt0' },
  @{ s = 'teammate-fold-toggle'; req = 'eq' ; n = 1 },
  @{ s = 'teammate-fold-body'; req = 'eq' ; n = 1 },
  @{ s = 'teammate-fold-toolbar'; req = 'eq' ; n = 1 },
  @{ s = 'teammate-fold-all'; req = 'eq' ; n = 1 },
  @{ s = 'turn-activity-tail'; req = 'range'; min = 1; max = 2 },
  @{ s = 'turn-activity-truncated-chip'; req = 'eq' ; n = 1 },
  @{ s = 'truncatedTail'; req = 'eq' ; n = 27 },
  @{ s = 'sessionDisplayMode'; req = 'eq' ; n = 80 },
  @{ s = 'toolSteps'; req = 'eq' ; n = 33 },
  @{ s = '查看步骤'; req = 'eq' ; n = 3 },
  @{ s = '停止任务'; req = 'eq' ; n = 3 },
  @{ s = '后台任务'; req = 'eq' ; n = 3 },
  @{ s = 'unsupportedEncoding'; req = 'eq' ; n = 27 },
  @{ s = 'saveUnmappable'; req = 'eq' ; n = 27 },
  @{ s = 'AIONUI_CHANNEL_SEND'; req = 'eq' ; n = 1 },
  @{ s = 'UNSUPPORTED_ENCODING'; req = 'eq' ; n = 1 },
  @{ s = 'ENCODING_UNMAPPABLE'; req = 'eq' ; n = 1 },
  @{ s = 'ContextResetAdvisory'; req = 'eq' ; n = 0 },
  @{ s = 'AIONUI_TEAM_CONTEXT_ADVISORY'; req = 'eq' ; n = 0 }
)
$coreChecks = @(
  @{ s = 'frontend-design'; req = 'gt0' },
  @{ s = 'hallmark'; req = 'gt0' },
  @{ s = 'ux-ui-agent-skills'; req = 'gt0' },
  @{ s = 'huashu-design'; req = 'gt0' },
  @{ s = 'unslop'; req = 'gt0' },
  @{ s = 'sloplint'; req = 'gt0' },
  @{ s = 'design_lint.py'; req = 'gt0' },
  @{ s = 'ui-ux-pro-max'; req = 'gt0' },
  @{ s = 'gb18030'; req = 'gt0' },
  @{ s = 'channel-file-send'; req = 'gt0' },
  @{ s = 'im/v1/files'; req = 'gt0' },
  @{ s = 'prefer this for an idle team member session'; req = 'gt0' },
  @{ s = 'unlikely to be reused soon'; req = 'gt0' },
  @{ s = 'ContextResetAdvisory'; req = 'eq' ; n = 0 },
  @{ s = 'AIONUI_TEAM_CONTEXT_ADVISORY'; req = 'eq' ; n = 0 }
)
foreach ($s in $Strings) { $asarChecks += @{ s = $s; req = 'gt0'; either = $true } }
foreach ($s in $AsarStrings) { $asarChecks += @{ s = $s; req = 'gt0' } }
foreach ($s in $AionCoreStrings) { $coreChecks += @{ s = $s; req = 'gt0' } }

$nonStableCoreMetrics = @('enabled_skills', 'SKILL.md', '9109ee0')
$prevAsar = $null
$prevCore = $null
if ($SkipPrev) {
  Write-Info 'previous pack comparison skipped (-SkipPrev)'
} elseif ($PrevPackOut) {
  $prevAsarCandidate = Join-Path $PrevPackOut 'win-unpacked\resources\app.asar'
  $prevCoreCandidate = Join-Path $PrevPackOut 'win-unpacked\resources\bundled-aioncore\win32-x64\aioncore.exe'
  if (Test-Path -LiteralPath $prevAsarCandidate) { $prevAsar = $prevAsarCandidate }
  if (Test-Path -LiteralPath $prevCoreCandidate) { $prevCore = $prevCoreCandidate }
  Write-Info ("prev asar = {0}" -f $(if ($prevAsar) { $prevAsar } else { 'not found' }))
  Write-Info ("prev core = {0}" -f $(if ($prevCore) { $prevCore } else { 'not found' }))
}

$asarNeedles = @($asarChecks | ForEach-Object { $_.s })
$coreNeedles = @($coreChecks | ForEach-Object { $_.s }) + @($Strings) + $nonStableCoreMetrics
$asarNewMap = if ($asarIndex) { Count-LineContainsMany $asarPath $asarNeedles } else { @{} }
$asarOldMap = if ($asarIndex -and $prevAsar) { Count-LineContainsMany $prevAsar $asarNeedles } else { $null }
$coreNewMap = if (Test-Path -LiteralPath $bundledExe) { Count-LineContainsMany $bundledExe $coreNeedles } else { @{} }
$coreOldMap = if ((Test-Path -LiteralPath $bundledExe) -and $prevCore) { Count-LineContainsMany $prevCore $coreNeedles } else { $null }

if ($asarIndex) {
  Write-Host '-- app.asar --'
  foreach ($c in $asarChecks) {
    $new = $asarNewMap[$c.s]
    $old = if ($null -ne $asarOldMap) { $asarOldMap[$c.s] } else { $null }
    if ($null -ne $old) {
      Write-Info ("{0}: new={1} old={2} delta={3}" -f $c.s, $new, $old, ($new - $old))
    } else {
      Write-Info ("{0}: new={1}" -f $c.s, $new)
    }
    $isEither = $c.ContainsKey('either') -and $c['either']
    if ($isEither) {
      $coreNew = if ($coreNewMap.ContainsKey($c.s)) { $coreNewMap[$c.s] } else { 0 }
      Add-StringCheck ($new -gt 0 -or $coreNew -gt 0) ("string present (asar or aioncore): {0}" -f $c.s) "asar=$new core=$coreNew"
    } elseif ($c.req -eq 'gt0') {
      Add-StringCheck ($new -gt 0) ("string present: {0}" -f $c.s) "count=$new"
    } elseif ($c.req -eq 'range') {
      Add-StringCheck ($new -ge [int]$c.min -and $new -le [int]$c.max) ("string line count in [{0}..{1}]: {2}" -f $c.min, $c.max, $c.s) "count=$new"
    } else {
      Add-StringCheck ($new -eq [int]$c.n) ("string count == {0}: {1}" -f $c.n, $c.s) "count=$new"
    }
  }
} else {
  Add-Check $false 'asar string checks ran' 'app.asar missing'
}

if (Test-Path -LiteralPath $bundledExe) {
  Write-Host '-- aioncore.exe --'
  foreach ($c in $coreChecks) {
    $new = $coreNewMap[$c.s]
    $old = if ($null -ne $coreOldMap) { $coreOldMap[$c.s] } else { $null }
    if ($null -ne $old) {
      Write-Info ("{0}: new={1} old={2} delta={3}" -f $c.s, $new, $old, ($new - $old))
    } else {
      Write-Info ("{0}: new={1}" -f $c.s, $new)
    }
    if ($c.req -eq 'gt0') {
      Add-StringCheck ($new -gt 0) ("aioncore string present: {0}" -f $c.s) "count=$new"
    } else {
      Add-StringCheck ($new -eq [int]$c.n) ("aioncore string count == {0}: {1}" -f $c.n, $c.s) "count=$new"
    }
  }
  Write-Host '-- aioncore non-regression metrics (info only; counts fluctuate across rebuilds) --'
  foreach ($m in $nonStableCoreMetrics) {
    $new = $coreNewMap[$m]
    $old = if ($null -ne $coreOldMap) { $coreOldMap[$m] } else { $null }
    if ($null -ne $old) {
      Write-Info ("{0}: new={1} old={2} delta={3}" -f $m, $new, $old, ($new - $old))
    } else {
      Write-Info ("{0}: new={1}" -f $m, $new)
    }
  }
} else {
  Add-Check $false 'aioncore string checks ran' 'bundled aioncore.exe missing'
}
}

# 7. update-app.cmd
Write-Host ''
Write-Host '== update-app.cmd =='
if (-not (Test-Path -LiteralPath $UpdateAppCmd)) {
  Add-Check $false 'update-app.cmd exists' $UpdateAppCmd
} else {
  $lines = Get-Content -LiteralPath $UpdateAppCmd
  if ($lines.Count -lt 25) {
    Add-Check $false 'update-app.cmd has at least 25 lines' "lines=$($lines.Count)"
  } else {
    for ($i = 21; $i -le 24; $i++) { Write-Info ("line {0}: {1}" -f ($i + 1), $lines[$i]) }
    $m = [regex]::Match($lines[21], '^set "PACKSRC=(.+)"$')
    $line22 = if ($m.Success) { $m.Groups[1].Value.TrimEnd('\') } else { '' }
    Add-Check ($line22 -ieq $AppDir) 'update-app.cmd line 22 points to this AppDir' "$line22 vs $AppDir"
    $line23 = $lines[22]
    # BUG-215 (P5-1608): a rollback line must be conditional. fork.82 shipped an unconditional
    # `set "PACKSRC=...p1571-fork81..."` on line 23 (old line 22 shifted down by an insert above it);
    # at run time it overwrote the new pack-out dir, so the first update reinstalled fork.81, yet the
    # old regex-only check passed. Only line 22 may assign PACKSRC unconditionally; every line from
    # line 23 on that contains `set "PACKSRC=` must start with the `if not exist "%PACKSRC%\AionUi.exe"`
    # guard. Folded into the existing line-23 check so the number of checks stays the same.
    $rollbackPrefix = 'if not exist "%PACKSRC%\AionUi.exe" set "PACKSRC='
    $unguarded = @($lines[22..($lines.Count - 1)] | Where-Object { $_.Contains('set "PACKSRC=') -and -not $_.StartsWith($rollbackPrefix, [System.StringComparison]::Ordinal) })
    $line23Guarded = $line23.StartsWith($rollbackPrefix, [System.StringComparison]::Ordinal)
    Add-Check ($line23 -match 'pack-out-p\d+(?:-fork\d+)?\\win-unpacked' -and $line23 -notmatch [regex]::Escape($AppDir) -and $line23Guarded -and ($unguarded.Count -eq 0)) 'update-app.cmd line 23 is a different rollback dir' ("{0} | guarded={1} unguarded={2}" -f $line23, $line23Guarded, $unguarded.Count)
  }
}

# 8. Git state
if (-not $SkipGit) {
  Get-GitState $AionUiRepo 'AionUi' -SkipClean ([bool]$SkipRepoClean) -SkipCleanOption '-SkipRepoClean'
  Get-GitState $AionCoreRepo 'AionCore' -ExpectedCommit $AionCoreCommit -SkipClean ([bool]($SkipAionCoreClean -or $SkipRepoClean)) -SkipCleanOption $(if ($SkipRepoClean) { '-SkipRepoClean' } else { '-SkipAionCoreClean' })
}

# Summary
Write-Host ''
Write-Host ("== Summary: {0} checks, {1} failed, {2} warned ==" -f $script:Checks, ($script:Failures.Count - $failBefore), $script:Warns)
if ($script:Failures.Count - $failBefore -gt 0) {
  foreach ($f in $script:Failures) { Write-Host ("FAILED: {0}" -f $f) }
  Write-Host 'RESULT: FAIL'
  exit 1
}
Write-Host 'RESULT: PASS'
exit 0
