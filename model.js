/**
 * Turn normalised processes and startup entries into the model the panel and
 * the agent tools share: app grouping, identity text, risk, and the
 * process <-> startup cross links. Pure functions.
 */
import { describeProcess, describeService, lookupVendor, normalizeName } from './catalog.js'
import { exeNameOf } from './collector.js'

const BOUNDARY = new Set([
  'explorer.exe', 'services.exe', 'wininit.exe', 'svchost.exe',
  'winlogon.exe', 'smss.exe', 'csrss.exe', 'system', 'registry',
  'secure system', 'system idle process',
])

function normalizePath(value) {
  return String(value ?? '').replace(/\//g, '\\').toLowerCase()
}

function riskRank(risk) {
  return risk === 'protected' ? 4 : risk === 'critical' ? 3 : risk === 'caution' ? 2 : 1
}

function worstRisk(list) {
  let result = 'normal'
  for (const risk of list) {
    if (riskRank(risk) > riskRank(result)) result = risk
  }
  return result
}

export function formatBytes(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let index = 0
  let size = value
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index += 1
  }
  const digits = index === 0 ? 0 : size >= 100 ? 0 : 1
  return `${size.toFixed(digits)} ${units[index]}`
}

export function formatPercent(value) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return '0%'
  return `${number >= 10 ? number.toFixed(0) : number.toFixed(1)}%`
}

/** Resolve the executable a startup command refers to when WMI gave none. */
function exeFromCommand(command) {
  const text = String(command ?? '').trim()
  if (text === '') return ''
  if (text.startsWith('"')) {
    const end = text.indexOf('"', 1)
    if (end > 1) return text.slice(1, end)
  }
  if (text.toLowerCase().startsWith('explorer.exe ')) return text
  return text.split(/\s+/)[0] ?? ''
}

function describeExe(exePath, publisher, command) {
  let resolved = String(exePath ?? '').trim().replace(/^"+|"+$/g, '')
  if (resolved === '' || /\s/.test(resolved) && !/^[a-z]:[\\/]/i.test(resolved)) {
    const fromCommand = exeFromCommand(command)
    if (fromCommand !== '') resolved = fromCommand
  }
  const name = exeNameOf(resolved)
  const info = describeProcess({ name, company: publisher, path: resolved }, 'zh')
  return {
    exe_path: resolved,
    exe_name: name,
    label: name ? info.label : (String(command ?? '').split(/\s+/)[0] || '未知启动项'),
    label_en: name ? info.labelEn : (String(command ?? '').split(/\s+/)[0] || 'Unknown'),
    purpose: info.purpose,
    purpose_en: info.purposeEn,
    risk: info.risk,
    vendor: info.vendor,
    vendor_en: info.vendorEn,
    protected_reason: info.protectedReason,
    category: info.category,
  }
}

function buildRunEntry(run) {
  const info = describeExe(run.exe_path, run.publisher, run.command)
  return {
    id: `run:${run.hive}:${run.key}:${run.name}`,
    source: 'run',
    scope: run.hive === 'HKCU' ? 'user' : 'machine',
    name: run.name,
    label: info.label,
    label_en: info.label_en,
    command: run.command,
    exe_path: info.exe_path,
    exe_name: info.exe_name,
    publisher: run.publisher || info.vendor,
    purpose: info.purpose,
    purpose_en: info.purpose_en,
    enabled: run.approved !== 'disabled',
    state_source: 'startup-approved',
    admin_required: run.hive !== 'HKCU',
    risk: info.risk,
    protected_reason: info.protected_reason,
    triggers: run.key.toLowerCase().includes('runonce') ? ['once'] : ['logon'],
    description: `${run.hive}\\…\\${run.key}`,
    detail: { hive: run.hive, key: run.key, name: run.name },
    running_pids: [],
  }
}

