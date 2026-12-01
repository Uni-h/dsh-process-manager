import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSnapshot, buildStartupEntries, compactStartup, formatBytes, formatPercent } from '../model.js'
import { normalizeSnapshot } from '../collector.js'

const raw = {
  collected_at: '2026-11-26T10:00:00.1234567+08:00',
  cores: 16,
  processes: [
    { pid: 1, ppid: 0, name: 'explorer.exe', path: 'C:\\Windows\\explorer.exe', company: 'Microsoft Corporation', started: '2026-11-26T09:00:00', session: 1, window: 1, title: '桌面', mem: 100 * 1024 * 1024, cpu: 1, svc: [] },
    { pid: 10, ppid: 1, name: 'chrome.exe', path: 'C:\\Program Files\\Chrome\\chrome.exe', company: 'Google LLC', window: 1, mem: 300 * 1024 * 1024, cpu: 2, svc: [] },
    { pid: 11, ppid: 10, name: 'chrome.exe', path: 'C:\\Program Files\\Chrome\\chrome.exe', company: 'Google LLC', window: 0, mem: 100 * 1024 * 1024, cpu: 1, svc: [] },
    { pid: 12, ppid: 11, name: 'chrome.exe', path: 'C:\\Program Files\\Chrome\\chrome.exe', company: 'Google LLC', window: 0, mem: 50 * 1024 * 1024, cpu: 0, svc: [] },
    { pid: 300, ppid: 1, name: 'svchost.exe', path: '', company: '', window: 0, mem: 60 * 1024 * 1024, cpu: 0, svc: [{ n: 'wuauserv', d: 'Windows Update', ds: 'Updates' }] },
    { pid: 301, ppid: 300, name: 'conhost.exe', path: 'C:\\Windows\\System32\\conhost.exe', window: 0, mem: 5 * 1024 * 1024, cpu: 0, svc: [] },
    { pid: 400, ppid: 1, name: 'OneDrive.exe', path: 'C:\\Users\\x\\AppData\\Local\\OneDrive\\OneDrive.exe', company: 'Microsoft Corporation', window: 0, mem: 20 * 1024 * 1024, cpu: 0, svc: [] },
    { pid: 500, ppid: 1, name: 'MyService.exe', path: 'C:\\Program Files\\Vendor\\MyService.exe', company: 'Vendor', window: 0, mem: 10 * 1024 * 1024, cpu: 0, svc: [{ n: 'ThirdPartySvc', d: 'Third Party', ds: 'A service' }] },
  ],
  startup: {
    run: [
      { hive: 'HKCU', key: 'Run', name: 'OneDrive', cmd: '"C:\\Users\\x\\AppData\\Local\\OneDrive\\OneDrive.exe" /background', exe: 'C:\\Users\\x\\AppData\\Local\\OneDrive\\OneDrive.exe', pub: 'Microsoft Corporation', approved: 'enabled' },
      { hive: 'HKLM', key: 'Run32', name: 'nrc', cmd: 'D:\\Game\\launcher.exe', exe: 'D:\\Game\\launcher.exe', pub: '', approved: 'disabled' },
    ],
    folder: [
      { scope: 'user', file: 'Snipaste.lnk', path: 'C:\\Startup\\Snipaste.lnk', target: 'D:\\Snipaste\\Snipaste.exe', exe: 'D:\\Snipaste\\Snipaste.exe', pub: 'Le Liu', approved: 'enabled' },
    ],
    tasks: [
      { path: '\\ASUS\\', name: 'LedTask', state: 'Ready', triggers: ['logon'], exec: 'C:\\Program Files (x86)\\ASUS\\led.exe', args: '-s', author: 'ASUSTeK COMPUTER INC.', desc: '', hidden: false },
      { path: '\\Microsoft\\Windows\\Foo', name: 'Foo', state: 'Disabled', triggers: ['boot'], exec: 'C:\\Windows\\System32\\foo.exe', args: '', author: 'Microsoft Corporation', desc: '', hidden: true },
    ],
    services: [
      { name: 'wuauserv', display: 'Windows Update', state: 'Running', start: 'Auto', pid: 300, path: 'C:\\Windows\\system32\\svchost.exe -k netsvcs', desc: 'Updates', delayed: true, type: 'Share Process', exe: 'C:\\Windows\\system32\\svchost.exe', pub: 'Microsoft Corporation' },
      { name: 'ThirdPartySvc', display: 'Third Party', state: 'Running', start: 'Auto', pid: 500, path: 'C:\\Program Files\\Vendor\\MyService.exe', desc: 'A third party service', delayed: false, type: 'Own Process', exe: 'C:\\Program Files\\Vendor\\MyService.exe', pub: 'Vendor' },
      { name: 'StoppedVendor', display: 'Stopped Vendor', state: 'Stopped', start: 'Disabled', pid: 0, path: 'C:\\Program Files\\Vendor\\other.exe', desc: '', delayed: false, type: 'Own Process', exe: 'C:\\Program Files\\Vendor\\other.exe', pub: 'Vendor' },
    ],
  },
}

