#Requires -Version 7.0
<#
.SYNOPSIS
  release pre-flight check — READ-ONLY（参数化版，fork 通用；fork 特化常量全部由参数传入）.

.DESCRIPTION
  One-shot read-only precondition check before building/packing an AionUi fork release (2.2.2-fork.N).
  参数化版（P5-1652）：由 P5-1605 fork.83 版恢复件（%TEMP%\p1605\preflight-check-fork83.fixed.ps1，
  sha256 27e4e6b9237eb0bb96fcf4410b73b708cc2041797d1a691b46991c784bc94269，708 行）参数化而来；
  A/B/C/D 四区检查项与语义不变（原稿 P5-1477 由 fork.79 版按 design-drafts\p1473\fork81-preflight.md §2 改写）。

  Covers:
    A. aionrs   : git describe, tag（-AionrsTag 必传）, ancestry（-AionrsAncestors 必传）,
                  ahead=0, worktree clean. aionrs 任务号由 -AionrsTasks 传入（可配 -AionrsTaskShas "P5-xxxx=<sha>"）。
    B. AionCore : Cargo.toml aionrs tag, Cargo.lock pin, HEAD contains
                  -AionCoreBaseCommits + -AionCoreCommits 额外 sha + -AionCoreTasks 任务, worktree tracked-clean +
                  only the 4 legacy untracked JSON（-AllowedUntracked）, ahead=0 (origin..HEAD empty).
    C. AionUi   : package.json == -ExpectedVersion, HEAD contains -AionUiCommit,
                  git status --short empty, ahead=0, docs/fork has zero -PlaceholderPattern.
    D. Env      : D: free >= -MinFreeGiB, -ProxyHost:-ProxyPort TCP open, target build dirs (*-<ForkShort>) not occupied,
                  update-app.cmd line 22 points to pack-out-p*-<ForkShort>, App version read-only.

  必传（fork 特化；缺失 → exit 2，不写 OutFile）:
    -ExpectedVersion <ver>           如 2.2.2-fork.83（C1 期望；fork 标签与 -TbdTag 默认值由其派生）
    -ForkShort <short>               如 fork83（D3/D4 目录后缀；应与 -ExpectedVersion 的 fork.xx 段去点一致）
    -AionrsTag <tag>                 如 v0.2.34（A1/A2/B1/B2 期望）
    -AionrsAncestors "sha1,sha2,..." 如 45e3c40,9b90a90,e117d14（A3..A6；≤4 项）
    -AionCoreBaseCommits "sha1,..."  如 087f4e04（B 区基线；B3..）
  需填参数清单（出包前以实测填写；未填时对应项 FAIL + 备注「待填（<fork 标签>）」，行数随列表长度变化）:
    -AionUiCommit <sha>              C2：AionUi 落仓/构建提交
    -AionCoreCommits "sha1,sha2"     B：AionCore 批提交（-AionCoreBaseCommits 基线之外）
    -AionCoreTasks "P5-xxx,P5-yyy"   B：AionCore 任务号
    -AionCoreTaskShas "P5-xxx=<sha>" 判祖先用 sha 钉（标题不含任务号时必传；无默认 sha 表）
    -AionrsTasks "P5-xxx"            A7：aionrs 任务号
    -AionrsTaskShas "P5-xxx=<sha>"   判祖先用 sha 钉
    -PlaceholderPattern "待回填（...）" C5：docs/fork 占位串（按 docs/fork Inventory）
    -AionrsCommits "sha1,sha2"       A：aionrs tag 之后/额外提交（每项断言 HEAD 祖先，行 ID A6-1..；默认空）
    -AionrsTaskRef HEAD              A7 基准（默认 tag；aionrs 含未打 tag 的 tag 后提交时传 HEAD 或新 tag）
    -PackTaskId <NNNN>               出包任务号（D3 同名目录冲突检查；必带；不传时 D3 判 FAIL）
    -OutFile <path>                  输出文件（默认 <脚本目录>\preflight-check.out.txt）
  其它可选: -Root D:\AionUi（仓库根） -Branch maintain/v2.2.x -TaskId P5-xxxx（header 标注）
            -TbdTag fork.xx（待填标记；默认取 -ExpectedVersion 的 fork.xx 段）
            -AllowedUntracked "provs.json,teams.json,tskillreq.json,tskills.json" -MinFreeGiB 200
            -ProxyHost 127.0.0.1 -ProxyPort 7897

  Result per row: PASS / FAIL. FAIL rows carry a note:
    - 尚未满足（前置未齐） : precondition not met yet (expected before packing; NOT a script error)
    - 待填（<fork 标签>）  : 参数未填（见上「需填参数清单」）
    - 脚本/环境错误        : command/environment error that needs investigation

  Nothing is written outside -OutFile; repositories and update-app.cmd are never modified.
  Flow note: D4 在出包前 line22 仍指向上一版 → 预期 FAIL；NSIS 后更新 update-app.cmd 再复跑应 PASS；
             C5 在落仓后、回填前有占位命中 → 预期 FAIL；回填后应 PASS。所以 preflight 的 exit=0 只在「收尾复跑」可达。

.PARAMETER AionCoreTaskShas
  Pin AionCore task commits by sha: comma-separated "P5-xxx=<sha>,P5-yyy=<sha>". Given sha ->
  merge-base --is-ancestor <sha> HEAD; otherwise falls back to git log --fixed-strings --grep=<task>.

.PARAMETER AionrsTaskShas
  Pin aionrs task commits by sha: "P5-xxx=<sha>". Given sha -> merge-base --is-ancestor <sha> <aionrs tag>.

.PARAMETER PackTaskId
  Optional pack task number (e.g. 1630) used for exact target-dir conflict checks:
  aioncore-src-p<id>, aioncore-bundle-p<id>, pack-out-p<id>-<ForkShort>.

.PARAMETER OutFile
  Output text file (default: <script dir>\preflight-check.out.txt).