function buildFolderEntry(folder) {
  const info = describeExe(folder.exe_path, folder.publisher, folder.target)
  const base = folder.file.replace(/\.[^.]+$/, '')
  return {
    id: `folder:${folder.scope}:${folder.file}`,
    source: 'folder',
    scope: folder.scope,
    name: folder.file,
    label: info.label || base,
    label_en: info.label_en || base,
    command: folder.target || folder.path,
    exe_path: info.exe_path,
    exe_name: info.exe_name,
    publisher: folder.publisher || info.vendor,
    purpose: info.purpose,
    purpose_en: info.purpose_en,
    enabled: folder.approved !== 'disabled',
    state_source: 'startup-approved',
    admin_required: folder.scope === 'machine',
    risk: info.risk,
    protected_reason: info.protected_reason,
    triggers: ['logon'],
    description: folder.scope === 'machine' ? '公共启动文件夹' : '当前用户启动文件夹',
    detail: { scope: folder.scope, file: folder.file },
    running_pids: [],
  }
}

function buildTaskEntry(task) {
  const info = describeExe(task.exec, task.author, task.args)
  const isMicrosoft = /^\\microsoft(\\|$)/i.test(task.path)
  return {
    id: `task:${task.path}${task.name}`,
    source: 'task',
    scope: 'machine',
    name: task.name,
    label: task.name,
    label_en: task.name,
    app_label: info.label,
    app_label_en: info.label_en,
    command: [task.exec, task.args].filter(Boolean).join(' '),
    exe_path: info.exe_path,
    exe_name: info.exe_name,
    publisher: task.author || info.vendor,
    purpose: info.purpose || task.description,
    purpose_en: info.purpose_en,
    enabled: task.state !== 'Disabled',
    state_source: 'scheduled-task',
    admin_required: true,
    risk: isMicrosoft ? 'protected' : info.risk,
    protected_reason: isMicrosoft ? 'Windows 自带任务，面板不修改' : info.protected_reason,
    triggers: task.triggers,
    description: `${task.path} · ${task.triggers.map(item => (item.toLowerCase().includes('boot') ? '开机时' : '登录时')).join('/') || '登录时'}运行`,
    detail: { path: task.path, name: task.name },
    hidden: task.hidden,
    running_pids: [],
  }
}

function buildServiceEntry(service) {
  const described = describeService(service, 'zh')
  const pathInfo = describeExe(service.exe || service.path, service.publisher, service.path)
  const info = {
    ...pathInfo,
    label: described.label || pathInfo.label,
    label_en: described.labelEn || pathInfo.label_en,
    purpose: described.purpose || pathInfo.purpose,
    risk: described.risk,
  }
  return {
    id: `service:${service.name}`,
    source: 'service',
    scope: 'machine',
    name: service.name,
    label: info.label,
    label_en: info.label_en,
    app_label: pathInfo.label,
    app_label_en: pathInfo.label_en,
    command: service.path,
    exe_path: pathInfo.exe_path,
    exe_name: pathInfo.exe_name,
    publisher: service.publisher || pathInfo.vendor,
    purpose: info.purpose,
    purpose_en: info.purpose_en,
    enabled: service.start !== 'Disabled',
    state_source: 'service',
    admin_required: true,
    risk: info.risk,
    protected_reason: described.system ? 'Windows 系统服务，面板不修改' : null,
    system: described.system,
    triggers: service.start === 'Disabled' ? [] : ['logon'],
    description: `服务 · 启动类型 ${service.start}${service.delayed ? '（延迟）' : ''}${service.state ? ` · ${service.state}` : ''}`,
    detail: { name: service.name, delayed: service.delayed },
    start_mode: service.start,
    state: service.state,
    service_pid: service.pid,
    delayed: service.delayed,
    running_pids: [],
  }
}

export function buildStartupEntries(startup, { lang = 'zh' } = {}) {
  const entries = [
    ...(startup?.run ?? []).map(buildRunEntry),
    ...(startup?.folder ?? []).map(buildFolderEntry),
    ...(startup?.tasks ?? []).map(buildTaskEntry),
    ...(startup?.services ?? []).map(buildServiceEntry),
  ]
  const sourceOrder = { run: 0, folder: 1, task: 2, service: 3 }
  entries.sort((a, b) => {
    // Enabled entries first, disabled ones after; the panel and the tools both
    // read this order, so the rule lives here rather than in one consumer.
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
    const bySource = (sourceOrder[a.source] ?? 9) - (sourceOrder[b.source] ?? 9)
    if (bySource !== 0) return bySource
    return String(a.labelEn ?? a.label).localeCompare(String(b.labelEn ?? b.label), lang === 'en' ? 'en' : 'zh-Hans')
  })
  return entries
}