test('buildSnapshot groups processes by application', () => {
  const snapshot = buildSnapshot(normalizeSnapshot(raw))
  const chrome = snapshot.groups.find(group => /chrome/i.test(group.label_en))
  assert.ok(chrome, 'chrome group missing')
  assert.equal(chrome.kind, 'app')
  assert.deepEqual(chrome.pids, [10, 11, 12])
  assert.equal(chrome.process_count, 3)
  assert.equal(chrome.mem_bytes, 450 * 1024 * 1024)

  const svchost = snapshot.groups.find(group => /服务宿主/.test(group.label))
  assert.ok(svchost, 'svchost group missing')
  assert.equal(svchost.kind, 'system')
  assert.equal(svchost.risk, 'caution')

  const conhost = snapshot.groups.find(group => group.pids.includes(301))
  assert.ok(conhost)
  assert.equal(conhost.process_count, 1)
  assert.match(conhost.label_en, /console/i)

  assert.ok(snapshot.summary.process_count >= 8)
  assert.ok(snapshot.summary.app_count >= 2)
})

test('autostart links only startup-app entries to processes', () => {
  const snapshot = buildSnapshot(normalizeSnapshot(raw))
  const oneDrive = snapshot.processes.find(process => /onedrive/i.test(process.name))
  assert.ok(oneDrive)
  assert.equal(oneDrive.autostart.length, 1)
  assert.match(oneDrive.autostart[0], /^run:HKCU:Run:OneDrive$/)

  const svchost = snapshot.processes.find(process => process.pid === 300)
  assert.deepEqual(svchost.autostart, [], 'services must not mark the host process as autostart')

  const service = snapshot.startup.entries.find(entry => entry.source === 'service' && entry.name === 'ThirdPartySvc')
  assert.deepEqual(service.running_pids, [500])
  const stopped = snapshot.startup.entries.find(entry => entry.name === 'StoppedVendor')
  assert.deepEqual(stopped.running_pids, [])
  assert.equal(stopped.enabled, false)
})

test('startup entries expose the fields the panel and commands need', () => {
  const snapshot = buildSnapshot(normalizeSnapshot(raw))
  const run = snapshot.startup.entries.find(entry => entry.source === 'run' && entry.name === 'OneDrive')
  assert.equal(run.enabled, true)
  assert.deepEqual(run.detail, { hive: 'HKCU', key: 'Run', name: 'OneDrive' })
  assert.equal(run.admin_required, false)
  const machineRun = snapshot.startup.entries.find(entry => entry.name === 'nrc')
  assert.equal(machineRun.admin_required, true)
  assert.equal(machineRun.enabled, false)
  assert.equal(machineRun.scope, 'machine')
  const task = snapshot.startup.entries.find(entry => entry.name === 'LedTask')
  assert.equal(task.label, 'LedTask')
  assert.match(task.app_label, /灯效|LED|华硕/i)
  const microsoft = snapshot.startup.entries.find(entry => entry.name === 'Foo')
  assert.equal(microsoft.risk, 'protected')
  assert.ok(microsoft.protected_reason)
})

test('compactStartup hides Windows-owned items unless asked', () => {
  const snapshot = buildSnapshot(normalizeSnapshot(raw))
  const defaults = compactStartup(snapshot, { includeSystem: false })
  assert.ok(defaults.entries.every(entry => entry.risk !== 'protected' && entry.system !== true))
  const all = compactStartup(snapshot, { includeSystem: true })
  assert.ok(all.entries.length > defaults.entries.length)
})

test('buildStartupEntries is stable across repeated calls', () => {
  const normalized = normalizeSnapshot(raw)
  const first = buildStartupEntries(normalized.startup)
  const second = buildStartupEntries(normalized.startup)
  assert.deepEqual(first.map(entry => entry.id).sort(), second.map(entry => entry.id).sort())
})

test('startup entries list enabled entries before disabled ones', () => {
  const normalized = normalizeSnapshot(raw)
  const entries = buildStartupEntries(normalized.startup)
  let seenDisabled = false
  for (const entry of entries) {
    if (!entry.enabled) seenDisabled = true
    else assert.equal(seenDisabled, false, `${entry.id} is enabled but came after a disabled entry`)
  }
  assert.ok(entries.some(entry => entry.enabled))
  assert.ok(entries.some(entry => !entry.enabled))
})

test('format helpers', () => {
  assert.equal(formatBytes(0), '0 B')
  assert.equal(formatBytes(1536), '1.5 KB')
  assert.equal(formatBytes(5 * 1024 * 1024 * 1024), '5.0 GB')
  assert.equal(formatPercent(0), '0%')
  assert.equal(formatPercent(1.25), '1.3%')
  assert.equal(formatPercent(12.4), '12%')
})
