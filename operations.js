/**
 * Host-side orchestration: one cached snapshot per moment, per-session
 * snapshot files for the panel, and the user-confirmed mutation paths. Both
 * the panel commands and the read-only agent tools go through this module so
 * they cannot drift apart.
 */
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { normalizeSnapshot } from './collector.js'
import { buildSnapshot, compactSnapshot, compactStartup, formatBytes } from './model.js'
import { describeProcess, PROTECTED_PROCESS_NAMES } from './catalog.js'
import { collectSnapshot, inspectTarget, isWindows, openWindowsTool, setStartupEntry, stopProcesses } from './native.js'

export const REPORT_DIR = 'process-reports'
const SNAPSHOT_TTL_MS = 1500

let cache = { at: 0, snapshot: null, pending: null }

function fail(code, message, extra = {}) {
  const error = new Error(message)
  error.code = code
  Object.assign(error, extra)
  return error
}

export function invalidateSnapshot() {
  cache = { at: 0, snapshot: null, pending: null }
}

export async function getSnapshot({ force = false } = {}) {
  if (!isWindows()) throw fail('UNSUPPORTED_PLATFORM', '该功能仅支持 Windows')
  if (!force && cache.snapshot !== null && Date.now() - cache.at < SNAPSHOT_TTL_MS) {
    return cache.snapshot
  }
  if (cache.pending !== null) return cache.pending
  cache.pending = (async () => {
    const raw = await collectSnapshot()
    const snapshot = buildSnapshot(normalizeSnapshot(raw))
    cache = { at: Date.now(), snapshot, pending: null }
    return snapshot
  })()
  try {
    return await cache.pending
  } catch (error) {
    cache.pending = null
    throw error
  }
}

export function snapshotRelativePath(sessionId) {
  return `${REPORT_DIR}/snapshot-${sessionId}.json`
}

async function writeSnapshotFile(cwd, sessionId, snapshot) {
  const dir = path.join(cwd, REPORT_DIR)
  await mkdir(dir, { recursive: true })
  const target = path.join(dir, `snapshot-${sessionId}.json`)
  const temp = path.join(dir, `.snapshot-${sessionId}.${randomUUID()}.tmp`)
  try {
    await writeFile(temp, JSON.stringify({ v: 1, generated_at: new Date().toISOString(), snapshot }), 'utf8')
    await rename(temp, target)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {})
    throw error
  }
  return snapshotRelativePath(sessionId)
}

/** The panel's refresh: collect, persist for the authenticated file read, ack. */
export async function createSnapshotFile(agent) {
  const cwd = agent?.session?.header?.cwd
  const sessionId = agent?.session?.header?.id
  if (typeof cwd !== 'string' || cwd === '' || typeof sessionId !== 'string' || sessionId === '') {
    throw fail('NO_WORKSPACE', '当前会话没有工作目录，无法保存进程快照')
  }
  const snapshot = await getSnapshot()
  const relative = await writeSnapshotFile(cwd, sessionId, snapshot)
  return {
    ok: true,
    path: relative,
    generated_at: snapshot.collected_at,
    summary: snapshot.summary,
    startup_summary: snapshot.startup.summary,
    warnings: snapshot.warnings,
  }
}

