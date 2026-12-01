import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PROCESSES, SERVICES, PROTECTED_PROCESS_NAMES, VENDORS,
  categoryLabel, describeProcess, describeService, isHashLikeExe, lookupProcess,
  lookupService, lookupVendor, protectedReason, systemRootPath,
} from '../catalog.js'

test('catalog has a usable amount of curated knowledge', () => {
  assert.ok(Object.keys(PROCESSES).length > 150)
  assert.ok(Object.keys(SERVICES).length > 60)
  assert.ok(VENDORS.length > 25)
})

test('every process entry is well formed', () => {
  const risks = new Set(['normal', 'caution', 'critical', 'protected'])
  for (const [name, entry] of Object.entries(PROCESSES)) {
    assert.match(name, /^[a-z0-9 ._\-]+$/i, `bad key ${name}`)
    for (const field of ['zh', 'en', 'purpose', 'purposeEn', 'category']) {
      assert.equal(typeof entry[field], 'string', `${name} missing ${field}`)
      assert.ok(entry[field].length > 0, `${name} empty ${field}`)
    }
    assert.ok(risks.has(entry.risk), `${name} bad risk ${entry.risk}`)
  }
})

test('every service entry is well formed', () => {
  for (const [name, entry] of Object.entries(SERVICES)) {
    assert.ok(entry.zh && entry.en && entry.purpose, `${name} incomplete`)
    assert.ok(['normal', 'caution', 'critical'].includes(entry.risk), `${name} bad risk`)
  }
})

test('all protected processes exist in the catalog with a non-normal risk', () => {
  for (const name of PROTECTED_PROCESS_NAMES) {
    const entry = PROCESSES[name]
    assert.ok(entry, `missing catalog entry for protected ${name}`)
    assert.ok(['critical', 'protected'].includes(entry.risk), `${name} should be critical/protected`)
    assert.ok(protectedReason(name, ''), `${name} should report a protected reason`)
  }
})

test('common machine processes are recognised', () => {
  const expectKnown = [
    'svchost.exe', 'explorer.exe', 'dwm.exe', 'chrome.exe', 'msedgewebview2.exe',
    'wps.exe', 'dingtalk.exe', 'doubao.exe', 'quarkclouddrive.exe', 'baidunetdisk.exe',
    'hipsdaemon.exe', 'mspcmanagerservice.exe', 'leigod.exe', 'apex.exe',
    'armourycrate.exe', 'nvcontainer.exe', 'nvdisplay.container.exe',
    'snipaste.exe', 'lively.exe', 'openvpnserv.exe', 'clash-verge.exe',
    'onedrive.exe', 'deepseek harness.exe', 'notepad.exe', 'taskmgr.exe',
  ]
  for (const name of expectKnown) {
    assert.ok(lookupProcess(name), `missing catalog entry for ${name}`)
  }
})

test('describeProcess explains vendor apps and falls back honestly', () => {
  const chrome = describeProcess({ name: 'chrome.exe', company: 'Google LLC' })
  assert.equal(chrome.label, 'Google Chrome')
  assert.equal(chrome.category, 'browser')
  assert.equal(chrome.risk, 'normal')

  const huorong = describeProcess({ name: 'hipstray.exe', company: '北京火绒网络科技有限公司' })
  assert.match(huorong.label, /火绒/)
  assert.equal(huorong.category, 'security')

  const unknown = describeProcess({ name: 'totally-unknown-app.exe', company: 'Some Vendor Ltd' })
  assert.ok(unknown.label.includes('totally-unknown-app.exe') || unknown.label.includes('Some Vendor'))
  assert.match(unknown.purpose, /未收录/)

  const hash = describeProcess({ name: `${'a'.repeat(48)}.exe`, path: 'C:\\Users\\x\\AppData\\Local\\Temp\\a.exe' })
  assert.equal(hash.hashLike, true)
  assert.equal(hash.risk, 'caution')

  const protectedInfo = describeProcess({ name: 'csrss.exe', path: 'C:\\Windows\\System32\\csrss.exe' })
  assert.equal(protectedInfo.risk, 'protected')
  assert.ok(protectedInfo.protectedReason)
})

test('describeProcess uses hosted services when the exe is unknown', () => {
  const known = describeProcess({
    name: 'svchost.exe',
    services: [{ name: 'wuauserv', display: 'Windows Update', description: 'Updates Windows' }],
  })
  assert.match(known.purpose, /服务|svchost/i)
  assert.equal(known.category, 'system')

  const unknown = describeProcess({
    name: 'mystery-host.exe',
    services: [{ name: 'wuauserv', display: 'Windows Update', description: 'Updates Windows' }],
  })
  assert.match(unknown.purpose, /系统服务宿主/)
})

test('describeService maps a system service and a versioned vendor service', () => {
  const windowsUpdate = describeService({ name: 'wuauserv', display: 'Windows Update', path: 'C:\\Windows\\System32\\svchost.exe' })
  assert.equal(windowsUpdate.system, true)
  assert.equal(windowsUpdate.purpose, '下载并安装 Windows 更新。')

  const google = lookupService('GoogleUpdaterInternalService138.0.7156.0')
  assert.ok(google)
  assert.match(google.zh, /Google/)

  const thirdParty = describeService({ name: 'ArmouryCrateService', display: 'Armoury Crate Service', path: 'C:\\Program Files (x86)\\ASUS\\ArmouryCrate\\ArmouryCrate.Service.exe' })
  assert.equal(thirdParty.system, false)
  assert.equal(thirdParty.risk, 'normal')
})

test('vendors, paths and hashes', () => {
  assert.equal(lookupVendor('Hangzhou DeepSeek Artificial Intelligence Co., Ltd.')?.zh, 'DeepSeek')
  assert.equal(lookupVendor('Zhuhai Kingsoft Office Software Co.,Ltd')?.zh, '金山办公')
  assert.equal(lookupVendor('NVIDIA Corporation')?.zh, '英伟达')
  assert.equal(lookupVendor('Unknown Vendor'), null)
  assert.equal(systemRootPath('C:\\Windows\\System32\\svchost.exe'), true)
  assert.equal(systemRootPath('D:\\Apps\\app.exe'), false)
  assert.equal(isHashLikeExe(`${'f'.repeat(40)}.exe`), true)
  assert.equal(isHashLikeExe('chrome.exe'), false)
  assert.equal(categoryLabel('system', 'en'), 'Windows')
})