function computeRoots(processes) {
  const byPid = new Map()
  for (const process of processes) byPid.set(process.pid, process)
  const roots = new Map()
  for (const process of processes) {
    if (process.has_window) {
      roots.set(process.pid, process.pid)
      continue
    }
    let chosen = process
    let current = process
    const seen = new Set([process.pid])
    for (let depth = 0; depth < 16; depth += 1) {
      const parent = byPid.get(current.ppid)
      if (parent === undefined || seen.has(parent.pid)) break
      seen.add(parent.pid)
      if (BOUNDARY.has(normalizeName(parent.name))) break
      chosen = parent
      current = parent
    }
    roots.set(process.pid, chosen.pid)
  }
  return roots
}

function matchStartup(processes, entries) {
  const byExe = new Map()
  for (const entry of entries) {
    if (entry.source === 'service') continue
    const key = normalizePath(entry.exe_path)
    if (key === '') continue
    const list = byExe.get(key) ?? []
    list.push(entry)
    byExe.set(key, list)
  }
  for (const process of processes) {
    const key = normalizePath(process.path)
    const matches = key === '' ? [] : (byExe.get(key) ?? [])
    process.autostart = matches.filter(entry => entry.enabled).map(entry => entry.id)
    process.autostart_any = matches.map(entry => entry.id)
    for (const entry of matches) {
      if (!entry.running_pids.includes(process.pid)) entry.running_pids.push(process.pid)
    }
  }
  for (const entry of entries) {
    if (entry.source !== 'service') continue
    entry.running_pids = entry.enabled && entry.state === 'Running' && entry.service_pid > 0 ? [entry.service_pid] : []
  }
}

