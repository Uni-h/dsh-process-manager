/**
 * Normalise the raw PowerShell snapshot into plain JSON with stable types.
 * Pure functions: every value is defensive because WMI happily returns null,
 * empty strings, or objects instead of primitives on some Windows builds.
 */

function text(value, max = 2000) {
  if (value === null || value === undefined) return ''
  const result = String(value).trim()
  return result.length > max ? `${result.slice(0, max - 1)}…` : result
}

function num(value, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}

function bool(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

export function exeNameOf(path) {
  const value = String(path ?? '')
  const parts = value.split(/[\\/]/)
  return parts[parts.length - 1] || ''
}

function normalizeService(raw) {
  return {
    name: text(raw?.n ?? raw?.name, 200),
    display: text(raw?.d ?? raw?.display, 300),
    description: text(raw?.ds ?? raw?.description, 400),
  }
}

export function normalizeProcesses(raw) {
  const list = Array.isArray(raw?.processes) ? raw.processes : []
  const processes = []
  for (const item of list) {
    const pid = num(item?.pid, -1)
    if (!Number.isInteger(pid) || pid < 0) continue
    processes.push({
      pid,
      ppid: num(item?.ppid, 0),
      name: text(item?.name, 260),
      path: text(item?.path, 1000),
      cmdline: text(item?.cmdline, 800),
      company: text(item?.company, 300),
      product: text(item?.product, 300),
      description: text(item?.desc, 400),
      version: text(item?.version, 80),
      started_at: text(item?.started, 64),
      session_id: num(item?.session, 0),
      has_window: bool(item?.window),
      window_title: text(item?.title, 300),
      mem_bytes: Math.max(0, num(item?.mem, 0)),
      cpu_percent: Math.max(0, Math.min(100, num(item?.cpu, 0))),
      services: Array.isArray(item?.svc) ? item.svc.map(normalizeService).filter(service => service.name) : [],
    })
  }
  return processes
}

function normalizeRun(raw) {
  const list = Array.isArray(raw?.run) ? raw.run : []
  return list.map(entry => ({
    source: 'run',
    hive: text(entry?.hive, 8),
    key: text(entry?.key, 24),
    name: text(entry?.name, 300),
    command: text(entry?.cmd, 1200),
    exe_path: text(entry?.exe, 1000),
    publisher: text(entry?.pub, 300),
    approved: text(entry?.approved, 16) || 'enabled',
    raw: text(entry?.raw, 64),
  })).filter(entry => entry.name)
}

function normalizeFolder(raw) {
  const list = Array.isArray(raw?.folder) ? raw.folder : []
  return list.map(entry => ({
    source: 'folder',
    scope: text(entry?.scope, 12) || 'user',
    file: text(entry?.file, 300),
    path: text(entry?.path, 1200),
    target: text(entry?.target, 1000),
    exe_path: text(entry?.exe, 1000),
    publisher: text(entry?.pub, 300),
    approved: text(entry?.approved, 16) || 'enabled',
    raw: text(entry?.raw, 64),
  })).filter(entry => entry.file)
}

function normalizeTask(raw) {
  const list = Array.isArray(raw?.tasks) ? raw.tasks : []
  return list.map(entry => ({
    source: 'task',
    path: text(entry?.path, 600),
    name: text(entry?.name, 300),
    state: text(entry?.state, 40),
    triggers: Array.isArray(entry?.triggers) ? entry.triggers.map(item => text(item, 40)).filter(Boolean) : [],
    exec: text(entry?.exec, 1000),
    args: text(entry?.args, 800),
    author: text(entry?.author, 300),
    description: text(entry?.desc, 600),
    hidden: bool(entry?.hidden),
  })).filter(entry => entry.name)
}

function normalizeAutoService(raw) {
  const list = Array.isArray(raw?.services) ? raw.services : []
  return list.map(entry => ({
    source: 'service',
    name: text(entry?.name, 300),
    display: text(entry?.display, 400),
    state: text(entry?.state, 40),
    start: text(entry?.start, 20),
    pid: num(entry?.pid, 0),
    path: text(entry?.path, 1200),
    exe: text(entry?.exe, 1000),
    publisher: text(entry?.pub, 300),
    description: text(entry?.desc, 800),
    delayed: bool(entry?.delayed),
    type: text(entry?.type, 60),
  })).filter(entry => entry.name)
}

export function normalizeStartup(raw) {
  return {
    run: normalizeRun(raw),
    folder: normalizeFolder(raw),
    tasks: normalizeTask(raw),
    services: normalizeAutoService(raw),
    collected_at: text(raw?.collected_at, 64),
  }
}

export function normalizeSnapshot(raw) {
  return {
    collected_at: text(raw?.collected_at, 64) || new Date().toISOString(),
    cores: Math.max(1, num(raw?.cores, 1)),
    processes: normalizeProcesses(raw),
    startup: normalizeStartup(raw?.startup),
  }
}
