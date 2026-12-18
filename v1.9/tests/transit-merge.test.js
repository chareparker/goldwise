/**
 * 历史分类合并测试：公共交通（旧）/ 公交地铁（新）
 *
 * 覆盖：
 * 1. v2 老库升级：同名二级「公共交通」的流水全部转到「公交地铁」，流水总数与内容一条不变
 * 2. 重复执行幂等：再次 init 不会继续删分类或改流水
 * 3. 恢复旧备份走 importData 时也会自动合并
 * 4. 只有其中一个分类时不误合并
 *
 * 运行：node tests/transit-merge.test.js
 */
import './env.js'
import assert from 'node:assert'
import { localDatabaseService } from '../src/utils/localDatabase.js'

const STORAGE_KEY = 'goldwise_data'
const storage = globalThis.localStorage

const results = { passed: 0, failed: 0 }
function check(name, fn) {
  try {
    fn()
    results.passed++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    results.failed++
    console.error(`  ✗ ${name}: ${e.message}`)
  }
}

function resetService() {
  storage.clear()
  localDatabaseService.initialized = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
  localDatabaseService._batchMode = false
  localDatabaseService._dirty = false
}

function makeLegacyData() {
  const categories = [
    { id: 14, name: '公共交通', type: 'expense', parent_id: null, icon: 'subway', custom_icon: '', color: '#2196f3', sort_order: 14 },
    { id: 15, name: '公交地铁', type: 'expense', parent_id: 14, icon: 'subway', custom_icon: '', color: '#2196f3', sort_order: 15 },
    { id: 66, name: '公共交通', type: 'expense', parent_id: 14, icon: 'subway', custom_icon: '', color: '#2196f3', sort_order: 15 },
    { id: 16, name: '共享单车', type: 'expense', parent_id: 14, icon: 'bike', custom_icon: '', color: '#42a5f5', sort_order: 16 },
    { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10, icon: 'food', custom_icon: '', color: '#ff5722', sort_order: 11 }
  ]
  const transactions = [
    { id: 1, type: 'expense', amount: 12, category_id: 15, account_id: 1, note: null, datetime: '2026-10-05 21:44:47', installment_id: null },
    { id: 2, type: 'expense', amount: 6, category_id: 15, account_id: 1, note: null, datetime: '2026-12-12 08:00:00', installment_id: null },
    { id: 3, type: 'expense', amount: 2, category_id: 66, account_id: 1, note: '老地铁', datetime: '2025-11-26 12:00:00', installment_id: null },
    { id: 4, type: 'expense', amount: 5, category_id: 66, account_id: 1, note: '老公交', datetime: '2015-01-22 12:00:00', installment_id: null },
    { id: 5, type: 'expense', amount: 3, category_id: 66, account_id: 2, note: null, datetime: '2024-03-01 09:30:00', installment_id: null },
    { id: 6, type: 'expense', amount: 1.5, category_id: 16, account_id: 1, note: '单车', datetime: '2025-06-06 12:00:00', installment_id: null },
    { id: 7, type: 'expense', amount: 30, category_id: 11, account_id: 1, note: '饭', datetime: '2026-12-19 12:00:00', installment_id: null }
  ]
  return {
    categories,
    accounts: [{ id: 1, name: '现金' }, { id: 2, name: '银行卡' }],
    transactions,
    _schemaVersion: 2
  }
}

console.log('\n公共交通分类合并测试')

// 1. v2 老库升级自动合并
{
  resetService()
  storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyData()))
  await localDatabaseService.init()

  const data = localDatabaseService.data
  const cats = data.categories
  const txs = data.transactions
  check('流水总数不变（7 条）', () => assert.strictEqual(txs.length, 7))
  check('重复的旧分类「公共交通」(id 66) 已被移除', () => assert.ok(!cats.some(c => Number(c.id) === 66)))
  check('「公交地铁」(id 15) 与父分类、(id 16) 仍在', () => {
    assert.ok(cats.some(c => Number(c.id) === 15 && c.name === '公交地铁' && Number(c.parent_id) === 14))
    assert.ok(cats.some(c => Number(c.id) === 14 && c.name === '公共交通' && c.parent_id === null))
    assert.ok(cats.some(c => Number(c.id) === 16 && c.name === '共享单车'))
  })
  check('原旧分类下的 3 条历史流水全部转到「公交地铁」，没有任何流水指向已删分类', () => {
    const under15 = txs.filter(t => Number(t.category_id) === 15)
    assert.strictEqual(under15.length, 5)
    assert.ok(txs.every(t => Number(t.category_id) !== 66))
  })
  check('转入的流水金额/日期/备注/账户原样保留', () => {
    const moved = txs.filter(t => [3, 4, 5].includes(t.id))
    assert.deepStrictEqual(moved.map(t => [t.id, t.amount, t.datetime, t.note, t.account_id]), [
      [3, 2, '2025-11-26 12:00:00', '老地铁', 1],
      [4, 5, '2015-01-22 12:00:00', '老公交', 1],
      [5, 3, '2024-03-01 09:30:00', null, 2]
    ])
  })
  check('其他分类的流水未被改动', () => {
    const other = txs.filter(t => t.id === 6 || t.id === 7)
    assert.deepStrictEqual(other.map(t => [t.id, t.category_id, t.amount]), [[6, 16, 1.5], [7, 11, 30]])
  })
  check('schemaVersion 升到 3', () => assert.strictEqual(data._schemaVersion, 3))

  const snapshot = JSON.stringify(localDatabaseService.exportData())
  check('合并结果已落盘', () => {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY))
    assert.strictEqual(saved.transactions.length, 7)
    assert.ok(!saved.categories.some(c => Number(c.id) === 66))
  })

  // 2. 再初始化一次，幂等
  localDatabaseService.initialized = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
  await localDatabaseService.init()
  check('再次 init 幂等：数据完全一致', () => {
    assert.strictEqual(JSON.stringify(localDatabaseService.exportData()), snapshot)
  })
}

// 3. 恢复旧备份（importData）也会自动合并
{
  resetService()
  await localDatabaseService.init() // 先建默认库
  await localDatabaseService.importData(makeLegacyData())
  const data = localDatabaseService.data
  check('importData 旧备份后合并：7 条流水都在，旧分类已删', () => {
    assert.strictEqual(data.transactions.length, 7)
    assert.strictEqual(data.transactions.filter(t => Number(t.category_id) === 15).length, 5)
    assert.ok(!data.categories.some(c => Number(c.id) === 66))
  })
}

// 4. 只有一个分类时不误合并
{
  resetService()
  const onlyNew = makeLegacyData()
  onlyNew.categories = onlyNew.categories.filter(c => c.id !== 66)
  onlyNew.transactions = onlyNew.transactions.filter(t => t.category_id !== 66)
  storage.setItem(STORAGE_KEY, JSON.stringify(onlyNew))
  await localDatabaseService.init()
  check('没有重复分类时不改动数据', () => {
    assert.strictEqual(localDatabaseService.data.transactions.length, 4)
    assert.ok(localDatabaseService.data.categories.some(c => Number(c.id) === 15))
    assert.ok(localDatabaseService.data.categories.some(c => Number(c.id) === 14))
  })
}

console.log(`\n结果: ${results.passed} 通过, ${results.failed} 失败\n`)
process.exit(results.failed > 0 ? 1 : 0)