function decorateProcess(process) {
  const info = describeProcess(process, 'zh')
  return {
    pid: process.pid,
    ppid: process.ppid,
    name: process.name,
    path: process.path,
    cmdline: process.cmdline,
    company: process.company,
    product: process.product,
    description: process.description,
    version: process.version,
    started_at: process.started_at,
    session_id: process.session_id,
    has_window: process.has_window,
    window_title: process.window_title,
    mem_bytes: process.mem_bytes,
    cpu_percent: process.cpu_percent,
    services: process.services,
    label: info.label,
    label_en: info.labelEn,
    purpose: info.purpose,
    purpose_en: info.purposeEn,
    category: info.category,
    vendor: info.vendor,
    risk: info.risk,
    protected_reason: info.protectedReason,
    hash_like: info.hashLike,
    kind: process.has_window ? 'app' : (process.path && /^[a-z]:\\windows\\/i.test(process.path.replace(/\//g, '\\')) ? 'system' : (info.risk === 'protected' || info.category === 'system' ? 'system' : 'background')),
    autostart: process.autostart ?? [],
    autostart_any: process.autostart_any ?? [],
  }
}

export function buildSnapshot(normalized, { lang = 'zh' } = {}) {
  const processes = Array.isArray(normalized?.processes) ? normalized.processes : []
  const entries = buildStartupEntries(normalized?.startup, { lang })
  matchStartup(processes, entries)
  const decorated = processes.map(item => {
    const result = decorateProcess(item)
    return result
  })
  const roots = computeRoots(processes)
  const byPid = new Map(decorated.map(item => [item.pid, item]))

  const groups = new Map()
  for (const process of decorated) {
    const rootPid = roots.get(process.pid) ?? process.pid
    const root = byPid.get(rootPid) ?? process
    const key = normalizePath(root.path) || `name:${normalizeName(root.name)}`
    let group = groups.get(key)
    if (group === undefined) {
      group = {
        key,
        root_pid: root.pid,
        label: root.label,
        label_en: root.label_en,
        publisher: root.vendor || root.company || '',
        purpose: root.purpose,
        purpose_en: root.purpose_en,
        category: root.category,
        kind: root.has_window ? 'app' : (root.kind === 'system' ? 'system' : root.kind),
        risks: [],
        pids: [],
        mem_bytes: 0,
        cpu_percent: 0,
        autostart: false,
      }
      groups.set(key, group)
    }
    group.pids.push(process.pid)
    group.mem_bytes += process.mem_bytes
    group.cpu_percent += process.cpu_percent
    group.risks.push(process.risk)
    if (process.autostart.length > 0) group.autostart = true
    if (process.has_window) group.kind = 'app'
    else if (process.kind === 'system' && group.kind !== 'app') group.kind = 'system'
  }

  const groupList = [...groups.values()].map(group => ({
    key: group.key,
    root_pid: group.root_pid,
    label: group.label,
    label_en: group.label_en,
    publisher: group.publisher,
    purpose: group.purpose,
    purpose_en: group.purpose_en,
    category: group.category,
    kind: group.kind,
    risk: worstRisk(group.risks),
    pids: group.pids.sort((a, b) => a - b),
    process_count: group.pids.length,
    mem_bytes: group.mem_bytes,
    cpu_percent: Math.min(100, group.cpu_percent),
    autostart: group.autostart,
  })).sort((a, b) => b.mem_bytes - a.mem_bytes)

  const groupByKey = new Map(groupList.map(group => [group.key, group]))
  for (const process of decorated) {
    const rootPid = roots.get(process.pid) ?? process.pid
    const root = byPid.get(rootPid) ?? process
    const key = normalizePath(root.path) || `name:${normalizeName(root.name)}`
    process.app_key = key
    process.app_label = groupByKey.get(key)?.label ?? process.label
  }

  const startupSummary = {
    total: entries.length,
    enabled: entries.filter(entry => entry.enabled).length,
    disabled: entries.filter(entry => !entry.enabled).length,
    run: entries.filter(entry => entry.source === 'run').length,
    folder: entries.filter(entry => entry.source === 'folder').length,
    task: entries.filter(entry => entry.source === 'task').length,
    service: entries.filter(entry => entry.source === 'service').length,
    running: entries.filter(entry => entry.enabled && entry.running_pids.length > 0).length,
  }

  const totalMem = decorated.reduce((sum, item) => sum + item.mem_bytes, 0)
  const totalCpu = Math.min(100, decorated.reduce((sum, item) => sum + item.cpu_percent, 0))

  return {
    collected_at: normalized?.collected_at ?? new Date().toISOString(),
    cores: normalized?.cores ?? 1,
    summary: {
      process_count: decorated.length,
      group_count: groupList.length,
      mem_bytes: totalMem,
      cpu_percent: totalCpu,
      app_count: groupList.filter(group => group.kind === 'app').length,
      system_count: groupList.filter(group => group.kind === 'system').length,
      background_count: groupList.filter(group => group.kind === 'background').length,
      autostart_running: decorated.filter(item => item.autostart.length > 0).length,
    },
    groups: groupList,
    processes: decorated.sort((a, b) => a.app_label.localeCompare(b.app_label, 'zh-Hans') || b.mem_bytes - a.mem_bytes),
    startup: {
      entries,
      summary: startupSummary,
    },
    warnings: [],
  }
}

/** Compact snapshot for an agent tool result. */
export function compactSnapshot(snapshot, { limit = 40 } = {}) {
  const groups = snapshot.groups.slice(0, limit)
  return {
    collected_at: snapshot.collected_at,
    summary: snapshot.summary,
    groups: groups.map(group => ({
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
    })),
    startup_summary: snapshot.startup.summary,
  }
}

export function compactStartup(snapshot, { includeSystem = false } = {}) {
  const entries = snapshot.startup.entries
    .filter(entry => includeSystem || (entry.risk !== 'protected' && entry.system !== true))
    .slice(0, 120)
    .map(entry => ({
      source: entry.source,
      scope: entry.scope,
      label: entry.label,
      label_en: entry.label_en,
      name: entry.name,
      command: entry.command,
      exe_path: entry.exe_path,
      publisher: entry.publisher,
      purpose: entry.purpose,
      enabled: entry.enabled,
      admin_required: entry.admin_required,
      risk: entry.risk,
      running_pids: entry.running_pids,
      description: entry.description,
      detail: entry.detail,
    }))
  return {
    collected_at: snapshot.collected_at,
    summary: snapshot.startup.summary,
    entries,
  }
}

export function vendorLabel(company, lang = 'zh') {
  const vendor = lookupVendor(company)
  if (vendor === null) return ''
  return lang === 'en' ? vendor.en : vendor.zh
}
