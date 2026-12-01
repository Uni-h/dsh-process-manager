import test from 'node:test'
import assert from 'node:assert/strict'
import { SCRIPT_TEMPLATES } from '../native.js'

const bodies = Object.entries(SCRIPT_TEMPLATES)

test('PowerShell templates never carry JavaScript interpolation leftovers', () => {
  for (const [name, body] of bodies) {
    assert.equal(typeof body, 'string', `${name} template missing`)
    assert.ok(body.length > 200, `${name} template too small`)
    assert.ok(!body.includes('${'), `${name} contains a ${'${'} sequence`)
    assert.ok(!body.includes('\uFFFD'), `${name} contains a replacement character`)
  }
})

test('collect script covers processes, startup keys, folders, tasks and services', () => {
  const body = SCRIPT_TEMPLATES.collect
  for (const marker of [
    'Win32_Process', 'Get-Process', 'FileVersionInfo', 'Win32_Service',
    'StartupApproved', 'WOW6432Node', 'RunOnce', 'StartupFolder',
    'Get-ScheduledTask', 'LogonTrigger', 'BootTrigger',
    'DelayedAutostart', 'ServiceType', 'MainWindowHandle',
  ]) {
    assert.ok(body.includes(marker), `collect script missing ${marker}`)
  }
  assert.ok(!body.includes('__PAYLOAD__'), 'collect script takes no request payload')
})

test('stop script validates before acting and supports close and kill', () => {
  const body = SCRIPT_TEMPLATES.stop
  for (const marker of [
    '__PAYLOAD__', 'CloseMainWindow', 'Stop-Process', 'PROTECTED',
    'STALE_PROCESS', 'CreationDate', 'CloseMainWindow', 'protectPids', 'protectNames',
  ]) {
    assert.ok(body.includes(marker), `stop script missing ${marker}`)
  }
  assert.match(body, /mode -notin @\('close', 'kill'\)/)
})

test('startup script only accepts whitelisted locations and preserves delayed autostart', () => {
  const body = SCRIPT_TEMPLATES.startup
  for (const marker of [
    '__PAYLOAD__', 'StartupApproved', 'Run32', 'StartupFolder',
    'Disable-ScheduledTask', 'Enable-ScheduledTask', 'Set-Service',
    'DelayedAutostart', 'STALE_ENTRY', 'PROTECTED', 'ToFileTimeUtc',
  ]) {
    assert.ok(body.includes(marker), `startup script missing ${marker}`)
  }
  assert.ok(body.includes("'HKCU|Run'"), 'HKCU Run must be whitelisted')
  assert.ok(body.includes("'HKLM|Run32'"), 'HKLM Run32 must be whitelisted')
  assert.ok(body.includes('Windows 自带任务不在面板修改范围内'), 'Microsoft tasks must be refused')
  assert.ok(body.includes('Windows 系统服务不在面板修改范围内'), 'Windows services must be refused')
  assert.match(body, /new-itemproperty|new-item/i)
})

test('inspect script reads signature, services and parent chain', () => {
  const body = SCRIPT_TEMPLATES.inspect
  for (const marker of [
    '__PAYLOAD__', 'Get-AuthenticodeSignature', 'FileVersionInfo',
    'Win32_Service', 'ParentProcessId', 'signature_status', 'command_line',
  ]) {
    assert.ok(body.includes(marker), `inspect script missing ${marker}`)
  }
})

test('all scripts write their JSON result with UTF-8 without BOM', () => {
  // The writer is appended by native.js; the constant scripts only contain bodies.
  for (const [name, body] of bodies) {
    assert.ok(!body.includes('[IO.File]::WriteAllText'), `${name} should not own the result writer`)
  }
})
