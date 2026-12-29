/**
 * v4 迁移测试：烟酒茶并入饮料 + 手动新增分类换新图标
 *
 * 覆盖：
 * 1. v3 老库升级：烟酒茶的流水全部转到「饮料」，分类「烟酒茶」删除，流水一条不丢、字段原样
 * 2. 10 个手动新增分类图标按方案替换；沿用的 6 项与无关分类不动；自传 custom_icon 的分类跳过
 * 3. 重复 init 幂等
 * 4. 恢复旧备份走 importData 也会自动合并 + 换图标
 * 5. 缺「饮料」时不误删「烟酒茶」；缺「烟酒茶」时不误动数据
 * 6. 新图标 key 在 icons.js 与 style.css 中都有定义
 *
 * 运行：node tests/drink-merge.test.js
 */
import './env.js'
import assert from 'node:assert'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { presetIcons } from '../src/utils/icons.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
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

function makeV3Data() {
  const categories = [
    // 餐饮美食
    { id: 10, name: '餐饮美食', type: 'expense', parent_id: null, icon: 'food', custom_icon: '', color: '#ff5722', sort_order: 10 },
    { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10, icon: 'food', custom_icon: '', color: '#ff5722', sort_order: 11 },
    { id: 34, name: '饮料', type: 'expense', parent_id: 10, icon: 'coffee', custom_icon: '', color: '#ff7043', sort_order: 34, updated_at: '2026-06-15T11:03:40.970Z' },
    { id: 61, name: '烟酒茶', type: 'expense', parent_id: 10, icon: 'coffee', custom_icon: '', color: '#ff7043', sort_order: 61, created_at: '2026-09-18T06:05:19.623Z', updated_at: '2026-09-18T06:05:19.623Z' },
    // 数码电器
    { id: 26, name: '数码电器', type: 'expense', parent_id: null, icon: 'electronics', custom_icon: '', color: '#9c27b0', sort_order: 26 },
    { id: 53, name: 'token', type: 'expense', parent_id: 26, icon: 'other', custom_icon: '', color: '#9c27b0', sort_order: 27, created_at: '2026-06-03T07:22:17.565Z' },
    // 私家车
    { id: 18, name: '私家车', type: 'expense', parent_id: null, icon: 'car', custom_icon: '', color: '#1e88e5', sort_order: 18 },
    { id: 54, name: '车险', type: 'expense', parent_id: 18, icon: 'car', custom_icon: '', color: '#1e88e5', sort_order: 19, created_at: '2026-06-03T08:23:00.755Z' },
    { id: 56, name: '汽车用品', type: 'expense', parent_id: 18, icon: 'car', custom_icon: '', color: '#1e88e5', sort_order: 21, created_at: '2026-07-09T02:13:17.173Z' },
    { id: 78, name: '高速费', type: 'expense', parent_id: 18, icon: 'car', custom_icon: '', color: '#1e88e5', sort_order: 22, created_at: '2026-11-20T21:23:15.859Z' },
    // 收入
    { id: 7, name: '其他收入', type: 'income', parent_id: null, icon: 'gift', custom_icon: '', color: '#009688', sort_order: 7 },
    { id: 55, name: '其他', type: 'income', parent_id: 7, icon: 'salary', custom_icon: '', color: '#009688', sort_order: 8, created_at: '2026-06-09T08:06:07.932Z' },
    // 其他支出
    { id: 57, name: '其他支出', type: 'expense', parent_id: null, icon: 'other', custom_icon: '', color: '#607d8b', sort_order: 57, created_at: '2026-09-18T05:42:24.117Z' },
    { id: 58, name: '罚款', type: 'expense', parent_id: 57, icon: 'penalty', custom_icon: '', color: '#607d8b', sort_order: 58, created_at: '2026-09-18T05:42:24.117Z' },
    // 教育学习
    { id: 59, name: '教育学习', type: 'expense', parent_id: null, icon: 'education', custom_icon: '', color: '#3f51b5', sort_order: 59, created_at: '2026-09-18T05:42:24.117Z' },
    { id: 60, name: '培训进修', type: 'expense', parent_id: 59, icon: 'education', custom_icon: '', color: '#3f51b5', sort_order: 60, created_at: '2026-09-18T05:42:24.117Z' },
    // 医保 / 意外保险（一级分组）
    { id: 62, name: '医保', type: 'income', parent_id: null, icon: 'insurance', custom_icon: '', color: '#4caf50', sort_order: 62, created_at: '2026-09-18T06:05:19.623Z' },
    { id: 63, name: '意外保险', type: 'income', parent_id: null, icon: 'insurance', custom_icon: '', color: '#4caf50', sort_order: 63, created_at: '2026-09-18T06:05:19.623Z' },
    // 休闲娱乐
    { id: 38, name: '休闲娱乐', type: 'expense', parent_id: null, icon: 'entertainment', custom_icon: '', color: '#ff9800', sort_order: 38 },
    { id: 77, name: '酒店', type: 'expense', parent_id: 38, icon: 'furniture', custom_icon: '', color: '#ff9800', sort_order: 77, created_at: '2026-11-12T18:20:56.740Z' },
    { id: 80, name: '游戏', type: 'expense', parent_id: 38, icon: 'game', custom_icon: '', color: '#ff9800', sort_order: 80, created_at: '2026-12-19T03:12:05.147Z' },
    // 自传图标的同名分类：应跳过
    { id: 90, name: '高速费', type: 'expense', parent_id: 38, icon: 'furniture', custom_icon: 'data:image/png;base64,AAAA', color: '#ff9800', sort_order: 90 }
  ]
  const transactions = [
    { id: 6758, type: 'expense', amount: '138.00', category_id: 61, account_id: 1, note: '梅子酒', datetime: '2017-07-27 12:00:00', created_at: '2026-06-02T03:53:36.636Z', updated_at: '2026-09-18T06:05:19.623Z' },
    { id: 4034, type: 'expense', amount: '16.80', category_id: 61, account_id: 1, note: null, datetime: '2021-11-11 12:00:00', created_at: '2026-06-02T03:53:33.371Z', updated_at: '2026-09-18T06:05:19.623Z' },
    { id: 1459, type: 'expense', amount: '1190.00', category_id: 61, account_id: 2, note: null, datetime: '2024-10-02 12:00:00', created_at: '2026-06-02T03:53:30.488Z', updated_at: '2026-09-18T06:05:19.623Z' },
    { id: 1426, type: 'expense', amount: '86.48', category_id: 61, account_id: 2, note: null, datetime: '2024-10-15 12:00:00', created_at: '2026-06-02T03:53:30.435Z', updated_at: '2026-09-18T06:05:19.623Z' },
    { id: 1349, type: 'expense', amount: '1676.00', category_id: 61, account_id: 2, note: '五粮液', datetime: '2024-11-11 12:00:00', created_at: '2026-06-02T03:53:30.321Z', updated_at: '2026-09-18T06:05:19.623Z' },
    { id: 7948, type: 'expense', amount: 26.3, category_id: 61, account_id: 2, note: '普洱茶', datetime: '2026-09-23 10:40:38', created_at: '2026-09-23T02:40:53.649Z', updated_at: '2026-09-23T02:40:53.649Z' },
    { id: 27, type: 'expense', amount: '43.41', category_id: 34, account_id: 1, note: '饮料', datetime: '2026-09-26 00:33:58', created_at: '2026-09-26T00:33:58.000Z' },
    { id: 281, type: 'expense', amount: 30, category_id: 11, account_id: 1, note: '午饭', datetime: '2026-12-19 12:00:00' }
  ]
  return {
    categories,
    accounts: [{ id: 1, name: '现金' }, { id: 2, name: '银行卡' }],
    transactions,
    _schemaVersion: 3
  }
}

