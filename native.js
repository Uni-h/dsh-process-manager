/**
 * Windows data collection and fixed operations through PowerShell.
 *
 * Every script is a constant template. Request data travels as a Base64 JSON
 * blob that the script parses after a strict allow-list check, so nothing a
 * client sends is ever concatenated into PowerShell source. Results (and UAC
 * elevation results) come back through a unique temp file because the host
 * runs the child with stdio ignored.
 */
import { spawn } from 'node:child_process'
import { readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const POWERSHELL = 'powershell.exe'
const READ_TIMEOUT_MS = 45 * 1000
const OPERATION_TIMEOUT_MS = 90 * 1000
const ELEVATED_TIMEOUT_MS = 5 * 60 * 1000

export function isWindows() {
  return process.platform === 'win32'
}

function encodedCommand(script) {
  return Buffer.from(script, 'utf16le').toString('base64')
}

function payloadBase64(value) {
  return Buffer.from(JSON.stringify(value ?? {}), 'utf8').toString('base64')
}

function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`
}

function resultPathFor(prefix) {
  return path.join(os.tmpdir(), `dsh-proc-${prefix}-${randomUUID()}.json`)
}

function resultWriter(resultPath) {
  return `[IO.File]::WriteAllText(${psQuote(resultPath)}, ($r | ConvertTo-Json -Depth 8 -Compress), (New-Object System.Text.UTF8Encoding($false)))`
}

function failure(code, message, extra = {}) {
  const error = new Error(message)
  error.code = code
  Object.assign(error, extra)
  return error
}

function spawnAndWait(args, { signal, timeoutMs }) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(POWERSHELL, args, { windowsHide: true, stdio: 'ignore' })
    } catch (error) {
      resolve({ code: -1, error })
      return
    }
    let settled = false
    let timer = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer !== null) clearTimeout(timer)
      if (signal && onAbort) signal.removeEventListener('abort', onAbort)
      resolve(value)
    }
    const onAbort = signal === undefined ? undefined : () => {
      try { child.kill() } catch { /* already gone */ }
      finish({ code: -3, error: failure('ABORTED', '操作已取消') })
    }
    timer = setTimeout(() => {
      try { child.kill() } catch { /* already gone */ }
      finish({ code: -2, error: failure('TIMEOUT', 'PowerShell 操作超时') })
    }, timeoutMs)
    if (signal) {
      if (signal.aborted) {
        onAbort()
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }
    child.on('error', error => finish({ code: -1, error }))
    child.on('close', code => finish({ code }))
  })
}

async function readJson(resultPath) {
  try {
    const text = await readFile(resultPath, 'utf8')
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return undefined
  } finally {
    await rm(resultPath, { force: true }).catch(() => {})
  }
}

async function runScript(body, { signal, timeoutMs = OPERATION_TIMEOUT_MS, prefix = 'op', elevate = false } = {}) {
  if (!isWindows()) throw failure('UNSUPPORTED_PLATFORM', '该功能仅支持 Windows')
  const resultPath = resultPathFor(prefix)
  const script = `${body}\n${resultWriter(resultPath)}\n`
  const encoded = encodedCommand(script)
  if (elevate) {
    const launcher = `$p = Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand',${psQuote(encoded)}; if ($null -eq $p) { exit 1 }; exit $p.ExitCode`
    await spawnAndWait(['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', launcher], {
      signal: undefined,
      timeoutMs: ELEVATED_TIMEOUT_MS,
    })
    const result = await readJson(resultPath)
    if (result === undefined) {
      throw failure('ELEVATION_DENIED', '未获得管理员权限（UAC 被取消或被策略阻止），未做任何修改')
    }
    return result
  }
  const outcome = await spawnAndWait(['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
    signal,
    timeoutMs,
  })
  if (outcome.code === -3) throw outcome.error
  if (outcome.code === -2) throw outcome.error
  const result = await readJson(resultPath)
  if (result === undefined) {
    throw failure('POWERSHELL_FAILED', 'PowerShell 没有返回结果，可能被安全软件拦截或脚本执行失败')
  }
  return result
}

// ---------------------------------------------------------------------------
// Collection
// ---------------------------------------------------------------------------

const COLLECT_BODY = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$cores = [Environment]::ProcessorCount
$now = (Get-Date).ToString('o')

$first = @{}
foreach ($p in (Get-Process)) {
  try { $first[[int]$p.Id] = [double]$p.CPU } catch { }
}
Start-Sleep -Milliseconds 400
$second = @{}
foreach ($p in (Get-Process)) {
  try {
    $id = [int]$p.Id
    $second[$id] = [pscustomobject]@{
      cpu = [double]$p.CPU
      mem = [double]$p.WorkingSet64
      win = [long]$p.MainWindowHandle
      title = [string]$p.MainWindowTitle
    }
  } catch { }
}

