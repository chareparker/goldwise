/**
 * 备份/恢复防护测试（v2.1）
 *
 * 背景：恢复数据后页面会重载并停在设置页，而此时若还没人调用过 init()，
 * localDatabaseService.data 还是空壳，直接在设置页点「备份数据」会导出
 * 0 分类 / 0 账户 / 0 流水的空备份，并把「最近备份」指针指过去、轮换掉
 * 真正有用的旧备份；若之后再拿这份空备份去恢复，会把现有数据清空。
 *
 * 覆盖：
 * 1. 内存库为空时 exportDatabase 拒绝导出（不写文件、不轮换）
 * 2. 内存库正常时 exportDatabase 照常走原生导出
 * 3. 全空的备份文件被 restoreDatabase 拒绝，且不改动现有数据
 * 4. 正常备份文件仍可恢复
 *
 * 运行：node tests/backup-guard.test.js
 */
import './env.js'
import assert from 'node:assert'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { backupService } from '../src/utils/backup.js'

const results = { passed: 0, failed: 0 }
async function check(name, fn) {
  try {
    await fn()
    results.passed++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    results.failed++
    console.error(`  ✗ ${name}: ${e.message}`)
  }
}

await localDatabaseService.init()
const originalData = localDatabaseService.exportData()
const countRecords = (d) => (d.categories || []).length + (d.accounts || []).length + (d.transactions || []).length
const originalCount = countRecords(originalData)
const originalNative = backupService._exportNative
const originalWeb = backupService._exportWeb

await check('内存库为空时 exportDatabase 拒绝导出（不写文件、不轮换）', async () => {
  assert.ok(originalCount > 0, '初始数据应非空')
  let nativeCalled = false
  let webCalled = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [], _schemaVersion: 4 }
  backupService._exportNative = async () => { nativeCalled = true; return { success: true } }
  backupService._exportWeb = async () => { webCalled = true; return { success: true } }
  try {
    const r = await backupService.exportDatabase()
    assert.strictEqual(r.success, false)
    assert.ok(/取消备份/.test(r.message || ''), '应说明已取消备份: ' + r.message)
    assert.strictEqual(nativeCalled, false, '不应写备份文件')
    assert.strictEqual(webCalled, false, '不应走浏览器下载')
  } finally {
    localDatabaseService.data = originalData
    backupService._exportNative = originalNative
    backupService._exportWeb = originalWeb
  }
})

await check('内存库正常时 exportDatabase 照常走原生导出', async () => {
  let nativeCalled = false
  backupService._exportNative = async () => { nativeCalled = true; return { success: true, message: 'native-ok' } }
  backupService._exportWeb = async () => ({ success: true, message: 'web' })
  try {
    const r = await backupService.exportDatabase()
    assert.strictEqual(r.success, true)
    assert.strictEqual(r.message, 'native-ok')
    assert.strictEqual(nativeCalled, true)
  } finally {
    backupService._exportNative = originalNative
    backupService._exportWeb = originalWeb
  }
})

await check('全空的备份文件被 restoreDatabase 拒绝，现有数据不变', async () => {
  const empty = JSON.stringify({
    version: '2.1',
    timestamp: new Date().toISOString(),
    tables: { categories: [], accounts: [], transactions: [], _schemaVersion: 4 },
    localStorage: []
  })
  const r = await backupService.restoreDatabase(empty)
  assert.strictEqual(r.success, false)
  assert.ok(/已拒绝导入/.test(r.message || ''), '应提示已拒绝导入: ' + r.message)
  const after = localDatabaseService.exportData()
  assert.strictEqual(countRecords(after), originalCount, '现有数据不应被清空')
  assert.ok(after.categories.length > 0, '现有分类不应被清空')
})

await check('正常备份文件仍可恢复', async () => {
  const good = JSON.stringify({
    version: '2.1',
    timestamp: new Date().toISOString(),
    tables: originalData,
    localStorage: []
  })
  const r = await backupService.restoreDatabase(good)
  assert.strictEqual(r.success, true, r.message)
  const after = localDatabaseService.exportData()
  assert.strictEqual(countRecords(after), originalCount)
})

await check('备份快照里的「最近备份」指针与清单按传入值重写，其余 localStorage 保留', async () => {
  const saved = {}
  for (const k of ['goldwise_latest_backup', 'goldwise_backup_files', 'theme']) saved[k] = localStorage.getItem(k)
  localStorage.setItem('goldwise_latest_backup', 'old.json')
  localStorage.setItem('goldwise_backup_files', '["a.json","old.json"]')
  localStorage.setItem('theme', 'dark')
  try {
    const sample = { categories: [{ id: 1 }], accounts: [], transactions: [], _schemaVersion: 4 }
    const decode = (b64) => JSON.parse(Buffer.from(b64, 'base64').toString('utf8'))

    const ok = decode(backupService._encodeBackupPayload(sample, 'new.json', ['a.json', 'new.json']))
    assert.strictEqual(ok.version, '2.1')
    assert.strictEqual(ok.tables.categories.length, 1)
    const ls = Object.fromEntries(ok.localStorage.map((x) => [x.key, x.value]))
    assert.strictEqual(ls.goldwise_latest_backup, 'new.json')
    assert.deepStrictEqual(JSON.parse(ls.goldwise_backup_files), ['a.json', 'new.json'])
    assert.strictEqual(ls.theme, 'dark')
    assert.strictEqual(ok.localStorage.filter((x) => x.key === 'goldwise_latest_backup').length, 1)
    assert.strictEqual(ok.localStorage.filter((x) => x.key === 'goldwise_backup_files').length, 1)
    assert.ok(!ok.localStorage.some((x) => x.key === 'goldwise_data'), '不应把整库塞进 localStorage 快照')

    // 主目录写失败降级写私有目录时：应沿用写之前旧的指针/清单，不能指向没写成功的新文件
    const fb = decode(backupService._encodeBackupPayload(sample, 'old.json', ['a.json', 'old.json']))
    const fbLs = Object.fromEntries(fb.localStorage.map((x) => [x.key, x.value]))
    assert.strictEqual(fbLs.goldwise_latest_backup, 'old.json')
    assert.deepStrictEqual(JSON.parse(fbLs.goldwise_backup_files), ['a.json', 'old.json'])
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === null) localStorage.removeItem(k)
      else localStorage.setItem(k, v)
    }
  }
})

console.log(`\n结果: ${results.passed} 通过, ${results.failed} 失败\n`)
process.exit(results.failed > 0 ? 1 : 0)