const sumAmount = (txs) => Math.round(txs.reduce((s, t) => s + Number(t.amount), 0) * 100) / 100

console.log('\nv4 迁移测试：烟酒茶 → 饮料 + 分类图标')

// 1. v3 老库升级
{
  resetService()
  const input = makeV3Data()
  storage.setItem(STORAGE_KEY, JSON.stringify(input))
  await localDatabaseService.init()

  const data = localDatabaseService.data
  const cats = data.categories
  const txs = data.transactions
  const byId = (id) => cats.find(c => Number(c.id) === Number(id))

  check('流水总数不变（8 条）、总金额不变', () => {
    assert.strictEqual(txs.length, 8)
    assert.strictEqual(sumAmount(txs), sumAmount(input.transactions))
    assert.strictEqual(sumAmount(txs), 3206.99)
  })
  check('「烟酒茶」(id 61) 已删除，「饮料」(id 34) 保留且仍挂在餐饮美食下', () => {
    assert.ok(!cats.some(c => c.name === '烟酒茶'))
    assert.ok(!byId(61))
    assert.strictEqual(byId(34).name, '饮料')
    assert.strictEqual(Number(byId(34).parent_id), 10)
    assert.strictEqual(byId(34).icon, 'coffee')
    assert.strictEqual(byId(34).created_at, undefined, '内置饮料不应被伪造 created_at')
  })
  check('原烟酒茶的 6 条流水全部转到饮料，没有流水指向已删分类', () => {
    const underDrink = txs.filter(t => Number(t.category_id) === 34)
    assert.strictEqual(underDrink.length, 7)
    assert.ok(txs.every(t => Number(t.category_id) !== 61))
  })
  check('转入的 6 条流水金额/日期/备注/账户/创建时间原样保留', () => {
    const moved = txs.filter(t => [6758, 4034, 1459, 1426, 1349, 7948].includes(t.id))
    assert.strictEqual(moved.length, 6)
    assert.deepStrictEqual(moved.map(t => [t.id, t.amount, t.datetime, t.note, t.account_id, t.created_at]), [
      [6758, '138.00', '2017-07-27 12:00:00', '梅子酒', 1, '2026-06-02T03:53:36.636Z'],
      [4034, '16.80', '2021-11-11 12:00:00', null, 1, '2026-06-02T03:53:33.371Z'],
      [1459, '1190.00', '2024-10-02 12:00:00', null, 2, '2026-06-02T03:53:30.488Z'],
      [1426, '86.48', '2024-10-15 12:00:00', null, 2, '2026-06-02T03:53:30.435Z'],
      [1349, '1676.00', '2024-11-11 12:00:00', '五粮液', 2, '2026-06-02T03:53:30.321Z'],
      [7948, 26.3, '2026-09-23 10:40:38', '普洱茶', 2, '2026-09-23T02:40:53.649Z']
    ])
  })
  check('其他分类的流水未被改动', () => {
    assert.strictEqual(Number(txs.find(t => t.id === 27).category_id), 34)
    assert.strictEqual(Number(txs.find(t => t.id === 281).category_id), 11)
  })
  check('10 个手动新增分类的图标按方案替换', () => {
    assert.strictEqual(byId(53).icon, 'token')
    assert.strictEqual(byId(54).icon, 'car_insurance')
    assert.strictEqual(byId(55).icon, 'other_income')
    assert.strictEqual(byId(56).icon, 'car_accessories')
    assert.strictEqual(byId(57).icon, 'other_expense')
    assert.strictEqual(byId(60).icon, 'training')
    assert.strictEqual(byId(62).icon, 'medical_insurance')
    assert.strictEqual(byId(63).icon, 'accident_insurance')
    assert.strictEqual(byId(77).icon, 'hotel')
    assert.strictEqual(byId(78).icon, 'highway_toll')
  })
  check('沿用的 6 项与无关分类图标不变', () => {
    assert.strictEqual(byId(58).icon, 'penalty')
    assert.strictEqual(byId(59).icon, 'education')
    assert.strictEqual(byId(80).icon, 'game')
    assert.strictEqual(byId(11).icon, 'food')
    assert.strictEqual(byId(10).icon, 'food')
    assert.strictEqual(byId(26).icon, 'electronics')
    assert.strictEqual(byId(18).icon, 'car')
    assert.strictEqual(byId(38).icon, 'entertainment')
  })
  check('带自传 custom_icon 的同名分类被跳过', () => {
    assert.strictEqual(byId(90).icon, 'furniture')
    assert.strictEqual(byId(90).custom_icon, 'data:image/png;base64,AAAA')
  })
  check('schemaVersion 升到 4', () => assert.strictEqual(data._schemaVersion, 4))

  const snapshot = JSON.stringify(localDatabaseService.exportData())
  check('合并与换图标结果已落盘', () => {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY))
    assert.strictEqual(saved._schemaVersion, 4)
    assert.strictEqual(saved.transactions.length, 8)
    assert.ok(!saved.categories.some(c => c.name === '烟酒茶'))
    assert.strictEqual(saved.transactions.filter(t => Number(t.category_id) === 34).length, 7)
    assert.strictEqual(saved.categories.find(c => Number(c.id) === 53).icon, 'token')
  })

  // 2. 再次 init 幂等
  localDatabaseService.initialized = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
  await localDatabaseService.init()
  check('再次 init 幂等：数据完全一致', () => {
    assert.strictEqual(JSON.stringify(localDatabaseService.exportData()), snapshot)
  })
}