function Resolve-ExePath([string]$commandText) {
  if ([string]::IsNullOrWhiteSpace($commandText)) { return '' }
  $textValue = $commandText.Trim()
  if ($textValue.StartsWith('"')) {
    $end = $textValue.IndexOf('"', 1)
    if ($end -gt 1) { $candidate = $textValue.Substring(1, $end - 1) } else { $candidate = $textValue.Trim('"') }
    return $candidate.Trim('"')
  }
  $parts = $textValue -split ' '
  for ($index = 1; $index -le $parts.Count; $index++) {
    $candidate = (($parts[0..($index - 1)]) -join ' ').Trim('"')
    try { $expanded = [Environment]::ExpandEnvironmentVariables($candidate) } catch { $expanded = $candidate }
    if (Test-Path -LiteralPath $expanded -PathType Leaf) { return $expanded.Trim('"') }
    $token = ($parts[$index - 1]).Trim('"')
    if ($token -match '\.(exe|com|bat|cmd|lnk|dll)$') { return $expanded.Trim('"') }
    if ($token.StartsWith('-')) { break }
  }
  return (($parts[0] -replace '"', ''))
}

$versionCache = @{}
function Get-Publisher([string]$exePath) {
  if ([string]::IsNullOrWhiteSpace($exePath)) { return '' }
  if ($versionCache.ContainsKey($exePath)) { return [string]$versionCache[$exePath] }
  $publisher = ''
  try {
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($exePath)
    $publisher = [string]$info.CompanyName
  } catch { }
  $versionCache[$exePath] = $publisher
  return $publisher
}

function Read-ApprovedMap([string]$hive, [string]$subKey) {
  $map = @{}
  $path = $hive + ':\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\' + $subKey
  if (-not (Test-Path -LiteralPath $path)) { return $map }
  try {
    $values = Get-ItemProperty -LiteralPath $path
    foreach ($property in $values.PSObject.Properties) {
      if ($property.Name -like 'PS*') { continue }
      $bytes = $property.Value
      $state = 'unknown'
      $raw = ''
      if ($bytes -is [byte[]]) {
        if ($bytes.Length -ge 1) {
          if ($bytes[0] -eq 3) { $state = 'disabled' }
          elseif ($bytes[0] -eq 2 -or $bytes[0] -eq 6) { $state = 'enabled' }
        }
        $raw = (($bytes | ForEach-Object { ([int]$_).ToString('X2') }) -join '')
      }
      $map[$property.Name] = [pscustomobject]@{ approved = $state; raw = $raw }
    }
  } catch { }
  return $map
}