.EXAMPLE
  pwsh -NoProfile -File preflight-check.ps1 -ExpectedVersion 2.2.2-fork.83 -ForkShort fork83 -TaskId P5-1605 `
    -AionrsTag v0.2.34 -AionrsAncestors "45e3c40,9b90a90,e117d14" -AionCoreBaseCommits "087f4e04" -PackTaskId <NNNN> `
    -AionUiCommit <sha> -AionCoreCommits "<sha1>,<sha2>" -AionCoreTasks "P5-xxx,P5-yyy" `
    -AionCoreTaskShas "P5-xxx=<sha>" -PlaceholderPattern "待回填（P5-xxxx）"
#>
[CmdletBinding()]
param(
  # ---- fork / release identity（必传；见前置校验）----
  [string]$ExpectedVersion = '',
  [string]$ForkShort = '',
  [string]$TaskId = '',
  [string]$TbdTag = '',
  # ---- 实况输入（fork 特化）----
  [string]$AionrsTag = '',
  [string]$AionrsAncestors = '',
  [string]$AionCoreBaseCommits = '',
  [string]$AionUiCommit = '',
  [string]$AionCoreCommits = '',
  [string]$AionCoreTasks = '',
  [string]$AionrsTasks = '',
  [string]$AionrsCommits = '',
  [string]$AionrsTaskRef = '',
  [string]$PlaceholderPattern = '',
  [string]$AionCoreTaskShas = '',
  [string]$AionrsTaskShas = '',
  [string]$PackTaskId = '',
  [string]$OutFile = '',
  # ---- 环境 ----
  [string]$Root = 'D:\AionUi',
  [string]$Branch = 'maintain/v2.2.x',
  [string]$AllowedUntracked = 'provs.json,teams.json,tskillreq.json,tskills.json',
  [int]$MinFreeGiB = 200,
  [string]$ProxyHost = '127.0.0.1',
  [int]$ProxyPort = 7897
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Continue'

if ([string]::IsNullOrWhiteSpace($OutFile)) {
  $scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
  $OutFile = Join-Path $scriptDir 'preflight-check.out.txt'
}
$outDir = Split-Path -Parent $OutFile
if ($outDir -and -not (Test-Path -LiteralPath $outDir)) { $null = New-Item -ItemType Directory -Path $outDir -Force }

# --- expectations (fork-specific values come from parameters) ----------------
# 参数化版（P5-1652）：fork 特化常量全部改由参数传入；缺必传参数 → exit 2（不写 OutFile）。
$Root = $Root.TrimEnd('\')
$missing = @()
if ([string]::IsNullOrWhiteSpace($ExpectedVersion))     { $missing += '-ExpectedVersion' }
if ([string]::IsNullOrWhiteSpace($ForkShort))           { $missing += '-ForkShort' }
if ([string]::IsNullOrWhiteSpace($AionrsTag))           { $missing += '-AionrsTag' }
if ([string]::IsNullOrWhiteSpace($AionrsAncestors))     { $missing += '-AionrsAncestors' }
if ([string]::IsNullOrWhiteSpace($AionCoreBaseCommits)) { $missing += '-AionCoreBaseCommits' }
if ($missing.Count -gt 0) {
  Write-Host ('[ERROR] 缺少必传参数: ' + ($missing -join ', ') + '（见脚本头部 .DESCRIPTION；未写 OutFile）')
  exit 2
}
$forkLabel = $ForkShort
if ($ExpectedVersion -match '-(fork\.[0-9A-Za-z]+)$') { $forkLabel = $Matches[1] }
if (($forkLabel -replace '\.', '') -ne ($ForkShort -replace '\.', '')) {
  Write-Host ('[WARN] -ExpectedVersion 的 fork 段（' + $forkLabel + '）与 -ForkShort（' + $ForkShort + '）不一致')
}
$tbdTag     = if ([string]::IsNullOrWhiteSpace($TbdTag)) { $forkLabel } else { $TbdTag }
$tbdWord    = '待填（' + $tbdTag + '）'
$tbdDefault = '<' + $tbdWord + '>'
$tbdRx      = '^<' + [regex]::Escape($tbdWord)

$aionrsRepo  = Join-Path $Root 'aionrs'
$aionCore    = Join-Path $Root 'AionCore'
$aionUi      = Join-Path $Root 'AionUi'
$buildDir    = Join-Path $Root '.build'
$updateApp   = Join-Path $Root 'update-app.cmd'
$appExe      = Join-Path $Root 'App\AionUi.exe'
$expectedTag = $AionrsTag                         # 必传：aionrs tag（如 v0.2.34）
$expectedVer = $ExpectedVersion                   # -ExpectedVersion（如 2.2.2-fork.83）
$expectedAionUiCommit = $AionUiCommit             # -AionUiCommit <sha>（落仓/构建提交；未传→待填）
if ([string]::IsNullOrWhiteSpace($expectedAionUiCommit)) { $expectedAionUiCommit = $tbdDefault }   # 未传 → 与旧版默认 <待填（fork.xx）> 呈现一致
$ancestors   = @($AionrsAncestors -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })   # -AionrsAncestors：tag 的固定祖先（≤4 项，A3..A6；A7 固定）
$rawExtraCoreCommits = @($AionCoreCommits -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$tbdCoreCommits = @($rawExtraCoreCommits | Where-Object { $_ -match $tbdRx })
if ($rawExtraCoreCommits.Count -eq 0) { $tbdCoreCommits = @($tbdDefault) }   # 未传 -AionCoreCommits → 视为待填（FAIL+待填行）
$badCoreCommits = @($rawExtraCoreCommits | Where-Object { ($_ -notmatch '^[0-9a-fA-F]{4,40}$') -and ($_ -notmatch $tbdRx) })
$extraCoreCommits = @($rawExtraCoreCommits | Where-Object { $_ -match '^[0-9a-fA-F]{4,40}$' })
$expectedCoreBase = @($AionCoreBaseCommits -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })   # -AionCoreBaseCommits（上一版末提交等基线）
$expectedCoreCommits = @($expectedCoreBase) + $extraCoreCommits
$rawExtraAionrsCommits = @($AionrsCommits -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$badAionrsCommits = @($rawExtraAionrsCommits | Where-Object { $_ -notmatch '^[0-9a-fA-F]{4,40}$' })
$extraAionrsCommits = @($rawExtraAionrsCommits | Where-Object { $_ -match '^[0-9a-fA-F]{4,40}$' })
$aionrsRef = if ([string]::IsNullOrWhiteSpace($AionrsTaskRef)) { $expectedTag } else { $AionrsTaskRef }   # A7 基准：默认 tag；aionrs 含 tag 后未打 tag 提交时传 HEAD（或新 tag）
$expectedCoreTasks   = @($AionCoreTasks -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })   # -AionCoreTasks "P5-xxx,P5-yyy"
if ($expectedCoreTasks.Count -eq 0) { $expectedCoreTasks = @($tbdDefault) }   # 未传 → 视为待填（1 行 FAIL+待填）
$defaultCoreTaskShas = @{}                        # 无默认 sha 表；标题不含任务号时用 -AionCoreTaskShas 钉
$allowedUntrackedList = @($AllowedUntracked -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })   # 改名：不能与 [string] 参数 $AllowedUntracked 同名（PS 变量不分大小写，数组会被强转成空格串）
$placeholderPattern  = $PlaceholderPattern        # -PlaceholderPattern "待回填（P5-xxxx）"（按 docs/fork Inventory）
if ([string]::IsNullOrWhiteSpace($placeholderPattern)) { $placeholderPattern = $tbdDefault }   # 未传 → 与旧版默认呈现一致
$minFreeGiB          = $MinFreeGiB
$aionrsTaskList      = @($AionrsTasks -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })   # -AionrsTasks "P5-xxx"（A7）
if ($aionrsTaskList.Count -eq 0) { $aionrsTaskList = @($tbdDefault) }   # 未传 → 视为待填（1 行 FAIL+待填）
$aionrsTask          = if ($aionrsTaskList.Count -gt 0) { $aionrsTaskList[0] } else { '' }

# --- output plumbing --------------------------------------------------------
$script:Lines = [System.Collections.Generic.List[string]]::new()
$script:Rows  = [System.Collections.Generic.List[object]]::new()

function Say {
  param([string]$Text)
  $script:Lines.Add($Text)
  Write-Host $Text
}

function Add-Row {
  param(
    [string]$Id,
    [string]$Name,
    [string]$Expected,
    [string]$Actual,
    [bool]$Pass,
    [bool]$Pending = $false,
    [string]$Note = ''
  )
  $result = if ($Pass) { 'PASS' } else { 'FAIL' }
  $noteOut = ''
  if (-not $Pass) {
    if ($Pending) { $noteOut = if ($Note) { $Note } else { '尚未满足（前置未齐）' } }
    else          { $noteOut = if ($Note) { $Note } else { '脚本/环境错误' } }
  } elseif ($Note) {
    $noteOut = $Note
  }
  $row = [pscustomobject]@{
    Id = $Id; Name = $Name; Expected = $Expected; Actual = $Actual
    Result = $result; Pass = $Pass; Pending = $Pending; Note = $noteOut
  }
  $script:Rows.Add($row)
  $line = '[{0}] {1} {2} | 期望: {3} | 实测: {4}' -f $result, $Id, $Name, $Expected, $Actual
  if ($noteOut) { $line += ' | 备注: ' + $noteOut }
  Say $line
}

function Invoke-Check {
  param(
    [string]$Id,
    [string]$Name,
    [string]$Expected,
    [scriptblock]$Body
  )
  try {
    $r = & $Body
    Add-Row -Id $Id -Name $Name -Expected $Expected -Actual ([string]$r.Actual) -Pass ([bool]$r.Pass) -Pending ([bool]$r.Pending) -Note ([string]$r.Note)
  } catch {
    Add-Row -Id $Id -Name $Name -Expected $Expected -Actual ('异常: ' + $_.Exception.Message) -Pass $false -Pending $false -Note '脚本/环境错误'
  }
}

function New-Result {
  param([string]$Actual, [bool]$Pass, [bool]$Pending = $false, [string]$Note = '')
  return [pscustomobject]@{ Actual = $Actual; Pass = $Pass; Pending = $Pending; Note = $Note }
}

function Test-Tbd {
  param([string]$Value)
  return ($Value -match $tbdRx)
}

# --- git helpers (read-only) ------------------------------------------------
function Git-Run {
  param([string]$Repo, [string[]]$GitArgs)
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $out = & git -C $Repo @GitArgs 2>&1 | Out-String
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
  return [pscustomobject]@{ Out = $out.Trim(); Code = $code }
}

function Test-Repo {
  param([string]$Repo)
  if (-not (Test-Path -LiteralPath $Repo)) { return $false }
  $r = Git-Run $Repo @('rev-parse', '--git-dir')
  return ($r.Code -eq 0)
}

function Resolve-Commit {
  param([string]$Repo, [string]$Ref)
  $r = Git-Run $Repo @('rev-parse', '--verify', '--quiet', ($Ref + '^{commit}'))
  if ($r.Code -eq 0 -and $r.Out) { return $r.Out }
  return ''
}

function Test-Ancestor {
  param([string]$Repo, [string]$Sha, [string]$Ref)
  $r = Git-Run $Repo @('merge-base', '--is-ancestor', $Sha, $Ref)
  return ($r.Code -eq 0)
}

function Find-TaskCommit {
  param([string]$Repo, [string]$TaskId)
  $r = Git-Run $Repo @('log', '--fixed-strings', ('--grep=' + $TaskId), '--format=%H%x09%s', '-n', '20', 'HEAD')
  if ($r.Code -ne 0 -or -not $r.Out) {
    return [pscustomobject]@{ Found = $false; Full = ''; Short = ''; Subject = ''; Count = 0 }
  }
  $lines = @($r.Out -split "`r?`n" | Where-Object { $_.Trim() })
  if ($lines.Count -eq 0) {
    return [pscustomobject]@{ Found = $false; Full = ''; Short = ''; Subject = ''; Count = 0 }
  }
  $first = $lines[0]
  $parts = $first -split "`t", 2
  $full = $parts[0].Trim()
  $subj = if ($parts.Count -gt 1) { $parts[1].Trim() } else { '' }
  $short = if ($full.Length -ge 9) { $full.Substring(0, 9) } else { $full }
  return [pscustomobject]@{ Found = $true; Full = $full; Short = $short; Subject = $subj; Count = $lines.Count }
}

