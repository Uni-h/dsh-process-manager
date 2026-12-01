import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSnapshot } from '../collector.js'

const raw = {
  collected_at: '2026-11-26T10:00:00.1234567+08:00',
  cores: 16,
  processes: [
    { pid: 100, ppid: 1, name: 'explorer.exe', path: 'C:\\Windows\\explorer.exe', cmdline: '', company: 'Microsoft Corporation', product: 'Microsoft Windows', desc: '', version: '', started: '2026-11-26T09:00:00', session: 1, window: 1, title: '桌面', mem: 123.5, cpu: 1.2, svc: [] },
    { pid: 'bad', name: 'broken.exe' },
    { pid: 200, ppid: 100, name: 'app.exe', path: 'D:\\Apps\\app.exe', cmdline: 'app.exe --flag', company: null, product: null, desc: null, version: null, started: null, session: 2, window: 0, title: null, mem: -5, cpu: 120, svc: [{ n: 'svc1', d: 'Svc 1', ds: 'desc' }, { n: '' }] },
  ],
  startup: {
    run: [
      { hive: 'HKCU', key: 'Run', name: 'OneDrive', cmd: '"C:\\OneDrive.exe" /background', exe: 'C:\\OneDrive.exe', pub: 'Microsoft Corporation', approved: 'disabled', raw: '0300' },
      { hive: 'HKLM', key: 'Run32', name: 'nrc', cmd: 'D:\\Game\\launcher.exe', exe: 'D:\\Game\\launcher.exe', pub: '', approved: '' },
      { name: '' },
    ],
    folder: [
      { scope: 'user', file: 'Snipaste.lnk', path: 'C:\\Startup\\Snipaste.lnk', target: 'D:\\Snipaste\\Snipaste.exe', exe: 'D:\\Snipaste\\Snipaste.exe', pub: 'Le Liu', approved: 'enabled' },
      { scope: 'user', file: 'desktop.ini' },
    ],
    tasks: [
      { path: '\\', name: 'OneDrive Startup', state: 'Ready', triggers: ['logon'], exec: 'C:\\OneDriveLauncher.exe', args: '/start', author: 'Microsoft Corporation', desc: '', hidden: false },
      { path: '\\Microsoft\\Windows\\Foo', name: 'Foo', state: 'Disabled', triggers: ['boot', 'logon'], exec: 'C:\\Windows\\System32\\foo.exe', args: '', author: 'Microsoft Corporation', desc: '', hidden: true },
    ],
    services: [
      { name: 'wuauserv', display: 'Windows Update', state: 'Running', start: 'Auto', pid: 300, path: 'C:\\Windows\\system32\\svchost.exe -k netsvcs', desc: 'Updates', delayed: true, type: 'Share Process', exe: 'C:\\Windows\\system32\\svchost.exe', pub: 'Microsoft Corporation' },
      { name: 'ThirdParty', display: 'Third Party', state: 'Stopped', start: 'Disabled', pid: 0, path: '"C:\\Program Files\\Vendor\\svc.exe"', desc: '', delayed: false, type: 'Own Process', exe: 'C:\\Program Files\\Vendor\\svc.exe', pub: 'Vendor' },
    ],
  },
}

test('normalizeSnapshot keeps stable types and drops broken entries', () => {
  const snapshot = normalizeSnapshot(raw)
  assert.equal(snapshot.processes.length, 2)
  const explorer = snapshot.processes[0]
  assert.equal(explorer.pid, 100)
  assert.equal(explorer.has_window, true)
  assert.equal(explorer.mem_bytes, 123.5)
  const app = snapshot.processes[1]
  assert.equal(app.company, '')
  assert.equal(app.mem_bytes, 0)
  assert.equal(app.cpu_percent, 100)
  assert.equal(app.services.length, 1)
  assert.equal(app.services[0].name, 'svc1')
  assert.equal(app.started_at, '')
})

test('normalizeSnapshot normalises startup entries and keeps the resolved exe', () => {
  const snapshot = normalizeSnapshot(raw)
  assert.equal(snapshot.startup.run.length, 2)
  assert.equal(snapshot.startup.run[0].approved, 'disabled')
  assert.equal(snapshot.startup.run[1].approved, 'enabled')
  assert.equal(snapshot.startup.folder.length, 2)
  assert.equal(snapshot.startup.tasks.length, 2)
  assert.equal(snapshot.startup.services.length, 2)
  assert.equal(snapshot.startup.services[1].exe, 'C:\\Program Files\\Vendor\\svc.exe')
  assert.equal(snapshot.startup.services[0].delayed, true)
})

test('normalizeSnapshot tolerates an empty or malformed snapshot', () => {
  const empty = normalizeSnapshot({})
  assert.deepEqual(empty.processes, [])
  assert.deepEqual(empty.startup.run, [])
  assert.ok(empty.collected_at.length > 0)
  const weird = normalizeSnapshot({ processes: 'nope', startup: null })
  assert.deepEqual(weird.processes, [])
  assert.deepEqual(weird.startup.tasks, [])
})