$runDefinitions = @(
  @{ hive = 'HKCU'; key = 'Run'; path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'; approvedHive = 'HKCU'; approvedKey = 'Run' },
  @{ hive = 'HKCU'; key = 'RunOnce'; path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\RunOnce'; approvedHive = 'HKCU'; approvedKey = 'Run' },
  @{ hive = 'HKLM'; key = 'Run'; path = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'; approvedHive = 'HKLM'; approvedKey = 'Run' },
  @{ hive = 'HKLM'; key = 'Run32'; path = 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; approvedHive = 'HKLM'; approvedKey = 'Run32' },
  @{ hive = 'HKLM'; key = 'RunOnce'; path = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\RunOnce'; approvedHive = 'HKLM'; approvedKey = 'Run' },
  @{ hive = 'HKLM'; key = 'RunOnce32'; path = 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\RunOnce'; approvedHive = 'HKLM'; approvedKey = 'Run32' }
)
$approvedCache = @{}
$runEntries = New-Object System.Collections.ArrayList
foreach ($definition in $runDefinitions) {
  if (-not (Test-Path -LiteralPath $definition.path)) { continue }
  $cacheKey = $definition.approvedHive + '|' + $definition.approvedKey
  if (-not $approvedCache.ContainsKey($cacheKey)) {
    $approvedCache[$cacheKey] = Read-ApprovedMap $definition.approvedHive $definition.approvedKey
  }
  $approved = $approvedCache[$cacheKey]
  try {
    $item = Get-ItemProperty -LiteralPath $definition.path
    foreach ($property in $item.PSObject.Properties) {
      if ($property.Name -like 'PS*') { continue }
      $command = [string]$property.Value
      $exe = Resolve-ExePath $command
      $state = 'enabled'
      $raw = ''
      if ($approved.ContainsKey($property.Name)) {
        $state = $approved[$property.Name].approved
        $raw = $approved[$property.Name].raw
      }
      [void]$runEntries.Add([pscustomobject]@{
        hive = $definition.hive
        key = $definition.key
        name = [string]$property.Name
        cmd = $command
        exe = $exe
        pub = Get-Publisher $exe
        approved = $state
        raw = $raw
      })
    }
  } catch { }
}

$folderEntries = New-Object System.Collections.ArrayList
$folderDefinitions = @(
  @{ scope = 'user'; path = ($env:APPDATA + '\Microsoft\Windows\Start Menu\Programs\Startup'); approvedHive = 'HKCU' },
  @{ scope = 'machine'; path = ($env:ProgramData + '\Microsoft\Windows\Start Menu\Programs\Startup'); approvedHive = 'HKLM' }
)
$shell = $null
try { $shell = New-Object -ComObject WScript.Shell } catch { }
foreach ($definition in $folderDefinitions) {
  if (-not (Test-Path -LiteralPath $definition.path)) { continue }
  $cacheKey = $definition.approvedHive + '|StartupFolder'
  if (-not $approvedCache.ContainsKey($cacheKey)) {
    $approvedCache[$cacheKey] = Read-ApprovedMap $definition.approvedHive 'StartupFolder'
  }
  $approved = $approvedCache[$cacheKey]
  try {
    foreach ($file in (Get-ChildItem -LiteralPath $definition.path -File -Force)) {
      if ($file.Name -eq 'desktop.ini') { continue }
      $target = ''
      if ($shell -ne $null -and $file.Extension -ieq '.lnk') {
        try { $target = [string]$shell.CreateShortcut($file.FullName).TargetPath } catch { }
      }
      $exe = $target
      if ([string]::IsNullOrWhiteSpace($exe)) { $exe = $file.FullName }
      $state = 'enabled'
      $raw = ''
      if ($approved.ContainsKey($file.Name)) {
        $state = $approved[$file.Name].approved
        $raw = $approved[$file.Name].raw
      }
      [void]$folderEntries.Add([pscustomobject]@{
        scope = $definition.scope
        file = $file.Name
        path = $file.FullName
        target = $target
        exe = $exe
        pub = Get-Publisher $exe
        approved = $state
        raw = $raw
      })
    }
  } catch { }
}

$taskEntries = New-Object System.Collections.ArrayList
try {
  foreach ($task in (Get-ScheduledTask)) {
    try {
      $triggers = New-Object System.Collections.ArrayList
      foreach ($trigger in $task.Triggers) {
        $kind = [string]$trigger.CimClass.CimClassName
        if ($kind -match 'LogonTrigger') { [void]$triggers.Add('logon') }
        elseif ($kind -match 'BootTrigger') { [void]$triggers.Add('boot') }
      }
      if ($triggers.Count -eq 0) { continue }
      $exec = ''
      $arguments = ''
      $action = @($task.Actions) | Select-Object -First 1
      if ($action -ne $null) {
        $exec = [string]$action.Execute
        $arguments = [string]$action.Arguments
      }
      [void]$taskEntries.Add([pscustomobject]@{
        path = [string]$task.TaskPath
        name = [string]$task.TaskName
        state = [string]$task.State
        triggers = @($triggers | Select-Object -Unique)
        exec = $exec
        args = $arguments
        author = [string]$task.Author
        desc = [string]$task.Description
        hidden = [bool]$task.Settings.Hidden
      })
    } catch { }
  }
} catch { }

$serviceEntries = New-Object System.Collections.ArrayList
try {
  foreach ($service in (Get-CimInstance Win32_Service)) {
    try {
      $type = [string]$service.ServiceType
      if ($type -notin @('Own Process', 'Share Process', 'Interactive Process')) { continue }
      $start = [string]$service.StartMode
      $servicePath = [string]$service.PathName
      if ($start -ne 'Auto') {
        $isWindowsPath = $servicePath -match '^"?[A-Za-z]:\\Windows\\'
        if ($start -ne 'Disabled' -or $isWindowsPath) { continue }
      }
      $delayed = $false
      try {
        $keyPath = 'HKLM:\SYSTEM\CurrentControlSet\Services\' + $service.Name
        $delayed = ((Get-ItemProperty -LiteralPath $keyPath -Name DelayedAutostart -ErrorAction Stop).DelayedAutostart -eq 1)
      } catch { }
      $exe = Resolve-ExePath $servicePath
      [void]$serviceEntries.Add([pscustomobject]@{
        name = [string]$service.Name
        display = [string]$service.DisplayName
        state = [string]$service.State
        start = $start
        pid = [int]$service.ProcessId
        path = $servicePath
        desc = [string]$service.Description
        delayed = $delayed
        type = $type
        exe = $exe
        pub = Get-Publisher $exe
      })
    } catch { }
  }
} catch { }

$serviceByPid = @{}
foreach ($service in $serviceEntries) {
  if ($service.pid -le 0) { continue }
  if (-not $serviceByPid.ContainsKey($service.pid)) { $serviceByPid[$service.pid] = New-Object System.Collections.ArrayList }
  [void]$serviceByPid[$service.pid].Add([pscustomobject]@{ n = $service.name; d = $service.display; ds = $service.desc })
}

$ownPid = [int]$PID
$processEntries = New-Object System.Collections.ArrayList
$infoCache = @{}
foreach ($process in (Get-CimInstance Win32_Process)) {
  try {
    $processId = [int]$process.ProcessId
    if ($processId -eq $ownPid -or [int]$process.ParentProcessId -eq $ownPid) { continue }
    $exePath = [string]$process.ExecutablePath
    $info = $null
    if ($exePath -ne '') {
      if ($infoCache.ContainsKey($exePath)) { $info = $infoCache[$exePath] }
      else {
        try { $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($exePath) } catch { $info = $null }
        $infoCache[$exePath] = $info
      }
    }
    $sample = $second[$processId]
    $before = $first[$processId]
    $cpuPercent = 0
    if ($sample -ne $null -and $before -ne $null -and $cores -gt 0) {
      $delta = [double]$sample.cpu - [double]$before
      if ($delta -gt 0) { $cpuPercent = [math]::Round(($delta / 0.4 / $cores) * 100, 1) }
    }
    $started = ''
    if ($process.CreationDate -ne $null) {
      try { $started = ([datetime]$process.CreationDate).ToString('o') } catch { $started = [string]$process.CreationDate }
    }
    $hosted = @()
    if ($serviceByPid.ContainsKey($processId)) { $hosted = @($serviceByPid[$processId]) }
    [void]$processEntries.Add([pscustomobject]@{
      pid = $processId
      ppid = [int]$process.ParentProcessId
      name = [string]$process.Name
      path = $exePath
      cmdline = [string]$process.CommandLine
      company = if ($info) { [string]$info.CompanyName } else { '' }
      product = if ($info) { [string]$info.ProductName } else { '' }
      desc = if ($info) { [string]$info.FileDescription } else { '' }
      version = if ($info) { [string]$info.FileVersion } else { '' }
      started = $started
      session = [int]$process.SessionId
      window = if ($sample -ne $null -and $sample.win -ne 0) { 1 } else { 0 }
      title = if ($sample -ne $null) { [string]$sample.title } else { '' }
      mem = if ($sample -ne $null) { [double]$sample.mem } else { 0 }
      cpu = $cpuPercent
      svc = $hosted
    })
  } catch { }
}

$r = [pscustomobject]@{
  ok = $true
  collected_at = $now
  cores = $cores
  processes = @($processEntries)
  startup = [pscustomobject]@{
    run = @($runEntries)
    folder = @($folderEntries)
    tasks = @($taskEntries)
    services = @($serviceEntries)
  }
}
`

export async function collectSnapshot({ signal } = {}) {
  const result = await runScript(COLLECT_BODY, { signal, timeoutMs: READ_TIMEOUT_MS, prefix: 'snapshot' })
  if (result?.ok !== true) {
    throw failure('POWERSHELL_FAILED', result?.message ?? '采集失败')
  }
  return result
}

// ---------------------------------------------------------------------------
// Stop processes
// ---------------------------------------------------------------------------

const STOP_BODY_TEMPLATE = String.raw`
$ErrorActionPreference = 'Stop'
function Fail([string]$code, [string]$message) {
  throw [System.InvalidOperationException]::new($code + '|' + $message)
}
function Test-AccessDenied($exception) {
  $current = $exception
  $guard = 0
  while ($current -ne $null -and $guard -lt 6) {
    try { if ($current.HResult -eq -2147024891) { return $true } } catch { }
    if ($current -is [System.UnauthorizedAccessException]) { return $true }
    if ($current -is [System.ComponentModel.Win32Exception] -and $current.NativeErrorCode -eq 5) { return $true }
    $current = $current.InnerException
    $guard = $guard + 1
  }
  return $false
}
$payloadText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('__PAYLOAD__'))
$request = $payloadText | ConvertFrom-Json
$r = [pscustomobject]@{ ok = $false; code = 'OP_FAILED'; message = '操作失败'; results = @() }
try {
  $mode = [string]$request.mode
  if ($mode -notin @('close', 'kill')) { Fail 'BAD_ARGS' '不支持的操作方式' }
  $targets = @($request.targets)
  if ($targets.Count -eq 0) { Fail 'BAD_ARGS' '没有目标进程' }
  $protectNames = @($request.protect.names | ForEach-Object { ([string]$_).ToLowerInvariant() })
  $protectPids = @($request.protect.pids | ForEach-Object { [int]$_ })
  $live = @{}
  foreach ($entry in (Get-CimInstance Win32_Process)) {
    $live[[int]$entry.ProcessId] = $entry
  }
  $results = New-Object System.Collections.ArrayList
  $validated = New-Object System.Collections.ArrayList
  foreach ($target in $targets) {
    $processId = [int]$target.pid
    if ($protectPids -contains $processId) { Fail 'PROTECTED' '包含受保护的进程，整组操作已取消' }
    $liveEntry = $live[$processId]
    if ($liveEntry -eq $null) {
      [void]$results.Add([pscustomobject]@{ pid = $processId; ok = $false; code = 'GONE'; message = '进程已不存在，已跳过' })
      continue
    }
    if (([string]$liveEntry.Name).ToLowerInvariant() -ne ([string]$target.name).ToLowerInvariant()) {
      [void]$results.Add([pscustomobject]@{ pid = $processId; ok = $false; code = 'STALE_PROCESS'; message = '进程名已变化（PID 可能被复用），已跳过' })
      continue
    }
    if (-not [string]::IsNullOrWhiteSpace([string]$target.path) -and -not [string]::IsNullOrWhiteSpace([string]$liveEntry.ExecutablePath)) {
      if (([string]$liveEntry.ExecutablePath).ToLowerInvariant() -ne ([string]$target.path).ToLowerInvariant()) {
        [void]$results.Add([pscustomobject]@{ pid = $processId; ok = $false; code = 'STALE_PROCESS'; message = '进程路径已变化，已跳过' })
        continue
      }
    }
    if (-not [string]::IsNullOrWhiteSpace([string]$target.started) -and $liveEntry.CreationDate -ne $null) {
      $parsed = [datetime]::MinValue
      if ([datetime]::TryParse([string]$target.started, [ref]$parsed)) {
        $liveStart = [datetime]$liveEntry.CreationDate
        if ([math]::Abs(($liveStart - $parsed).TotalSeconds) -gt 5) {
          [void]$results.Add([pscustomobject]@{ pid = $processId; ok = $false; code = 'STALE_PROCESS'; message = '启动时间不匹配（PID 可能被复用），已跳过' })
          continue
        }
      }
    }
    if ($protectNames -contains ([string]$liveEntry.Name).ToLowerInvariant()) {
      Fail 'PROTECTED' (([string]$liveEntry.Name) + ' 受保护，面板不会结束它')
    }
    [void]$validated.Add([pscustomobject]@{ pid = $processId; name = [string]$liveEntry.Name })
  }
  foreach ($target in $validated) {
    try {
      if ($mode -eq 'close') {
        $process = Get-Process -Id $target.pid -ErrorAction Stop
        $closed = $process.CloseMainWindow()
        [void]$results.Add([pscustomobject]@{
          pid = $target.pid
          ok = [bool]$closed
          code = if ($closed) { 'OK' } else { 'NO_WINDOW' }
          message = if ($closed) { '已请求正常关闭' } else { '该进程没有可关闭的主窗口，请改用强制结束' }
        })
      } else {
        Stop-Process -Id $target.pid -Force -ErrorAction Stop
        Start-Sleep -Milliseconds 250
        $stillThere = Get-Process -Id $target.pid -ErrorAction SilentlyContinue
        [void]$results.Add([pscustomobject]@{
          pid = $target.pid
          ok = ($stillThere -eq $null)
          code = if ($stillThere -eq $null) { 'OK' } else { 'STILL_RUNNING' }
          message = if ($stillThere -eq $null) { '已结束' } else { '进程仍在运行（可能受保护）' }
        })
      }
    } catch {
      $code = if (Test-AccessDenied $_.Exception) { 'ACCESS_DENIED' } else { 'OP_FAILED' }
      [void]$results.Add([pscustomobject]@{ pid = $target.pid; ok = $false; code = $code; message = $_.Exception.Message })
    }
  }
  if ($validated.Count -eq 0) {
    $r = [pscustomobject]@{ ok = $false; code = 'STALE_PROCESS'; message = '目标进程已不存在或已变化，请刷新后重试'; results = @($results) }
  } else {
    $failed = @($results | Where-Object { -not $_.ok })
    $r = [pscustomobject]@{
      ok = ($failed.Count -eq 0)
      code = if ($failed.Count -eq 0) { 'OK' } else { 'PARTIAL' }
      message = if ($failed.Count -eq 0) { '操作完成' } else { '部分进程未能处理' }
      results = @($results)
    }
  }
} catch {
  $message = $_.Exception.Message
  $code = 'OP_FAILED'
  if ($message -match '^([A-Z_]+)\|(.*)$') {
    $code = $Matches[1]
    $message = $Matches[2]
  } elseif (Test-AccessDenied $_.Exception) {
    $code = 'ACCESS_DENIED'
  }
  $r = [pscustomobject]@{ ok = $false; code = $code; message = $message; results = @() }
}
`

export async function stopProcesses(payload, { signal, elevate = false } = {}) {
  const body = STOP_BODY_TEMPLATE.replaceAll('__PAYLOAD__', payloadBase64(payload))
  const result = await runScript(body, {
    signal,
    elevate,
    timeoutMs: OPERATION_TIMEOUT_MS,
    prefix: 'stop',
  })
  if (result?.ok === true) return result
  const code = String(result?.code ?? 'OP_FAILED')
  const message = String(result?.message ?? '操作失败')
  if ((code === 'ACCESS_DENIED' || code === 'ELEVATION_REQUIRED') && !elevate) {
    throw failure('ELEVATION_REQUIRED', code === 'ELEVATION_REQUIRED' ? message : '结束该进程需要管理员权限', { results: result?.results })
  }
  throw failure(code, message, { results: result?.results })
}

// ---------------------------------------------------------------------------
// Toggle one startup entry
// ---------------------------------------------------------------------------

const STARTUP_SET_TEMPLATE = String.raw`
$ErrorActionPreference = 'Stop'
function Fail([string]$code, [string]$message) {
  throw [System.InvalidOperationException]::new($code + '|' + $message)
}
function Test-AccessDenied($exception) {
  $current = $exception
  $guard = 0
  while ($current -ne $null -and $guard -lt 6) {
    try { if ($current.HResult -eq -2147024891) { return $true } } catch { }
    if ($current -is [System.UnauthorizedAccessException]) { return $true }
    if ($current -is [System.ComponentModel.Win32Exception] -and $current.NativeErrorCode -eq 5) { return $true }
    $current = $current.InnerException
    $guard = $guard + 1
  }
  return $false
}
$payloadText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('__PAYLOAD__'))
$request = $payloadText | ConvertFrom-Json
$r = [pscustomobject]@{ ok = $false; code = 'OP_FAILED'; message = '操作失败'; enabled = $null }
try {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($identity)
  $isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  $source = [string]$request.source
  $enabled = [bool]$request.enabled
  $expect = [string]$request.expect
  $runKeyPaths = @{
    'HKCU|Run' = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
    'HKLM|Run' = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run'
    'HKLM|Run32' = 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'
  }
  $approvalKeyPaths = @{
    'HKCU|Run' = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
    'HKLM|Run' = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
    'HKLM|Run32' = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32'
  }
  function Read-Approved([string]$approvalPath, [string]$valueName) {
    if (-not (Test-Path -LiteralPath $approvalPath)) { return 'enabled' }
    try {
      $value = (Get-ItemProperty -LiteralPath $approvalPath -Name $valueName -ErrorAction Stop).$valueName
      if ($value -is [byte[]] -and $value.Length -ge 1) {
        if ($value[0] -eq 3) { return 'disabled' }
        if ($value[0] -eq 2 -or $value[0] -eq 6) { return 'enabled' }
      }
    } catch { }
    return 'enabled'
  }
  function Write-Approved([string]$approvalPath, [string]$valueName, [bool]$on) {
    if (-not (Test-Path -LiteralPath $approvalPath)) {
      New-Item -Path $approvalPath -Force | Out-Null
    }
    if ($on) {
      $bytes = [byte[]](2,0,0,0,0,0,0,0,0,0,0,0)
    } else {
      $stamp = [BitConverter]::GetBytes([long]([DateTime]::UtcNow.ToFileTimeUtc()))
      $bytes = [byte[]]@(3,0,0,0) + [byte[]]$stamp
    }
    New-ItemProperty -LiteralPath $approvalPath -Name $valueName -PropertyType Binary -Value ([byte[]]$bytes) -Force | Out-Null
  }
  if ($source -eq 'run') {
    $hive = [string]$request.hive
    $key = [string]$request.key
    $name = [string]$request.name
    if ($hive -notin @('HKCU','HKLM')) { Fail 'BAD_ARGS' '不支持的注册表范围' }
    if ($hive -eq 'HKLM' -and -not $isAdmin) { Fail 'ELEVATION_REQUIRED' '修改系统级启动项需要管理员权限' }
    if ($key -notin @('Run','Run32')) { Fail 'BAD_ARGS' '一次性启动项不支持开关' }
    if ($name -eq '' -or $name.Length -gt 300) { Fail 'BAD_ARGS' '启动项名称非法' }
    $mapKey = $hive + '|' + $key
    $runPath = $runKeyPaths[$mapKey]
    $approvalPath = $approvalKeyPaths[$mapKey]
    if (-not $runPath -or -not $approvalPath) { Fail 'BAD_ARGS' '不支持的启动项位置' }
    if (-not (Test-Path -LiteralPath $runPath)) { Fail 'STALE_ENTRY' '启动项注册表键不存在' }
    $current = $null
    try { $current = [string](Get-ItemProperty -LiteralPath $runPath -Name $name -ErrorAction Stop).$name } catch { Fail 'STALE_ENTRY' '启动项已不存在，请刷新后重试' }
    if ($expect -ne '' -and $current -ne $expect) { Fail 'STALE_ENTRY' '启动项内容已变化，请刷新后重试' }
    Write-Approved $approvalPath $name $enabled
    $state = Read-Approved $approvalPath $name
    $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = ($state -eq 'enabled'); message = if ($state -eq 'enabled') { '已启用' } else { '已禁用' } }
  } elseif ($source -eq 'folder') {
    $scope = [string]$request.scope
    $file = [string]$request.file
    if ($scope -notin @('user','machine')) { Fail 'BAD_ARGS' '不支持的启动文件夹范围' }
    if ($scope -eq 'machine' -and -not $isAdmin) { Fail 'ELEVATION_REQUIRED' '修改公共启动文件夹需要管理员权限' }
    if ($file -eq '' -or $file.Length -gt 300 -or $file -match '[\\/:]') { Fail 'BAD_ARGS' '启动文件名非法' }
    $folder = if ($scope -eq 'machine') { $env:ProgramData + '\Microsoft\Windows\Start Menu\Programs\Startup' } else { $env:APPDATA + '\Microsoft\Windows\Start Menu\Programs\Startup' }
    $filePath = Join-Path $folder $file
    if (-not (Test-Path -LiteralPath $filePath)) { Fail 'STALE_ENTRY' '启动文件夹中的文件已不存在，请刷新后重试' }
    $approvalPath = if ($scope -eq 'machine') { 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder' } else { 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder' }
    if ($expect -ne '' -and $file -match '\.lnk$') {
      try {
        $actual = [string](New-Object -ComObject WScript.Shell).CreateShortcut($filePath).TargetPath
        if ($actual -ne '' -and $actual -ne $expect) { Fail 'STALE_ENTRY' '启动项目标已变化，请刷新后重试' }
      } catch { }
    }
    Write-Approved $approvalPath $file $enabled
    $state = Read-Approved $approvalPath $file
    $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = ($state -eq 'enabled'); message = if ($state -eq 'enabled') { '已启用' } else { '已禁用' } }
  } elseif ($source -eq 'task') {
    $taskPath = [string]$request.taskPath
    $taskName = [string]$request.taskName
    if ($taskPath -notmatch '^\\' -or $taskName -eq '') { Fail 'BAD_ARGS' '计划任务参数非法' }
    if ($taskPath -match '^\\Microsoft(\\|$)') { Fail 'PROTECTED' 'Windows 自带任务不在面板修改范围内' }
    if (-not $isAdmin) { Fail 'ELEVATION_REQUIRED' '修改计划任务需要管理员权限' }
    $task = Get-ScheduledTask -TaskPath $taskPath -TaskName $taskName -ErrorAction SilentlyContinue
    if ($task -eq $null) { Fail 'STALE_ENTRY' '计划任务已不存在，请刷新后重试' }
    if ($enabled) { Enable-ScheduledTask -TaskPath $taskPath -TaskName $taskName | Out-Null }
    else { Disable-ScheduledTask -TaskPath $taskPath -TaskName $taskName | Out-Null }
    $after = Get-ScheduledTask -TaskPath $taskPath -TaskName $taskName
    $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = ([string]$after.State -ne 'Disabled'); message = if ([string]$after.State -ne 'Disabled') { '已启用' } else { '已禁用' } }
  } elseif ($source -eq 'service') {
    $serviceName = [string]$request.serviceName
    if ($serviceName -eq '' -or $serviceName -notmatch '^[A-Za-z0-9_.\-]+$') { Fail 'BAD_ARGS' '服务名非法' }
    if (-not $isAdmin) { Fail 'ELEVATION_REQUIRED' '停止或修改服务需要管理员权限' }
    $service = Get-CimInstance Win32_Service -Filter ("Name='" + $serviceName.Replace("'", "''") + "'") -ErrorAction SilentlyContinue
    if ($service -eq $null) { Fail 'STALE_ENTRY' '服务已不存在，请刷新后重试' }
    $servicePath = [string]$service.PathName
    if ($servicePath -match '^"?[A-Za-z]:\\Windows\\') { Fail 'PROTECTED' 'Windows 系统服务不在面板修改范围内' }
    if (-not $enabled -and [string]$service.StartMode -eq 'Disabled') {
      $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = $false; message = '该服务已经是禁用状态' }
    } else {
      if ($enabled) {
        Set-Service -Name $serviceName -StartupType Automatic -ErrorAction Stop
        if ([bool]$request.delayed) {
          $keyPath = 'HKLM:\SYSTEM\CurrentControlSet\Services\' + $serviceName
          New-ItemProperty -LiteralPath $keyPath -Name DelayedAutostart -PropertyType DWord -Value 1 -Force | Out-Null
        }
        $after = Get-CimInstance Win32_Service -Filter ("Name='" + $serviceName.Replace("'", "''") + "'")
        $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = ([string]$after.StartMode -ne 'Disabled'); message = '已启用' }
      } else {
        Set-Service -Name $serviceName -StartupType Disabled -ErrorAction Stop
        $stopNote = ''
        if ([bool]$request.stopRunning -and [string]$service.State -eq 'Running') {
          try {
            Stop-Service -Name $serviceName -Force -ErrorAction Stop
          } catch {
            $stopNote = '；服务未能停止：' + $_.Exception.Message
          }
        }
        $after = Get-CimInstance Win32_Service -Filter ("Name='" + $serviceName.Replace("'", "''") + "'")
        $r = [pscustomobject]@{ ok = $true; code = 'OK'; enabled = ([string]$after.StartMode -ne 'Disabled'); message = '已禁用' + $stopNote }
      }
    }
  } else {
    Fail 'BAD_ARGS' '不支持的启动项类型'
  }
} catch {
  $message = $_.Exception.Message
  $code = 'OP_FAILED'
  if ($message -match '^([A-Z_]+)\|(.*)$') {
    $code = $Matches[1]
    $message = $Matches[2]
  } elseif (Test-AccessDenied $_.Exception) {
    $code = 'ACCESS_DENIED'
  }
  $r = [pscustomobject]@{ ok = $false; code = $code; message = $message; enabled = $null }
}
`

export async function setStartupEntry(payload, { signal, elevate = false } = {}) {
  const body = STARTUP_SET_TEMPLATE.replaceAll('__PAYLOAD__', payloadBase64(payload))
  const result = await runScript(body, {
    signal,
    elevate,
    timeoutMs: OPERATION_TIMEOUT_MS,
    prefix: 'startup',
  })
  if (result?.ok === true) return result
  const code = String(result?.code ?? 'OP_FAILED')
  const message = String(result?.message ?? '操作失败')
  if ((code === 'ACCESS_DENIED' || code === 'ELEVATION_REQUIRED') && !elevate) {
    throw failure('ELEVATION_REQUIRED', message || '修改该启动项需要管理员权限', {})
  }
  throw failure(code, message)
}

// ---------------------------------------------------------------------------
// Inspect one target
// ---------------------------------------------------------------------------

const INSPECT_TEMPLATE = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$payloadText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('__PAYLOAD__'))
$request = $payloadText | ConvertFrom-Json
$r = [pscustomobject]@{ ok = $false; code = 'OP_FAILED'; message = '检查失败' }
try {
  $targetPath = [string]$request.path
  $targetPid = [int]$request.pid
  $process = $null
  if ($targetPid -gt 0) { $process = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $targetPid) }
  if ($process -ne $null -and [string]::IsNullOrWhiteSpace($targetPath)) { $targetPath = [string]$process.ExecutablePath }
  if ([string]::IsNullOrWhiteSpace($targetPath)) { throw '找不到目标路径' }
  $fileInfo = $null
  try { $fileInfo = Get-Item -LiteralPath $targetPath -ErrorAction Stop } catch { }
  $version = $null
  try { $version = [Diagnostics.FileVersionInfo]::GetVersionInfo($targetPath) } catch { }
  $signature = $null
  try { $signature = Get-AuthenticodeSignature -LiteralPath $targetPath -ErrorAction Stop } catch { }
  $services = @()
  try {
    $services = @(Get-CimInstance Win32_Service | Where-Object {
      ($targetPid -gt 0 -and [int]$_.ProcessId -eq $targetPid) -or
      (-not [string]::IsNullOrWhiteSpace($targetPath) -and $_.PathName -and $_.PathName.ToLowerInvariant().Contains($targetPath.ToLowerInvariant()))
    } | Select-Object Name, DisplayName, Description, State, StartMode, ProcessId)
  } catch { }
  $parents = New-Object System.Collections.ArrayList
  $current = $process
  $guard = 0
  while ($current -ne $null -and $guard -lt 8) {
    $parentId = [int]$current.ParentProcessId
    if ($parentId -le 0) { break }
    $parent = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $parentId)
    if ($parent -eq $null) { break }
    [void]$parents.Add([pscustomobject]@{ pid = [int]$parent.ProcessId; name = [string]$parent.Name; path = [string]$parent.ExecutablePath })
    $current = $parent
    $guard = $guard + 1
  }
  $r = [pscustomobject]@{
    ok = $true
    path = $targetPath
    name = if ($process -ne $null) { [string]$process.Name } else { [string]$fileInfo.Name }
    command_line = if ($process -ne $null) { [string]$process.CommandLine } else { '' }
    started_at = if ($process -ne $null -and $process.CreationDate -ne $null) { ([datetime]$process.CreationDate).ToString('o') } else { '' }
    company = if ($version) { [string]$version.CompanyName } else { '' }
    product = if ($version) { [string]$version.ProductName } else { '' }
    description = if ($version) { [string]$version.FileDescription } else { '' }
    version = if ($version) { [string]$version.FileVersion } else { '' }
    size_bytes = if ($fileInfo) { [long]$fileInfo.Length } else { 0 }
    created_at = if ($fileInfo) { $fileInfo.CreationTime.ToString('o') } else { '' }
    modified_at = if ($fileInfo) { $fileInfo.LastWriteTime.ToString('o') } else { '' }
    signature_status = if ($signature) { [string]$signature.Status } else { 'Unknown' }
    signature_signer = if ($signature -and $signature.SignerCertificate) { [string]$signature.SignerCertificate.Subject } else { '' }
    services = @($services)
    parents = @($parents)
  }
} catch {
  $r = [pscustomobject]@{ ok = $false; code = 'NOT_FOUND'; message = $_.Exception.Message }
}
`