// 3. importData 恢复旧备份
{
  resetService()
  await localDatabaseService.init()
  await localDatabaseService.importData(makeV3Data())
  const data = localDatabaseService.data
  check('importData 旧备份：烟酒茶并入饮料、图标更新、版本号对齐', () => {
    assert.strictEqual(data.transactions.length, 8)
    assert.ok(!data.categories.some(c => c.name === '烟酒茶'))
    assert.strictEqual(data.transactions.filter(t => Number(t.category_id) === 34).length, 7)
    assert.strictEqual(data.categories.find(c => Number(c.id) === 54).icon, 'car_insurance')
    assert.strictEqual(data.categories.find(c => Number(c.id) === 78).icon, 'highway_toll')
    assert.strictEqual(data._schemaVersion, 4)
  })
}

// 4. 没有「饮料」时不误删烟酒茶
{
  resetService()
  const data = makeV3Data()
  data.categories = data.categories.filter(c => c.name !== '饮料').map(c => c.id === 27 ? { ...c, category_id: 11 } : c)
  data.transactions = data.transactions.filter(t => t.id !== 27)
  storage.setItem(STORAGE_KEY, JSON.stringify(data))
  await localDatabaseService.init()
  const cats = localDatabaseService.data.categories
  const txs = localDatabaseService.data.transactions
  check('缺饮料时保留烟酒茶及其 6 条流水，图标也不动', () => {
    const smoke = cats.find(c => c.name === '烟酒茶')
    assert.ok(smoke)
    assert.strictEqual(smoke.icon, 'coffee')
    assert.strictEqual(txs.filter(t => Number(t.category_id) === Number(smoke.id)).length, 6)
    assert.strictEqual(txs.length, 7)
  })
}

