/**
 * Process and startup panel for DeepSeek Harness.
 *
 * Commands (panel): snapshot file, inspect, stop (user-confirmed), toggle one
 * startup entry (user-confirmed), AI explanation, open a Windows tool.
 * Tools (agent): read-only list, autostart summary, and one-target inspection.
 * Mutations never run from a tool; the panel always asks the user first.
 */
import {
  createSnapshotFile, describeSnapshotForTool, explainProcess, getSnapshot, inspectProcess,
  invalidateSnapshot, openTool, renderInspectText, renderSnapshotText, renderStartupText,
  stopTargets, toggleStartup,
} from './operations.js'
import { compactStartup } from './model.js'
import { isWindows } from './native.js'

export const inject = ['commands', 'tools', 'llm', 'agentDefaultModel']

const busy = new Set()

function errorResult(code, message, extra = {}) {
  return { ok: false, code, message, ...extra }
}

function parsePayload(rawInput) {
  const text = String(rawInput ?? '').trim()
  if (text === '') return {}
  let value
  try {
    value = JSON.parse(text)
  } catch {
    const error = new Error('操作参数不是合法 JSON')
    error.code = 'BAD_ARGS'
    throw error
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    const error = new Error('操作参数必须是对象')
    error.code = 'BAD_ARGS'
    throw error
  }
  return value
}

function isAbort(error, signal) {
  return (signal && signal.aborted) || (error && (error.name === 'AbortError' || error.code === 'ABORTED'))
}

function sessionIdOf(agent) {
  return agent?.session?.header?.id
}

async function withSessionLock(sessionId, operation) {
  if (typeof sessionId !== 'string' || sessionId === '') return operation()
  if (busy.has(sessionId)) {
    const error = new Error('该会话已有进程操作正在进行，请稍后再试')
    error.code = 'BUSY'
    throw error
  }
  busy.add(sessionId)
  try {
    return await operation()
  } finally {
    busy.delete(sessionId)
  }
}

function commandFailure(error, signal) {
  if (isAbort(error, signal)) return errorResult('ABORTED', '操作已取消')
  const extra = {}
  if (Array.isArray(error?.results)) extra.results = error.results
  return errorResult(error?.code ?? 'OP_FAILED', error instanceof Error ? error.message : String(error), extra)
}

function registerPanelCommand(ctx, definition) {
  ctx.commands.register({
    name: definition.name,
    description: definition.description,
    recordInput: false,
    async handler({ agent, rawInput, signal }) {
      try {
        const result = await definition.run({ agent, payload: parsePayload(rawInput), signal })
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: JSON.stringify(commandFailure(error, signal)) }
      }
    },
  })
}

function unsupportedToolResult(lang) {
  return {
    supported: false,
    platform: process.platform,
    message: lang === 'en'
      ? 'This tool supports Windows only; the current host is not Windows.'
      : '该工具仅支持 Windows，当前宿主不是 Windows。',
  }
}