export async function inspectTarget(payload, { signal } = {}) {
  const body = INSPECT_TEMPLATE.replaceAll('__PAYLOAD__', payloadBase64(payload))
  const result = await runScript(body, { signal, timeoutMs: READ_TIMEOUT_MS, prefix: 'inspect' })
  if (result?.ok !== true) throw failure(result?.code ?? 'NOT_FOUND', result?.message ?? '检查失败')
  return result
}

// ---------------------------------------------------------------------------
// Open a Windows tool (no elevation, fire and forget)
// ---------------------------------------------------------------------------

export function openWindowsTool(tool, target) {
  if (!isWindows()) throw failure('UNSUPPORTED_PLATFORM', '该功能仅支持 Windows')
  const map = {
    taskmgr: ['taskmgr.exe', []],
    startupapps: ['explorer.exe', ['ms-settings:startupapps']],
    services: ['mmc.exe', ['services.msc']],
    reveal: ['explorer.exe', ['/select,', String(target ?? '')]],
  }
  const entry = map[tool]
  if (entry === undefined) throw failure('BAD_ARGS', '不支持的系统工具')
  const child = spawn(entry[0], entry[1], { detached: true, stdio: 'ignore', windowsHide: true })
  child.on('error', () => {})
  child.unref()
  return { ok: true }
}

/** Raw constant scripts, exposed for static tests only. */
export const SCRIPT_TEMPLATES = {
  collect: COLLECT_BODY,
  stop: STOP_BODY_TEMPLATE,
  startup: STARTUP_SET_TEMPLATE,
  inspect: INSPECT_TEMPLATE,
}