function normalizePath(value) {
  return String(value ?? '').replace(/\//g, '\\').toLowerCase()
}

function protectedPidsOf(snapshot) {
  const pids = new Set([0, 4])
  const byPid = new Map(snapshot.processes.map(item => [item.pid, item]))
  let current = byPid.get(process.pid)
  let guard = 0
  while (current !== undefined && guard < 16) {
    pids.add(current.pid)
    current = byPid.get(current.ppid)
    guard += 1
  }
  return [...pids]
}

function childMap(processes) {
  const map = new Map()
  for (const item of processes) {
    const list = map.get(item.ppid) ?? []
    list.push(item)
    map.set(item.ppid, list)
  }
  return map
}

function validateTarget(raw) {
  const pid = Number(raw?.pid)
  if (!Number.isInteger(pid) || pid <= 0) throw fail('BAD_ARGS', '进程 ID 非法')
  const name = String(raw?.name ?? '').trim()
  if (name === '' || name.length > 260) throw fail('BAD_ARGS', '进程名非法')
  const target = { pid, name }
  if (typeof raw?.path === 'string' && raw.path !== '') target.path = raw.path.slice(0, 1000)
  if (typeof raw?.started === 'string' && raw.started !== '') target.started = raw.started.slice(0, 64)
  return target
}

/**
 * Stop one or more processes. `mode: 'close'` asks the main window to close;
 * `mode: 'kill'` force-terminates the target app and its descendants.
 */
export async function stopTargets(payload, { signal, elevate = false } = {}) {
  const mode = String(payload?.mode ?? '')
  if (mode !== 'close' && mode !== 'kill') throw fail('BAD_ARGS', '不支持的操作方式')
  const rawTargets = Array.isArray(payload?.targets) ? payload.targets : []
  if (rawTargets.length === 0 || rawTargets.length > 60) throw fail('BAD_ARGS', '目标进程数量不合法')
  if (mode === 'kill' && String(payload?.confirm ?? '') !== '结束') {
    throw fail('CONFIRM_REQUIRED', '强制结束需要确认串「结束」')
  }
  const targets = rawTargets.map(validateTarget)
  const snapshot = await getSnapshot()
  const byPid = new Map(snapshot.processes.map(item => [item.pid, item]))
  for (const target of targets) {
    const live = byPid.get(target.pid)
    if (live === undefined) continue
    if (live.risk === 'critical' || live.risk === 'protected') {
      throw fail('PROTECTED', `${live.name} 是关键进程，面板不会结束它`)
    }
  }

  let finalTargets = targets.map(target => ({ ...target }))
  if (mode === 'kill') {
    const children = childMap(snapshot.processes)
    const seen = new Set(finalTargets.map(target => target.pid))
    const queue = [...finalTargets.map(target => target.pid)]
    while (queue.length > 0) {
      const current = queue.shift()
      for (const child of children.get(current) ?? []) {
        if (seen.has(child.pid)) continue
        seen.add(child.pid)
        queue.push(child.pid)
        finalTargets.push({
          pid: child.pid,
          name: child.name,
          ...(child.path === '' ? {} : { path: child.path }),
          ...(child.started_at === '' ? {} : { started: child.started_at }),
        })
      }
    }
  }

  const protectedPids = new Set(protectedPidsOf(snapshot))
  const protectedNames = new Set([...PROTECTED_PROCESS_NAMES])
  for (const target of finalTargets) {
    if (protectedPids.has(target.pid)) {
      throw fail('PROTECTED', '包含受保护的进程（Windows 关键进程或 DeepSeek Harness 本身），操作已取消')
    }
    if (protectedNames.has(target.name.toLowerCase())) {
      throw fail('PROTECTED', `${target.name} 是 Windows 关键进程，面板不会结束它`)
    }
  }

  const result = await stopProcesses({
    targets: finalTargets,
    mode,
    protect: { names: [...protectedNames], pids: [...protectedPids] },
  }, { signal, elevate }).catch((error) => {
    const results = Array.isArray(error?.results) ? error.results : []
    if (results.length > 0 && results.every(item => item.code === 'NO_WINDOW')) {
      throw fail('NO_WINDOW', '该应用没有可关闭的主窗口，请改用强制结束')
    }
    if (!elevate && results.some(item => item.code === 'ACCESS_DENIED')) {
      throw fail('ELEVATION_REQUIRED', '结束部分进程需要管理员权限', { results })
    }
    throw error
  })
  invalidateSnapshot()
  return {
    ok: true,
    mode,
    elevated: elevate,
    stopped: (result.results ?? []).filter(item => item.ok).map(item => item.pid),
    results: result.results ?? [],
    message: mode === 'close' ? '已请求正常关闭' : '已结束所选进程',
  }
}

function findStartupEntry(snapshot, payload) {
  const source = String(payload?.source ?? '')
  const detail = payload?.detail ?? {}
  const entries = snapshot.startup.entries
  if (source === 'run') {
    return entries.find(entry => entry.source === 'run'
      && entry.detail.hive === detail.hive
      && entry.detail.key === detail.key
      && entry.detail.name === detail.name)
  }
  if (source === 'folder') {
    return entries.find(entry => entry.source === 'folder'
      && entry.detail.scope === detail.scope
      && entry.detail.file === detail.file)
  }
  if (source === 'task') {
    return entries.find(entry => entry.source === 'task'
      && entry.detail.path === detail.path
      && entry.detail.name === detail.name)
  }
  if (source === 'service') {
    return entries.find(entry => entry.source === 'service' && entry.detail.name === detail.name)
  }
  return undefined
}

/** Enable or disable one discovered startup entry, re-validated against a fresh snapshot. */
export async function toggleStartup(payload, { signal, elevate = false } = {}) {
  const source = String(payload?.source ?? '')
  if (!['run', 'folder', 'task', 'service'].includes(source)) throw fail('BAD_ARGS', '不支持的启动项类型')
  const enabled = payload?.enabled === true
  if (!enabled && String(payload?.confirm ?? '') !== '禁用') {
    throw fail('CONFIRM_REQUIRED', '禁用启动项需要确认串「禁用」')
  }
  const snapshot = await getSnapshot()
  const entry = findStartupEntry(snapshot, payload)
  if (entry === undefined) throw fail('STALE_ENTRY', '启动项已不存在或已被修改，请刷新后重试')
  if (entry.system === true || entry.protected_reason !== null || entry.risk === 'protected') {
    throw fail('PROTECTED', entry.protected_reason || 'Windows 系统项不在面板修改范围内')
  }

  let nativePayload
  if (source === 'run') {
    const { hive, key, name } = entry.detail
    if (key === 'RunOnce' || key === 'RunOnce32') throw fail('UNSUPPORTED', '一次性启动项不支持开关')
    nativePayload = { source, hive, key, name, enabled, expect: entry.command }
  } else if (source === 'folder') {
    const { scope, file } = entry.detail
    nativePayload = { source, scope, file, enabled, expect: entry.exe_path || '' }
  } else if (source === 'task') {
    const { path: taskPath, name: taskName } = entry.detail
    nativePayload = { source, taskPath, taskName, enabled }
  } else {
    const { name: serviceName, delayed } = entry.detail
    nativePayload = {
      source,
      serviceName,
      enabled,
      delayed: delayed === true,
      stopRunning: payload?.stopRunning === true,
    }
  }
  const result = await setStartupEntry(nativePayload, { signal, elevate })
  invalidateSnapshot()
  return {
    ok: true,
    source,
    enabled: result.enabled === true,
    elevated: elevate,
    message: result.message ?? (result.enabled ? '已启用' : '已禁用'),
  }
}

function samePath(a, b) {
  return normalizePath(a) !== '' && normalizePath(a) === normalizePath(b)
}

/** Detail for one process or executable, shared by the command and the tool. */
export async function inspectProcess(payload, { signal } = {}) {
  const snapshot = await getSnapshot()
  let pid = Number(payload?.pid ?? 0)
  let targetPath = typeof payload?.path === 'string' ? payload.path.trim() : ''
  const name = typeof payload?.name === 'string' ? payload.name.trim().toLowerCase() : ''
  if (pid > 0) {
    const known = snapshot.processes.find(item => item.pid === pid)
    if (known !== undefined && targetPath === '') targetPath = known.path
  } else if (targetPath === '' && name !== '') {
    const matches = snapshot.processes.filter(item => item.name.toLowerCase() === name)
    if (matches.length === 0) throw fail('ITEM_NOT_FOUND', '找不到该进程')
    const first = matches[0]
    pid = first.pid
    targetPath = first.path
  } else if (targetPath === '') {
    throw fail('BAD_ARGS', '需要 pid、name 或 path')
  }

  const raw = await inspectTarget({ pid: pid > 0 ? pid : 0, path: targetPath }, { signal })
  const services = (raw.services ?? []).map(item => ({
    name: String(item.Name ?? ''),
    display: String(item.DisplayName ?? ''),
    description: String(item.Description ?? ''),
    state: String(item.State ?? ''),
    start: String(item.StartMode ?? ''),
    pid: Number(item.ProcessId ?? 0),
  }))
  const info = describeProcess({
    name: raw.name,
    company: raw.company,
    product: raw.product,
    description: raw.description,
    path: raw.path,
    services,
  }, 'zh')
  const relatedStartup = snapshot.startup.entries
    .filter(entry => samePath(entry.exe_path, raw.path))
    .map(entry => ({
      source: entry.source,
      label: entry.label,
      enabled: entry.enabled,
      detail: entry.detail,
      id: entry.id,
    }))
  const runningPids = snapshot.processes
    .filter(item => samePath(item.path, raw.path))
    .map(item => item.pid)
  return {
    ok: true,
    pid: pid > 0 ? pid : null,
    path: raw.path,
    name: raw.name,
    command_line: raw.command_line,
    started_at: raw.started_at,
    company: raw.company,
    product: raw.product,
    description: raw.description,
    version: raw.version,
    size_bytes: raw.size_bytes,
    created_at: raw.created_at,
    modified_at: raw.modified_at,
    signature_status: raw.signature_status,
    signature_signer: raw.signature_signer,
    services,
    parents: raw.parents ?? [],
    related_startup: relatedStartup,
    running_pids: runningPids,
    label: info.label,
    label_en: info.labelEn,
    purpose: info.purpose,
    purpose_en: info.purposeEn,
    risk: info.risk,
    protected_reason: info.protectedReason,
    vendor: info.vendor,
    hash_like: info.hashLike,
  }
}

const zhSystem = '你是只读的 Windows 进程分析助手。请根据给定的真实采集事实，用简体中文解释这个进程或启动项是什么、属于哪个应用、为什么在运行、结束它或禁用自启会产生什么影响。要具体、简洁，对不确定的地方说明依据。绝不声称已经执行过任何操作，也不要建议用户关闭 Windows 关键进程。'

const enSystem = 'You are a read-only Windows process analyst. Explain, from the supplied facts, what the process or startup entry is, which application it belongs to, why it runs, and what stopping it or disabling autostart would affect. Be concrete and concise and honest about uncertainty. Never claim to have performed an action and never suggest stopping core Windows processes.'

function explainFacts(detail, lang) {
  const lines = []
  const en = lang === 'en'
  const push = (label, value) => {
    if (value !== undefined && value !== null && String(value) !== '') lines.push(`${label}${en ? ': ' : '：'}${value}`)
  }
  push(en ? 'Name' : '名称', detail.name)
  push(en ? 'Path' : '路径', detail.path)
  push(en ? 'Publisher' : '发布者', detail.company)
  push(en ? 'Product' : '产品', detail.product)
  push(en ? 'Description' : '文件描述', detail.description)
  push(en ? 'Version' : '版本', detail.version)
  push(en ? 'Command line' : '命令行', detail.command_line)
  push(en ? 'Signature' : '签名', detail.signature_status === 'Valid' ? (en ? `Valid (${detail.signature_signer})` : `有效（${detail.signature_signer}）`) : detail.signature_status)
  push(en ? 'Running PIDs' : '运行中的 PID', detail.running_pids?.join(', '))
  push(en ? 'Hosted services' : '托管服务', (detail.services ?? []).map(item => `${item.display || item.name}${item.description ? `（${item.description.slice(0, 120)}）` : ''}`).join('; '))
  push(en ? 'Startup entries' : '关联启动项', (detail.related_startup ?? []).map(item => `${item.label}${item.enabled ? (en ? ' [enabled]' : '［已启用］') : (en ? ' [disabled]' : '［已禁用］')}`).join('; '))
  push(en ? 'Panel verdict' : '面板判断', en ? `${detail.label_en} · ${detail.purpose_en ?? ''}` : `${detail.label} · ${detail.purpose ?? ''}`)
  return lines.join('\n')
}

export async function explainProcess(ctx, payload, { signal, sessionId } = {}) {
  const lang = payload?.lang === 'en' ? 'en' : 'zh'
  const detail = await inspectProcess(payload ?? {}, { signal })
  const selection = ctx.agentDefaultModel.currentSelection()
  const prompt = [
    lang === 'en'
      ? 'Facts collected read-only from Windows. Explain in at most 250 words, with three numbered points: 1) what application or component this is; 2) what it is doing and whether it is needed; 3) what happens if it is stopped or its autostart is disabled, and what you recommend.'
      : '以下是从本机只读采集到的事实。请控制在 250 字左右，分 3 点回答：1）这最可能是什么应用/系统组件；2）它现在在做什么、是否必要；3）关掉它或取消开机自启会有什么影响、建议怎么处理。',
    lang === 'en'
      ? 'Do not call tools. Do not claim any action was taken.'
      : '不要调用工具，不要声称已经执行过任何操作。',
    '',
    explainFacts(detail, lang),
  ].join('\n')

  const options = {
    provider: selection.provider,
    model: selection.model,
    ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
    system: lang === 'en' ? enSystem : zhSystem,
    messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
    maxTokens: 800,
    signal,
    ...(typeof sessionId === 'string' && sessionId !== '' ? { sessionId } : {}),
  }
  let text = ''
  for await (const chunk of ctx.llm.stream(options)) {
    if (chunk.type === 'text-delta') text += chunk.text
    else if (chunk.type === 'block-end' && chunk.block?.type === 'text' && text === '') text = chunk.block.text
    else if (chunk.type === 'finish') {
      if (chunk.reason.kind === 'error' || chunk.reason.kind === 'aborted') {
        const failure = chunk.reason.failure
        throw fail(failure?.code ?? 'AI_FAILED', failure?.message ?? 'AI 解读失败')
      }
    }
  }
  text = text.trim()
  if (text === '') throw fail('AI_EMPTY', 'AI 没有返回内容，请稍后重试')
  return { ok: true, text, label: detail.label, label_en: detail.label_en }
}

export function openTool(payload) {
  const tool = String(payload?.tool ?? '')
  const result = openWindowsTool(tool, typeof payload?.path === 'string' ? payload.path : undefined)
  return { ok: true, tool, ...result }
}

export function describeSnapshotForTool(snapshot, { query = '', sort = 'memory', limit = 40, lang = 'zh' } = {}) {
  const compact = compactSnapshot(snapshot, { limit: 80 })
  const needle = String(query ?? '').trim().toLowerCase()
  let groups = compact.groups
  if (needle !== '') {
    groups = snapshot.groups.filter(group => {
      if (String(group.pids).includes(needle)) return true
      const haystack = [group.label, group.label_en, group.publisher, group.purpose, group.purpose_en, group.key].join(' ').toLowerCase()
      return haystack.includes(needle)
    }).slice(0, 80).map(group => ({
      label: group.label,
      label_en: group.label_en,
      publisher: group.publisher,
      kind: group.kind,
      risk: group.risk,
      process_count: group.process_count,
      mem_bytes: group.mem_bytes,
      cpu_percent: group.cpu_percent,
      autostart: group.autostart,
      purpose: group.purpose,
      pids: group.pids.slice(0, 20),
    }))
  }
  const sorted = [...groups].sort((a, b) => {
    if (sort === 'cpu') return b.cpu_percent - a.cpu_percent
    if (sort === 'name') return String(a.label_en ?? a.label).localeCompare(String(b.label_en ?? b.label))
    return b.mem_bytes - a.mem_bytes
  }).slice(0, Math.max(1, Math.min(120, Number(limit) || 40)))
  return {
    collected_at: snapshot.collected_at,
    summary: snapshot.summary,
    startup_summary: snapshot.startup.summary,
    groups: sorted,
    lang,
  }
}

export function renderSnapshotText(value, lang = 'zh') {
  const en = lang === 'en'
  const lines = []
  lines.push(en ? 'Windows processes (read-only snapshot)' : 'Windows 进程（只读快照）')
  lines.push(en
    ? `${value.summary.process_count} processes in ${value.summary.group_count} apps/groups; memory ${formatBytes(value.summary.mem_bytes)}; CPU ${value.summary.cpu_percent.toFixed(1)}%; ${value.summary.autostart_running} running from an autostart entry`
    : `共 ${value.summary.process_count} 个进程，分 ${value.summary.group_count} 组；内存 ${formatBytes(value.summary.mem_bytes)}；CPU ${value.summary.cpu_percent.toFixed(1)}%；其中 ${value.summary.autostart_running} 个由开机自启拉起`)
  for (const group of value.groups) {
    lines.push(`- ${en ? group.label_en : group.label}${group.publisher ? ` · ${group.publisher}` : ''} · ${group.process_count} 个进程 · ${formatBytes(group.mem_bytes)} · CPU ${group.cpu_percent.toFixed(1)}%${group.autostart ? (en ? ' · autostart' : ' · 开机自启') : ''}`)
    lines.push(`  ${en ? group.purpose_en || group.purpose : group.purpose}`)
    lines.push(`  PID: ${group.pids.join(', ')}`)
  }
  lines.push(en
    ? 'This tool is read-only. Ending processes and toggling startup entries happen only in the “Processes and startup” right-sidebar panel, confirmed by the user.'
    : '本工具只读；结束进程与启停开机自启只在右侧栏「进程与启动项」面板里由用户确认执行。')
  return lines.join('\n')
}

export function renderStartupText(value, lang = 'zh') {
  const en = lang === 'en'
  const lines = []
  lines.push(en ? 'Startup entries (read-only snapshot)' : '开机启动项（只读快照）')
  lines.push(en
    ? `${value.summary.total} entries: ${value.summary.enabled} enabled, ${value.summary.disabled} disabled`
    : `共 ${value.summary.total} 项：已启用 ${value.summary.enabled}，已禁用 ${value.summary.disabled}`)
  const labels = { run: en ? 'Registry Run' : '注册表 Run', folder: en ? 'Startup folder' : '启动文件夹', task: en ? 'Scheduled task' : '计划任务', service: en ? 'Auto service' : '自动服务' }
  let current = ''
  for (const entry of value.entries) {
    if (entry.source !== current) {
      current = entry.source
      lines.push(`\n[${labels[current] ?? current}]`)
    }
    const state = entry.enabled ? (en ? 'enabled' : '已启用') : (en ? 'disabled' : '已禁用')
    lines.push(`- ${entry.label} · ${state}${entry.running_pids?.length ? (en ? ` · running (PID ${entry.running_pids.join(', ')})` : ` · 运行中（PID ${entry.running_pids.join(', ')}）`) : ''}`)
    lines.push(`  ${entry.name}${entry.exe_path ? ` → ${entry.exe_path}` : ''}`)
    lines.push(`  ${en ? entry.purpose_en || entry.purpose : entry.purpose}`)
  }
  lines.push(en
    ? 'Read-only: disabling or enabling an entry is a user action in the panel.'
    : '只读：启用/禁用请在右侧栏「进程与启动项」面板里由用户确认。')
  return lines.join('\n')
}

export function renderInspectText(value, lang = 'zh') {
  const en = lang === 'en'
  const lines = []
  lines.push(`${en ? value.label_en : value.label}${value.risk === 'protected' ? (en ? ' · protected' : ' · 受保护') : ''}`)
  lines.push(`${en ? 'Path' : '路径'}：${value.path}`)
  if (value.company) lines.push(`${en ? 'Publisher' : '发布者'}：${value.company}`)
  if (value.product) lines.push(`${en ? 'Product' : '产品'}：${value.product}`)
  if (value.version) lines.push(`${en ? 'Version' : '版本'}：${value.version}`)
  if (value.command_line) lines.push(`${en ? 'Command line' : '命令行'}：${value.command_line}`)
  if (value.signature_status) lines.push(`${en ? 'Signature' : '签名'}：${value.signature_status}${value.signature_signer ? ` · ${value.signature_signer}` : ''}`)
  if (value.started_at) lines.push(`${en ? 'Started' : '启动时间'}：${value.started_at}`)
  if (value.running_pids?.length) lines.push(`${en ? 'Running PIDs' : '运行中 PID'}：${value.running_pids.join(', ')}`)
  lines.push(`${en ? 'What it is for' : '用途'}：${en ? value.purpose_en || value.purpose : value.purpose}`)
  if (value.services?.length) {
    lines.push(en ? 'Hosted services:' : '托管服务：')
    for (const service of value.services) lines.push(`- ${service.display || service.name}（${service.state || ''}）${service.description ? ` · ${service.description.slice(0, 160)}` : ''}`)
  }
  if (value.parents?.length) {
    lines.push(`${en ? 'Parent chain' : '父进程链'}：${value.parents.map(item => `${item.name}(${item.pid})`).join(' → ')}`)
  }
  if (value.related_startup?.length) {
    lines.push(en ? 'Startup entries:' : '关联启动项：')
    for (const entry of value.related_startup) lines.push(`- ${entry.label} · ${entry.enabled ? (en ? 'enabled' : '已启用') : (en ? 'disabled' : '已禁用')}`)
  }
  return lines.join('\n')
}