function Parse-TaskShaMap {
  param([string]$Spec)
  $map = @{}
  $bad = @()
  if ([string]::IsNullOrWhiteSpace($Spec)) { return [pscustomobject]@{ Map = $map; Bad = $bad } }
  foreach ($part in ($Spec -split ',')) {
    $p = $part.Trim()
    if (-not $p) { continue }
    $kv = $p -split '=', 2
    if ($kv.Count -ne 2 -or [string]::IsNullOrWhiteSpace($kv[0]) -or [string]::IsNullOrWhiteSpace($kv[1])) { $bad += $p; continue }
    $task = $kv[0].Trim().ToUpperInvariant()
    $sha = $kv[1].Trim()
    if ($sha -notmatch '^[0-9a-fA-F]{4,40}$') { $bad += $p; continue }
    $map[$task] = $sha.ToLowerInvariant()
  }
  return [pscustomobject]@{ Map = $map; Bad = $bad }
}

$coreShaParsed = Parse-TaskShaMap $AionCoreTaskShas
$aionrsShaParsed = Parse-TaskShaMap $AionrsTaskShas
$coreTaskShaMap = @{}
foreach ($k in $defaultCoreTaskShas.Keys) { $coreTaskShaMap[$k.ToUpperInvariant()] = $defaultCoreTaskShas[$k] }
foreach ($k in $coreShaParsed.Map.Keys) { $coreTaskShaMap[$k] = $coreShaParsed.Map[$k] }
$aionrsTaskShaMap = @{}
foreach ($k in $aionrsShaParsed.Map.Keys) { $aionrsTaskShaMap[$k] = $aionrsShaParsed.Map[$k] }