export function apply(ctx) {
  registerPanelCommand(ctx, {
    name: 'process-snapshot',
    description: '采集当前 Windows 进程与开机启动项快照，写入工作区供「进程与启动项」面板读取',
    async run({ agent }) {
      return createSnapshotFile(agent)
    },
  })

  registerPanelCommand(ctx, {
    name: 'process-inspect',
    description: '只读检查一个进程/可执行文件：版本、发布者、签名、服务、父进程与关联启动项',
    async run({ payload, signal }) {
      return inspectProcess(payload, { signal })
    },
  })

  registerPanelCommand(ctx, {
    name: 'process-stop',
    description: '结束面板中用户确认过的进程（正常关闭或强制结束整组）',
    async run({ agent, payload, signal }) {
      const sessionId = sessionIdOf(agent)
      return withSessionLock(sessionId, () => stopTargets(payload, {
        signal,
        elevate: payload?.elevate === true,
      }))
    },
  })

  registerPanelCommand(ctx, {
    name: 'process-startup-set',
    description: '启用或禁用面板中用户确认过的一个开机启动项（Run/启动文件夹/计划任务/服务）',
    async run({ agent, payload, signal }) {
      const sessionId = sessionIdOf(agent)
      return withSessionLock(sessionId, () => toggleStartup(payload, {
        signal,
        elevate: payload?.elevate === true,
      }))
    },
  })

  registerPanelCommand(ctx, {
    name: 'process-explain',
    description: '让 AI 只读解释一个进程或启动项是什么、干什么用、关掉有什么影响',
    async run({ agent, payload, signal }) {
      const sessionId = sessionIdOf(agent)
      return explainProcess(ctx, payload, { signal, sessionId })
    },
  })

  registerPanelCommand(ctx, {
    name: 'process-tool',
    description: '打开 Windows 任务管理器 / 启动应用设置 / 服务管理器，或定位文件',
    async run({ payload }) {
      return openTool(payload)
    },
  })

  ctx.tools.register({
    name: 'process_list',
    description: 'Read-only Windows process snapshot grouped by application: label, publisher, purpose, memory, CPU, PIDs and whether the app is started by an autostart entry. Use it to answer which processes are running and what they are. It never stops a process; stopping and autostart changes are user-only actions in the Processes and startup panel.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Optional case-insensitive filter over app name, publisher, purpose or PID.' },
        sort: { type: 'string', enum: ['memory', 'cpu', 'name'], description: 'Sort order. Defaults to memory.' },
        limit: { type: 'number', description: 'Maximum groups to return (1-120). Defaults to 40.' },
        lang: { type: 'string', enum: ['zh', 'en'], description: 'Language for the rendered text. Defaults to zh.' },
      },
    },
    output: {
      schema: { type: 'object', properties: {}, additionalProperties: true },
      render(args, value) {
        if (value?.supported === false) return [{ type: 'text', text: value.message }]
        return [{ type: 'text', text: renderSnapshotText(value, args?.lang) }]
      },
    },
    timeoutMs: 90000,
    async execute(args, exec) {
      if (!isWindows()) return unsupportedToolResult(args?.lang)
      const snapshot = await getSnapshot()
      return describeSnapshotForTool(snapshot, {
        query: typeof args?.query === 'string' ? args.query : '',
        sort: args?.sort === 'cpu' || args?.sort === 'name' ? args.sort : 'memory',
        limit: Number(args?.limit ?? 40),
        lang: args?.lang,
      })
    },
  })

  ctx.tools.register({
    name: 'process_autostart',
    description: 'Read-only Windows startup inventory: registry Run entries, Startup-folder shortcuts, logon/boot scheduled tasks and automatic services, each with enabled state, publisher, purpose and whether it is running now. It never enables or disables anything; that is a user-only action in the Processes and startup panel.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        source: { type: 'string', enum: ['all', 'run', 'folder', 'task', 'service'], description: 'Restrict to one kind of startup entry. Defaults to all.' },
        includeSystem: { type: 'boolean', description: 'Include Windows-owned tasks and services. Defaults to false.' },
        lang: { type: 'string', enum: ['zh', 'en'], description: 'Language for the rendered text. Defaults to zh.' },
      },
    },
    output: {
      schema: { type: 'object', properties: {}, additionalProperties: true },
      render(args, value) {
        if (value?.supported === false) return [{ type: 'text', text: value.message }]
        return [{ type: 'text', text: renderStartupText(value, args?.lang) }]
      },
    },
    timeoutMs: 90000,
    async execute(args, exec) {
      if (!isWindows()) return unsupportedToolResult(args?.lang)
      const snapshot = await getSnapshot()
      const source = ['run', 'folder', 'task', 'service'].includes(args?.source) ? args.source : 'all'
      const compact = compactStartup(snapshot, { includeSystem: args?.includeSystem === true })
      if (source !== 'all') compact.entries = compact.entries.filter(entry => entry.source === source)
      return compact
    },
  })

  ctx.tools.register({
    name: 'process_inspect',
    description: 'Read-only inspection of one Windows process or executable: path, publisher, product, version, Authenticode signature, command line, parent chain, hosted services and matching startup entries, plus a curated purpose and risk. It never stops anything.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        pid: { type: 'number', description: 'Process ID to inspect.' },
        name: { type: 'string', description: 'Executable name such as chrome.exe; the first running match is used.' },
        path: { type: 'string', description: 'Absolute executable path to inspect instead of a process.' },
        lang: { type: 'string', enum: ['zh', 'en'], description: 'Language for the rendered text. Defaults to zh.' },
      },
    },
    output: {
      schema: { type: 'object', properties: {}, additionalProperties: true },
      render(args, value) {
        if (value?.supported === false) return [{ type: 'text', text: value.message }]
        return [{ type: 'text', text: renderInspectText(value, args?.lang) }]
      },
    },
    timeoutMs: 90000,
    async execute(args, exec) {
      if (!isWindows()) return unsupportedToolResult(args?.lang)
      return inspectProcess({
        pid: Number(args?.pid ?? 0),
        name: args?.name,
        path: args?.path,
      }, { signal: exec.signal })
    },
  })

  // The snapshot cache is a derived cache; clearing it on unload keeps the
  // module re-load path from serving a snapshot taken by a previous generation.
  ctx.effect(() => () => invalidateSnapshot(), 'process-manager: snapshot cache')
}