// 5. 没有「烟酒茶」时不误动
{
  resetService()
  const data = makeV3Data()
  data.categories = data.categories.filter(c => c.name !== '烟酒茶')
  data.transactions = data.transactions.filter(t => Number(t.category_id) !== 61)
  storage.setItem(STORAGE_KEY, JSON.stringify(data))
  await localDatabaseService.init()
  const cats = localDatabaseService.data.categories
  const txs = localDatabaseService.data.transactions
  check('缺烟酒茶时数据不受影响', () => {
    assert.strictEqual(txs.length, 2)
    assert.strictEqual(txs.filter(t => Number(t.category_id) === 34).length, 1)
    assert.ok(cats.some(c => Number(c.id) === 34 && c.icon === 'coffee'))
  })
}

// 6. 新图标资源是否齐备
{
  const newKeys = ['token', 'car_insurance', 'other_income', 'car_accessories', 'other_expense',
    'training', 'wine_tea', 'medical_insurance', 'accident_insurance', 'hotel', 'highway_toll']
  const css = fs.readFileSync(join(__dirname, '../src/style.css'), 'utf8')
  check('11 个新图标 key 在 icons.js 中都有定义，样式里都有定位规则', () => {
    for (const key of newKeys) {
      assert.ok(presetIcons[key], `icons.js 缺少 ${key}`)
      assert.ok(presetIcons[key].svg.includes(`si-${key}`), `${key} 的 svg 类名不对`)
      assert.ok(new RegExp(`\\.si-${key} \\{ background-position:`).test(css), `style.css 缺少 .si-${key}`)
    }
  })
  check('迁移用到的 10 个图标 key 全部在 presetIcons 中（不会退回「其他」）', () => {
    const used = ['token', 'car_insurance', 'other_income', 'car_accessories', 'other_expense',
      'training', 'medical_insurance', 'accident_insurance', 'hotel', 'highway_toll']
    for (const key of used) {
      assert.ok(presetIcons[key], `icons.js 缺少 ${key}`)
    }
  })
}

console.log(`\n结果: ${results.passed} 通过, ${results.failed} 失败\n`)
process.exit(results.failed > 0 ? 1 : 0)