# --- header -----------------------------------------------------------------
$now = Get-Date
Say '======================================================================'
Say ($forkLabel + ' (' + $expectedVer + ') release pre-flight check (READ-ONLY) [' + $forkLabel + $(if ($TaskId) { ' ' + $TaskId } else { '' }) + ']')
Say ('time    : ' + $now.ToString('yyyy-MM-dd HH:mm:ss zzz'))
Say ('host    : ' + $env:COMPUTERNAME + ' / user ' + $env:USERNAME)
Say ('script  : ' + $PSCommandPath)
Say ('outfile : ' + $OutFile)
Say ('params  : PackTaskId=' + $(if ($PackTaskId) { $PackTaskId } else { '(none)' }) + ' ; AionCoreTaskShas=' + $(if ($AionCoreTaskShas) { $AionCoreTaskShas } else { '(none)' }) + ' ; AionrsTaskShas=' + $(if ($AionrsTaskShas) { $AionrsTaskShas } else { '(none)' }))
Say ('params2 : AionUiCommit=' + $expectedAionUiCommit + ' ; AionCoreCommits(+extra)=' + $(if ($extraCoreCommits.Count -gt 0) { $extraCoreCommits -join ',' } else { '(none)' }) + ' ; AionCoreTasks=' + ($expectedCoreTasks -join ',') + ' ; AionrsTasks=' + ($aionrsTaskList -join ',') + ' ; AionrsCommits(+extra)=' + $(if ($extraAionrsCommits.Count -gt 0) { $extraAionrsCommits -join ',' } else { '(none)' }) + ' ; AionrsTaskRef=' + $aionrsRef + ' ; PlaceholderPattern=' + $placeholderPattern + ' ; AionrsTag=' + $expectedTag + ' ; forkShort=' + $forkShort)
$coreShaDesc = (@($coreTaskShaMap.Keys | Sort-Object | ForEach-Object { $_ + '=' + $coreTaskShaMap[$_] }) -join ',')
$aionrsShaDesc = (@($aionrsTaskShaMap.Keys | Sort-Object | ForEach-Object { $_ + '=' + $aionrsTaskShaMap[$_] }) -join ',')
Say ('taskshas: AionCore=' + $(if ($coreShaDesc) { $coreShaDesc } else { '(none)' }) + ' ; aionrs=' + $(if ($aionrsShaDesc) { $aionrsShaDesc } else { '(none)' }))
if ($coreShaParsed.Bad.Count -gt 0 -or $aionrsShaParsed.Bad.Count -gt 0) {
  Say ('[WARN] ignored malformed task sha entries: ' + ((@($coreShaParsed.Bad) + @($aionrsShaParsed.Bad)) -join ' ; '))
}
if ($badCoreCommits.Count -gt 0) {
  Say ('[WARN] ignored malformed -AionCoreCommits entries (need ^[0-9a-fA-F]{4,40}$): ' + ($badCoreCommits -join ' ; '))
}
if ($badAionrsCommits.Count -gt 0) {
  Say ('[WARN] ignored malformed -AionrsCommits entries (need ^[0-9a-fA-F]{4,40}$): ' + ($badAionrsCommits -join ' ; '))
}
Say ('repos   : aionrs=' + $aionrsRepo + ' ; AionCore=' + $aionCore + ' ; AionUi=' + $aionUi)
Say 'legend  : [PASS] = 满足 ; [FAIL] + 备注「尚未满足（前置未齐）」= 出包前置尚未达成（正常，非脚本错误）'
Say '======================================================================'

# ===========================================================================
# A. aionrs
# ===========================================================================
Say ''
Say '== A. aionrs =='

$aionrsOk = Test-Repo $aionrsRepo
if (-not $aionrsOk) {
  Add-Row -Id 'A0' -Name 'aionrs git 仓库可读' -Expected '存在且为 git 仓库' -Actual ('missing/not git: ' + $aionrsRepo) -Pass $false -Pending $false -Note '脚本/环境错误：路径或仓库不存在'
} else {
  $tagFull = Resolve-Commit $aionrsRepo $expectedTag
  $tagExists = -not [string]::IsNullOrEmpty($tagFull)

  Invoke-Check -Id 'A1' -Name 'aionrs git describe --tags' -Expected ($expectedTag + ' 或 ' + $expectedTag + '-N-g<sha>') -Body {
    $d = Git-Run $aionrsRepo @('describe', '--tags')
    $actual = if ($d.Code -eq 0 -and $d.Out) { $d.Out } else { 'error(code=' + $d.Code + '): ' + $d.Out }
    $pass = ($d.Code -eq 0) -and ($d.Out -match ('^' + [regex]::Escape($expectedTag) + '($|-)'))
    return (New-Result -Actual $actual -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'A2' -Name ('aionrs tag ' + $expectedTag + ' 存在') -Expected ($expectedTag + ' -> commit') -Body {
    if ($tagExists) { return (New-Result -Actual $tagFull -Pass $true) }
    $tags = Git-Run $aionrsRepo @('tag', '--sort=-creatordate')
    $latest = (@($tags.Out -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 3) -join ', ')
    return (New-Result -Actual ('tag ' + $expectedTag + ' 不存在；现有最新 tag: ' + $latest) -Pass $false -Pending $true)
  }

  $ai = 0
  foreach ($sha in $ancestors) {
    $ai++
    $checkId = 'A' + (2 + $ai)   # A3..A6
    Invoke-Check -Id $checkId -Name ('aionrs ' + $expectedTag + ' 含 ' + $sha) -Expected ($sha + ' 是 ' + $expectedTag + ' 的祖先') -Body {
      $full = Resolve-Commit $aionrsRepo $sha
      if (-not $full) {
        return (New-Result -Actual ('commit ' + $sha + ' 无法解析') -Pass $false -Pending $true -Note '尚未满足（前置未齐）：提交不存在')
      }
      if (-not $tagExists) {
        return (New-Result -Actual ('commit=' + $full.Substring(0, 12) + ' ; tag ' + $expectedTag + ' 不存在，无法判定祖先') -Pass $false -Pending $true)
      }
      $anc = Test-Ancestor $aionrsRepo $full $expectedTag
      return (New-Result -Actual ('commit=' + $full.Substring(0, 12) + ' ancestor_of_' + $expectedTag + '=' + $anc) -Pass $anc -Pending (-not $anc))
    }
  }

  $ai2 = 0
  foreach ($sha in $extraAionrsCommits) {
    $ai2++
    Invoke-Check -Id ('A6-' + $ai2) -Name ('aionrs HEAD 含 ' + $sha + '（-AionrsCommits）') -Expected ($sha + ' 是 HEAD 祖先') -Body {
      $full = Resolve-Commit $aionrsRepo $sha
      if (-not $full) {
        return (New-Result -Actual ('commit ' + $sha + ' 无法解析') -Pass $false -Pending $true)
      }
      $anc = Test-Ancestor $aionrsRepo $full 'HEAD'
      return (New-Result -Actual ('commit=' + $full.Substring(0, 12) + ' ancestor_of_HEAD=' + $anc) -Pass $anc -Pending (-not $anc))
    }
  }

  Invoke-Check -Id 'A7' -Name ('aionrs ' + $aionrsRef + ' 含 ' + $aionrsTask + ' 提交') -Expected ($aionrsTask + ' 提交存在且是 ' + $aionrsRef + ' 祖先（sha（-AionrsTaskShas）或标题 grep 任一）') -Body {
    $task = $aionrsTask
    if ([string]::IsNullOrWhiteSpace($task) -or (Test-Tbd $task)) {
      return (New-Result -Actual ('待填：未提供 ' + $forkLabel + ' aionrs 任务号') -Pass $false -Pending $true -Note ($tbdWord + '：请传 -AionrsTasks "P5-xxx"（可配 -AionrsTaskShas "P5-xxx=<sha>"）'))
    }
    $shaSpec = if ($aionrsTaskShaMap.ContainsKey($task)) { $aionrsTaskShaMap[$task] } else { '' }
    $c = Find-TaskCommit $aionrsRepo $task
    $cands = @()
    if ($shaSpec) {
      $full = Resolve-Commit $aionrsRepo $shaSpec
      if (-not $full) {
        return (New-Result -Actual ('传入 sha 无法解析: ' + $shaSpec) -Pass $false -Pending $false -Note '错误：-AionrsTaskShas 提供的 sha 无法解析')
      }
      $cands += [pscustomobject]@{ Source = 'sha'; Short = $shaSpec; Full = $full; Subject = '' }
    }
    if ($c.Found) { $cands += [pscustomobject]@{ Source = 'grep'; Short = $c.Short; Full = $c.Full; Subject = $c.Subject } }
    if ($cands.Count -eq 0) {
      return (New-Result -Actual ('HEAD 历史中无 ' + $task + ' 提交（未提交/未落）') -Pass $false -Pending $true -Note ('未传 sha；标题不含任务号时将误报，请传 -AionrsTaskShas "' + $task + '=<sha>"'))
    }
    $refFull = Resolve-Commit $aionrsRepo $aionrsRef
    if (-not $refFull) {
      return (New-Result -Actual ('引用 ' + $aionrsRef + ' 无法解析') -Pass $false -Pending $true -Note '尚未满足（前置未齐）：基准引用（tag / -AionrsTaskRef）不存在')
    }
    $parts = @(); $any = $false
    foreach ($cand in $cands) {
      $anc = Test-Ancestor $aionrsRepo $cand.Full $aionrsRef
      if ($anc) { $any = $true }
      $parts += ($cand.Source + '=' + $cand.Short + $(if ($cand.Subject) { ' (' + $cand.Subject + ')' } else { '' }) + ' ancestor_of_' + $aionrsRef + '=' + $anc)
    }
    $note = ''
    if (-not $any -and -not $shaSpec) {
      if ($c.Found) { $note = ('提交存在但不在 ' + $aionrsRef + ' 历史中（可能为 tag 之后提交）；若 ' + $forkLabel + ' 含 tag 后提交请传 -AionrsTaskRef HEAD（或新 tag）') }
      else { $note = ('未传 sha；若该提交标题不含任务号请传 -AionrsTaskShas "' + $task + '=<sha>"') }
    }
    return (New-Result -Actual ($parts -join ' ; ') -Pass $any -Pending (-not $any) -Note $note)
  }

  Invoke-Check -Id 'A8' -Name 'aionrs ahead=0（origin push 后）' -Expected ('rev-list origin/' + $Branch + '..HEAD 计数 = 0 且 git log 空') -Body {
    $br = (Git-Run $aionrsRepo @('branch', '--show-current')).Out
    $cnt = (Git-Run $aionrsRepo @('rev-list', '--count', ('origin/' + $Branch + '..HEAD'))).Out
    $log = (Git-Run $aionrsRepo @('log', '--oneline', ('origin/' + $Branch + '..HEAD'))).Out
    $n = -1
    $null = [int]::TryParse($cnt, [ref]$n)
    $pass = ($n -eq 0) -and (-not $log)
    $sample = if ($log) { ($log -split "`r?`n" | Select-Object -First 5) -join ' ; ' } else { '' }
    return (New-Result -Actual ('branch=' + $br + ' ahead=' + $cnt + $(if ($sample) { ' ; ' + $sample } else { '' })) -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'A9' -Name 'aionrs 工作区干净' -Expected 'git status --porcelain 为空' -Body {
    $st = (Git-Run $aionrsRepo @('status', '--porcelain=v1')).Out
    $lines = @($st -split "`r?`n" | Where-Object { $_ -and $_.Trim() })
    $pass = ($lines.Count -eq 0)
    $sample = if ($lines.Count -gt 0) { ($lines | Select-Object -First 3 | ForEach-Object { $_.Trim() }) -join ' ; ' } else { '' }
    return (New-Result -Actual ('dirty_count=' + $lines.Count + $(if ($sample) { ' ; ' + $sample } else { '' })) -Pass $pass -Pending (-not $pass))
  }
}

# ===========================================================================
# B. AionCore
# ===========================================================================
Say ''
Say '== B. AionCore =='

$coreOk = Test-Repo $aionCore
if (-not $coreOk) {
  Add-Row -Id 'B0' -Name 'AionCore git 仓库可读' -Expected '存在且为 git 仓库' -Actual ('missing/not git: ' + $aionCore) -Pass $false -Pending $false -Note '脚本/环境错误：路径或仓库不存在'
} else {
  $aionrsTagFull = if ($aionrsOk) { Resolve-Commit $aionrsRepo $expectedTag } else { '' }

  Invoke-Check -Id 'B1' -Name ('AionCore Cargo.toml aionrs tag 已升 ' + $expectedTag) -Expected ('全部 aionrs 依赖 tag = ' + $expectedTag) -Body {
    $tomlPath = Join-Path $aionCore 'Cargo.toml'
    $toml = Get-Content -LiteralPath $tomlPath -Raw
    $ms = [regex]::Matches($toml, 'git = "https://github\.com/technicas/aionrs\.git",\s*tag = "(v[^"]+)"')
    $tags = @($ms | ForEach-Object { $_.Groups[1].Value })
    $uniq = @($tags | Sort-Object -Unique)
    if ($uniq.Count -eq 0) {
      return (New-Result -Actual 'Cargo.toml 中未找到 aionrs tag 依赖行' -Pass $false -Pending $false -Note '脚本/环境错误：未匹配到依赖行')
    }
    $pass = ($uniq.Count -eq 1) -and ($uniq[0] -eq $expectedTag)
    return (New-Result -Actual ('unique=' + ($uniq -join ',') + ' lines=' + $tags.Count) -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'B2' -Name ('AionCore Cargo.lock aionrs 钉 ' + $expectedTag + '#<sha> 且与本地 tag 一致') -Expected ($expectedTag + '#<' + $expectedTag + ' commit sha>') -Body {
    $lockPath = Join-Path $aionCore 'Cargo.lock'
    $lock = Get-Content -LiteralPath $lockPath -Raw
    $ms = [regex]::Matches($lock, 'aionrs\.git\?tag=([^"#]+)#([0-9a-f]{40})')
    $tags = @($ms | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    $shas = @($ms | ForEach-Object { $_.Groups[2].Value } | Sort-Object -Unique)
    if ($tags.Count -eq 0) {
      return (New-Result -Actual 'Cargo.lock 中未找到 aionrs.git source 行' -Pass $false -Pending $false -Note '脚本/环境错误：未匹配到 Cargo.lock source')
    }
    $tagOk = ($tags.Count -eq 1) -and ($tags[0] -eq $expectedTag)
    $shaOk = $false
    if ($tagOk -and $shas.Count -eq 1 -and $aionrsTagFull) { $shaOk = ($shas[0] -eq $aionrsTagFull) }
    $pending = -not $tagOk
    $pass = $tagOk -and $shaOk
    $note = ''
    if ($tagOk -and -not $shaOk) { $note = '错误：lock sha 与本地 ' + $expectedTag + ' commit 不一致' }
    $actual = 'lock_tag=' + ($tags -join ',') + ' lock_sha=' + (($shas | ForEach-Object { $_.Substring(0, 12) }) -join ',') + ' local_tag_sha=' + $(if ($aionrsTagFull) { $aionrsTagFull.Substring(0, 12) } else { '(tag 不存在)' }) + ' lines=' + $ms.Count
    return (New-Result -Actual $actual -Pass $pass -Pending $pending -Note $note)
  }

  $bi = 2
  foreach ($sha in $expectedCoreCommits) {
    $bi++
    $checkId = 'B' + $bi   # B3..
    Invoke-Check -Id $checkId -Name ('AionCore HEAD 含 ' + $sha) -Expected ($sha + ' 是 HEAD 祖先') -Body {
      $full = Resolve-Commit $aionCore $sha
      if (-not $full) {
        return (New-Result -Actual ('commit ' + $sha + ' 无法解析') -Pass $false -Pending $true)
      }
      $anc = Test-Ancestor $aionCore $full 'HEAD'
      return (New-Result -Actual ('commit=' + $full.Substring(0, 12) + ' ancestor_of_HEAD=' + $anc) -Pass $anc -Pending (-not $anc))
    }
  }

  if ($tbdCoreCommits.Count -gt 0) {
    $bi++
    Invoke-Check -Id ('B' + $bi) -Name ('AionCore ' + $forkLabel + ' 批提交已传（-AionCoreCommits）') -Expected ('至少 1 个 ' + $forkLabel + ' AionCore 提交 sha（' + ($expectedCoreBase -join ',') + ' 基线之外）') -Body {
      return (New-Result -Actual '待填：未提供 -AionCoreCommits' -Pass $false -Pending $true -Note ($tbdWord + '：请传 -AionCoreCommits "sha1,sha2"（基线 ' + ($expectedCoreBase -join ',') + ' 已内置）'))
    }
  }

  $ti = $bi
  foreach ($task in $expectedCoreTasks) {
    $ti++
    $checkId = 'B' + $ti   # B(n+1)..
    Invoke-Check -Id $checkId -Name ('AionCore HEAD 含 ' + $task + ' 提交') -Expected ($task + ' 提交存在且在 HEAD 历史（sha 或标题 grep 任一）') -Body {
      if (Test-Tbd $task) {
        return (New-Result -Actual ('待填：未提供 ' + $forkLabel + ' AionCore 任务列表') -Pass $false -Pending $true -Note ($tbdWord + '：请传 -AionCoreTasks "P5-xxx,P5-yyy"（标题不含任务号的任务用 -AionCoreTaskShas 钉 sha）'))
      }
      $shaSpec = if ($coreTaskShaMap.ContainsKey($task)) { $coreTaskShaMap[$task] } else { '' }
      $c = Find-TaskCommit $aionCore $task
      $cands = @()
      if ($shaSpec) {
        $full = Resolve-Commit $aionCore $shaSpec
        if (-not $full) {
          return (New-Result -Actual ('传入 sha 无法解析: ' + $shaSpec) -Pass $false -Pending $false -Note ('错误：-AionCoreTaskShas 提供的 ' + $task + ' sha 无法解析'))
        }
        $cands += [pscustomobject]@{ Source = 'sha'; Short = $shaSpec; Full = $full; Subject = '' }
      }
      if ($c.Found) { $cands += [pscustomobject]@{ Source = 'grep'; Short = $c.Short; Full = $c.Full; Subject = $c.Subject } }
      if ($cands.Count -eq 0) {
        return (New-Result -Actual ('HEAD 历史中无 ' + $task + ' 提交（未提交/未落）') -Pass $false -Pending $true -Note ('未传 sha；标题不含任务号时将误报，请传 -AionCoreTaskShas "' + $task + '=<sha>"'))
      }
      $parts = @(); $any = $false
      foreach ($cand in $cands) {
        $anc = Test-Ancestor $aionCore $cand.Full 'HEAD'
        if ($anc) { $any = $true }
        $parts += ($cand.Source + '=' + $cand.Short + $(if ($cand.Subject) { ' (' + $cand.Subject + ')' } else { '' }) + ' ancestor_of_HEAD=' + $anc)
      }
      $note = ''
      if (-not $any -and -not $shaSpec) {
        if ($c.Found) { $note = '提交存在但不在 HEAD 历史中（可能在其它分支/未合入）' }
        else { $note = '未传 sha；若该提交标题不含任务号请传 -AionCoreTaskShas "' + $task + '=<sha>"' }
      }
      return (New-Result -Actual ($parts -join ' ; ') -Pass $any -Pending (-not $any) -Note $note)
    }
  }

  Invoke-Check -Id ('B' + ($ti + 1)) -Name 'AionCore 工作区仅 4 个既有未跟踪 JSON（tracked clean）' -Expected ('tracked 改动 0；untracked ⊆ ' + ($allowedUntrackedList -join ',')) -Body {
    $st = (Git-Run $aionCore @('status', '--porcelain=v1')).Out
    $lines = @($st -split "`r?`n" | Where-Object { $_ -and $_.Trim() })
    $tracked = @($lines | Where-Object { -not $_.StartsWith('?? ') })
    $untracked = @($lines | Where-Object { $_.StartsWith('?? ') } | ForEach-Object { $_.Substring(3).Trim().Trim('"') })
    $unexpected = @($untracked | Where-Object { $allowedUntrackedList -notcontains $_ })
    $pass = ($tracked.Count -eq 0) -and ($unexpected.Count -eq 0)
    $tSample = if ($tracked.Count -gt 0) { ($tracked | Select-Object -First 5 | ForEach-Object { $_.Trim() }) -join ' ; ' } else { '' }
    $uSample = if ($untracked.Count -gt 0) { ($untracked | Select-Object -First 6) -join ',' } else { '(none)' }
    $actual = 'tracked=' + $tracked.Count + $(if ($tSample) { ' [' + $tSample + ']' } else { '' }) + ' untracked=' + $untracked.Count + ' [' + $uSample + '] unexpected=' + $unexpected.Count
    return (New-Result -Actual $actual -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id ('B' + ($ti + 2)) -Name 'AionCore ahead=0 且 git log origin..HEAD 为空' -Expected ('rev-list origin/' + $Branch + '..HEAD = 0；log 空') -Body {
    $br = (Git-Run $aionCore @('branch', '--show-current')).Out
    $cnt = (Git-Run $aionCore @('rev-list', '--count', ('origin/' + $Branch + '..HEAD'))).Out
    $log = (Git-Run $aionCore @('log', '--oneline', ('origin/' + $Branch + '..HEAD'))).Out
    $n = -1
    $null = [int]::TryParse($cnt, [ref]$n)
    $pass = ($n -eq 0) -and (-not $log)
    $sample = if ($log) { ($log -split "`r?`n" | Select-Object -First 5) -join ' ; ' } else { '' }
    return (New-Result -Actual ('branch=' + $br + ' ahead=' + $cnt + $(if ($sample) { ' ; ' + $sample } else { '' })) -Pass $pass -Pending (-not $pass))
  }
}

# ===========================================================================
# C. AionUi
# ===========================================================================
Say ''
Say '== C. AionUi =='

$uiOk = Test-Repo $aionUi
if (-not $uiOk) {
  Add-Row -Id 'C0' -Name 'AionUi git 仓库可读' -Expected '存在且为 git 仓库' -Actual ('missing/not git: ' + $aionUi) -Pass $false -Pending $false -Note '脚本/环境错误：路径或仓库不存在'
} else {
  Invoke-Check -Id 'C1' -Name ('AionUi package.json version == ' + $expectedVer) -Expected $expectedVer -Body {
    $pkgPath = Join-Path $aionUi 'package.json'
    $pkg = Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json
    $ver = [string]$pkg.version
    $pass = ($ver -eq $expectedVer)
    return (New-Result -Actual $ver -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'C2' -Name ('AionUi HEAD 含 ' + $expectedAionUiCommit) -Expected ($expectedAionUiCommit + ' 是 HEAD 祖先') -Body {
    if ([string]::IsNullOrWhiteSpace($expectedAionUiCommit) -or (Test-Tbd $expectedAionUiCommit)) {
      return (New-Result -Actual ('待填：未提供 AionUi ' + $forkLabel + ' 提交') -Pass $false -Pending $true -Note ($tbdWord + '：请传 -AionUiCommit <sha>'))
    }
    $full = Resolve-Commit $aionUi $expectedAionUiCommit
    if (-not $full) {
      return (New-Result -Actual ('commit ' + $expectedAionUiCommit + ' 无法解析') -Pass $false -Pending $true)
    }
    $anc = Test-Ancestor $aionUi $full 'HEAD'
    return (New-Result -Actual ('commit=' + $full.Substring(0, 12) + ' ancestor_of_HEAD=' + $anc) -Pass $anc -Pending (-not $anc))
  }

  Invoke-Check -Id 'C3' -Name 'AionUi git status --short 为空（落仓后）' -Expected 'git status --short 空' -Body {
    $st = (Git-Run $aionUi @('status', '--short')).Out
    $lines = @($st -split "`r?`n" | Where-Object { $_ -and $_.Trim() })
    $pass = ($lines.Count -eq 0)
    $sample = if ($lines.Count -gt 0) { ($lines | Select-Object -First 6 | ForEach-Object { $_.Trim() }) -join ' ; ' } else { '' }
    return (New-Result -Actual ('dirty_count=' + $lines.Count + $(if ($sample) { ' ; ' + $sample } else { '' })) -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'C4' -Name 'AionUi ahead=0（门禁 push 后）' -Expected ('rev-list origin/' + $Branch + '..HEAD 计数 = 0') -Body {
    $br = (Git-Run $aionUi @('branch', '--show-current')).Out
    $cnt = (Git-Run $aionUi @('rev-list', '--count', ('origin/' + $Branch + '..HEAD'))).Out
    $log = (Git-Run $aionUi @('log', '--oneline', ('origin/' + $Branch + '..HEAD'))).Out
    $n = -1
    $null = [int]::TryParse($cnt, [ref]$n)
    $pass = ($n -eq 0) -and (-not $log)
    $sample = if ($log) { ($log -split "`r?`n" | Select-Object -First 3) -join ' ; ' } else { '' }
    return (New-Result -Actual ('branch=' + $br + ' ahead=' + $cnt + $(if ($sample) { ' ; ' + $sample } else { '' })) -Pass $pass -Pending (-not $pass))
  }

  Invoke-Check -Id 'C5' -Name ('docs/fork 中「' + $placeholderPattern + '」命中数 = 0') -Expected '0 命中' -Body {
    if ([string]::IsNullOrWhiteSpace($placeholderPattern) -or (Test-Tbd $placeholderPattern)) {
      return (New-Result -Actual '待填：未提供 docs/fork 占位串' -Pass $false -Pending $true -Note ($tbdWord + '：请传 -PlaceholderPattern "待回填（P5-xxxx）"（按 docs/fork Inventory）'))
    }
    $docsFork = Join-Path $aionUi 'docs\fork'
    if (-not (Test-Path -LiteralPath $docsFork)) {
      return (New-Result -Actual ('docs fork directory missing: ' + $docsFork) -Pass $false -Pending $false -Note '脚本/环境错误：目录不存在')
    }
    $hits = @(Get-ChildItem -LiteralPath $docsFork -Recurse -File | Select-String -SimpleMatch -Pattern $placeholderPattern)
    $pass = ($hits.Count -eq 0)
    $sample = ''
    if ($hits.Count -gt 0) {
      $sample = ($hits | Select-Object -First 3 | ForEach-Object {
        $rel = $_.Path.Substring($docsFork.Length).TrimStart('\')
        $rel + ':' + $_.LineNumber
      }) -join ' ; '
    }
    return (New-Result -Actual ('hits=' + $hits.Count + $(if ($sample) { ' [' + $sample + ']' } else { '' })) -Pass $pass -Pending (-not $pass))
  }
}

# ===========================================================================
# D. Environment
# ===========================================================================
Say ''
Say '== D. Environment =='

Invoke-Check -Id 'D1' -Name ('D 盘可用 >= ' + $minFreeGiB + ' GiB') -Expected ('>= ' + $minFreeGiB + ' GiB (PowerShell Get-PSDrive D)') -Body {
  $drive = Get-PSDrive -Name D -ErrorAction Stop
  $freeB = [int64]$drive.Free
  $freeGiB = [math]::Round($freeB / 1GB, 2)
  $pass = ($freeGiB -ge $minFreeGiB)
  return (New-Result -Actual ($freeGiB.ToString() + ' GiB (' + $freeB + ' B)') -Pass $pass -Pending (-not $pass))
}

Invoke-Check -Id 'D2' -Name ('代理 ' + $ProxyHost + ':' + $ProxyPort + ' TCP 通') -Expected 'TcpTestSucceeded = True' -Body {
  $t = Test-NetConnection -ComputerName $ProxyHost -Port $ProxyPort -WarningAction SilentlyContinue
  $ok = [bool]$t.TcpTestSucceeded
  return (New-Result -Actual ('TcpTestSucceeded=' + $ok) -Pass $ok -Pending (-not $ok))
}

Invoke-Check -Id 'D3' -Name '目标构建目录未被占用' -Expected ('pack-out-p*-' + $forkShort + ' / aioncore-bundle-p*-' + $forkShort + ' 不存在；指定 -PackTaskId 时 aioncore-src/bundle/pack-out 同名不存在') -Body {
  if (-not (Test-Path -LiteralPath $buildDir)) {
    return (New-Result -Actual ('.build 目录不存在: ' + $buildDir) -Pass $false -Pending $false -Note '脚本/环境错误：构建根目录不存在')
  }
  $dirs = @(Get-ChildItem -LiteralPath $buildDir -Directory -ErrorAction SilentlyContinue)
  $packFork = @($dirs | Where-Object { $_.Name -like ('pack-out-p*-' + $forkShort) })
  $bundleFork = @($dirs | Where-Object { $_.Name -like ('aioncore-bundle-p*-' + $forkShort) })
  $historyBundles = @($dirs | Where-Object { $_.Name -like 'aioncore-bundle-p*' })
  $conflicts = @()
  $conflicts += @($packFork | ForEach-Object { $_.Name })
  $conflicts += @($bundleFork | ForEach-Object { $_.Name })
  $taskPart = ''
  if ($PackTaskId) {
    $taskTargets = @(('aioncore-src-p' + $PackTaskId), ('aioncore-bundle-p' + $PackTaskId), ('pack-out-p' + $PackTaskId + '-' + $forkShort))
    foreach ($tn in $taskTargets) {
      if (Test-Path -LiteralPath (Join-Path $buildDir $tn)) { $conflicts += $tn }
    }
    $taskPart = ' ; taskId=' + $PackTaskId + ' targets=' + ($taskTargets -join ',')
  }
  $conflicts = @($conflicts | Sort-Object -Unique)
  $actual = ('pack-out-p*-' + $forkShort + '=') + $packFork.Count + (' ; aioncore-bundle-p*-' + $forkShort + '=') + $bundleFork.Count + ' ; existing-bundle-dirs=' + $historyBundles.Count + ' (历史回滚点)' + $taskPart + ' ; conflicts=' + $(if ($conflicts.Count -gt 0) { $conflicts -join ',' } else { '(none)' })
  if ($conflicts.Count -gt 0) {
    return (New-Result -Actual $actual -Pass $false -Pending $true -Note '尚未满足（前置未齐）：目标目录冲突（不可覆盖）')
  }
  if (-not $PackTaskId) {
    return (New-Result -Actual $actual -Pass $false -Pending $true -Note '未指定 -PackTaskId：实际 bundle 目录名为 aioncore-bundle-p<id>（无 -forkNN 后缀），不传无法核对同名冲突；出包时必带 -PackTaskId <NNNN>')
  }
  return (New-Result -Actual $actual -Pass $true)
}

Invoke-Check -Id 'D4' -Name ('update-app.cmd 第 22 行指向 pack-out-p*-' + $forkShort) -Expected ('line 22 matches ^set "PACKSRC=' + $Root + '\.build\pack-out-p\d+-' + $forkShort + '\win-unpacked"$') -Body {
  if (-not (Test-Path -LiteralPath $updateApp)) {
    return (New-Result -Actual ('missing: ' + $updateApp) -Pass $false -Pending $false -Note '脚本/环境错误：文件不存在')
  }
  $lines = @(Get-Content -LiteralPath $updateApp)
  $line22 = if ($lines.Count -ge 22) { [string]$lines[21] } else { '' }
  $line23 = if ($lines.Count -ge 23) { [string]$lines[22] } else { '' }
  $rx = '^set "PACKSRC=' + [regex]::Escape($Root) + '\\\.build\\pack-out-p\d+-' + $forkShort + '\\win-unpacked"$'
  $pass = ($line22 -match $rx)
  $actual = 'line22=' + $line22 + ' ; line23=' + $line23
  return (New-Result -Actual $actual -Pass $pass -Pending (-not $pass))
}

Invoke-Check -Id 'D5' -Name 'App 版本只读（不启动/不修改）' -Expected '可读取且不修改（信息项；不以版本号判 FAIL）' -Body {
  if (-not (Test-Path -LiteralPath $appExe)) {
    return (New-Result -Actual ('missing: ' + $appExe) -Pass $false -Pending $false -Note '信息项：App 可执行文件不存在')
  }
  $fi = Get-Item -LiteralPath $appExe
  $ver = $fi.VersionInfo.FileVersion
  $procs = @(Get-Process -Name AionUi -ErrorAction SilentlyContinue).Count
  $actual = 'FileVersion=' + $ver + ' ProductVersion=' + $fi.VersionInfo.ProductVersion + ' mtime=' + $fi.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss') + ' runningAionUiProcs=' + $procs + ' (只读)'
  return (New-Result -Actual $actual -Pass ($true) -Note '只读信息；未启动、未覆盖、未触碰运行进程')
}

# --- informational (not counted as PASS/FAIL rows) --------------------------
Say ''
Say '== Info (not counted) =='
try {
  $procNames = @('cargo', 'rustc', 'nextest', 'just', 'bun', 'sccache')
  $procs = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $procNames -contains $_.ProcessName })
  $byName = @($procs | Group-Object ProcessName | Sort-Object Name | ForEach-Object { $_.Name + '=' + $_.Count })
  Say ('[info] 并发编译进程: ' + $(if ($byName.Count -gt 0) { $byName -join ', ' } else { '无' }))
  $gateMatches = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe' OR Name='cmd.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'gate-push|run-gate|aionui-gate' })
  Say ('[info] gate-push/run-gate 进程: ' + $gateMatches.Count)
} catch {
  Say ('[info] 进程信息读取异常: ' + $_.Exception.Message)
}

# --- summary ----------------------------------------------------------------
$total = $script:Rows.Count
$passCount = @($script:Rows | Where-Object { $_.Pass }).Count
$failRows = @($script:Rows | Where-Object { -not $_.Pass })
$pendingCount = @($failRows | Where-Object { $_.Pending }).Count
$errorCount = $failRows.Count - $pendingCount
$failedIds = @($failRows | ForEach-Object { $_.Id })

Say ''
Say '======================================================================'
Say ('汇总: 共 {0} 项, PASS {1}, FAIL {2}（其中 尚未满足（前置未齐） {3}, 错误 {4}）' -f $total, $passCount, $failRows.Count, $pendingCount, $errorCount)
if ($failedIds.Count -gt 0) { Say ('FAIL 项: ' + ($failedIds -join ', ')) }
Say '说明: 备注「尚未满足（前置未齐）」= 出包前置条件尚未达成（当前阶段正常，非脚本错误）；备注「脚本/环境错误」= 命令/环境异常需排查。'
Say ('exit=' + $(if ($failRows.Count -gt 0) { 1 } else { 0 }))
Say '======================================================================'

try {
  $script:Lines | Set-Content -LiteralPath $OutFile -Encoding utf8
  Write-Host ('[info] 结果已写入: ' + $OutFile)
} catch {
  Write-Host ('[WARN] 写入 OutFile 失败: ' + $_.Exception.Message)
}

if ($failRows.Count -gt 0) { exit 1 } else { exit 0 }
