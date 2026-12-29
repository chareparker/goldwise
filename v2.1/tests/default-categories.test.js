/**
 * v2.1 默认分类结构调整测试（只影响全新用户，不自动改动已有用户）
 *
 * 覆盖：
 * 1. 全新安装 init() 得到的默认分类：水果/零食、家用电器、数码装备图标、通讯网络图标、
 *    治疗费、书报杂志归入教育学习、水费/电费/燃气费、休闲玩乐
 * 2. 所有默认分类的图标 key 都存在于 icons.js，且 style.css 里有对应 .si-* 规则
 * 3. 已有用户（schemaVersion=4，仍是「水果零食」旧结构）init() 不会被改写或丢记录
 * 4. 恢复旧备份 importData 同样保留用户已有的「水果零食」分类与记录
 *
 * 运行：node tests/default-categories.test.js
 */
import './env.js'
import assert from 'node:assert'
import fs from 'node:fs'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { presetIcons } from '../src/utils/icons.js'

const STORAGE_KEY = 'goldwise_data'
const storage = globalThis.localStorage
const cssText = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')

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

function resetService({ clearStorage = true } = {}) {
  if (clearStorage) storage.clear()
  localDatabaseService.initialized = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
  localDatabaseService._batchMode = false
  localDatabaseService._dirty = false
}

// ===== 1. 全新用户的默认分类 =====
resetService()
await localDatabaseService.init()
const fresh = localDatabaseService.exportData()
const cats = fresh.categories
const byName = (name, type = 'expense') => cats.find(c => c.name === name && c.type === type)
const childrenOf = (parent) => cats.filter(c => Number(c.parent_id) === Number(parent.id))

check('schemaVersion 仍为 4（未新增会改动已有用户的自动迁移）', () => {
  assert.strictEqual(fresh._schemaVersion, 4)
})

check('水果零食拆分为 水果(fruit) + 零食(snack) 两个二级分类', () => {
  const fruit = byName('水果')
  const snack = byName('零食')
  assert.ok(fruit && snack)
  assert.strictEqual(fruit.icon, 'fruit')
  assert.strictEqual(snack.icon, 'snack')
  assert.strictEqual(byName('水果零食'), undefined)
  const food = byName('餐饮美食')
  assert.strictEqual(Number(fruit.parent_id), Number(food.id))
  assert.strictEqual(Number(snack.parent_id), Number(food.id))
})

check('数码电器 → 家用电器(appliance)，数码装备 → 游戏机(game_console)', () => {
  const home = byName('家用电器')
  assert.ok(home)
  assert.strictEqual(home.icon, 'appliance')
  assert.strictEqual(byName('数码电器'), undefined)
  const gear = byName('数码装备')
  assert.ok(gear)
  assert.strictEqual(gear.icon, 'game_console')
  assert.strictEqual(Number(gear.parent_id), Number(home.id))
})

check('通讯网络一级图标换为信号塔(network)，手机费保持 mobile', () => {
  const net = byName('通讯网络')
  assert.strictEqual(net.icon, 'network')
  assert.strictEqual(byName('手机费').icon, 'mobile')
})

check('医疗健康改名为 治疗费（图标保留 medicine）', () => {
  assert.strictEqual(byName('医疗健康'), undefined)
  const treat = byName('治疗费')
  assert.ok(treat)
  assert.strictEqual(treat.icon, 'medicine')
})

check('书报杂志归入 教育学习（一级）', () => {
  const edu = byName('教育学习')
  const book = byName('书报杂志')
  assert.ok(edu && book)
  assert.strictEqual(edu.icon, 'education')
  assert.strictEqual(Number(book.parent_id), Number(edu.id))
  assert.strictEqual(Number(book.parent_id), 53)
  const shopping = byName('日常购物')
  assert.ok(!childrenOf(shopping).some(c => c.name === '书报杂志'))
})

check('水电煤气拆为 水费(water) / 电费(electricity) / 燃气费(gas)，不再有水电煤气', () => {
  const util = byName('水电燃气')
  assert.ok(util)
  const kids = childrenOf(util)
  const names = kids.map(c => c.name).sort()
  assert.deepStrictEqual(names, ['水费', '燃气费', '电费'].sort())
  assert.strictEqual(kids.find(c => c.name === '水费').icon, 'water')
  assert.strictEqual(kids.find(c => c.name === '电费').icon, 'electricity')
  assert.strictEqual(kids.find(c => c.name === '燃气费').icon, 'gas')
  assert.strictEqual(byName('水电煤气'), undefined)
  assert.strictEqual(cats.find(c => c.name === '水'), undefined)
})

check('休闲娱乐 改名为 休闲玩乐，一级与二级同名「休闲玩乐」均保留（图标 leisure）', () => {
  assert.strictEqual(byName('休闲娱乐'), undefined)
  const top = cats.find(c => c.name === '休闲玩乐' && (c.parent_id === null || c.parent_id === undefined))
  assert.ok(top)
  assert.strictEqual(top.icon, 'leisure')
  const sub = cats.find(c => c.name === '休闲玩乐' && Number(c.parent_id) === Number(top.id))
  assert.ok(sub)
  assert.strictEqual(sub.icon, 'leisure')
})

check('默认分类 id 不重复、parent 引用有效、图标都在 icons.js 中', () => {
  const ids = new Set()
  for (const c of cats) {
    assert.ok(!ids.has(Number(c.id)), `重复分类 id ${c.id}`)
    ids.add(Number(c.id))
    if (c.parent_id !== null && c.parent_id !== undefined) {
      assert.ok(cats.some(p => Number(p.id) === Number(c.parent_id)), `分类 ${c.name} 的 parent 不存在`)
    }
    assert.ok(presetIcons[c.icon], `默认分类「${c.name}」的图标 key「${c.icon}」不在 presetIcons 中`)
  }
})

check('icons.js 全部 key 在 style.css 中都有 .si-* 坐标规则', () => {
  const keys = Object.keys(presetIcons)
  assert.strictEqual(keys.length, 91)
  for (const key of keys) {
    assert.ok(
      new RegExp(`^\\.si-${key} \\{ background-position: `, 'm').test(cssText),
      `style.css 缺少 .si-${key}`
    )
  }
  for (const key of ['fruit', 'snack', 'appliance', 'game_console', 'network', 'gamepad', 'electricity', 'gas']) {
    assert.ok(presetIcons[key], `缺少新图标 key ${key}`)
  }
})

check('sprite.png 尺寸与 style.css 的 background-size 一致（12 列 × 8 行）', () => {
  const png = fs.readFileSync(new URL('../public/sprite.png', import.meta.url))
  assert.strictEqual(png.toString('ascii', 1, 4), 'PNG')
  const w = png.readUInt32BE(16)
  const h = png.readUInt32BE(20)
  assert.strictEqual(w, 1536)
  assert.strictEqual(h, 1292)
  assert.ok(
    cssText.includes(`background-size: ${w / 98 * 100}% ${h / 98 * 100}%;`),
    'background-size 与雪碧图实际宽高不符'
  )
})

// ===== 2. 已有用户（旧 v4 结构）不被自动迁移改写 =====
function makeLegacyV4() {
  const base = {
    categories: [
      { id: 10, name: '餐饮美食', type: 'expense', parent_id: null, icon: 'food', color: '#ff5722', sort_order: 10, custom_icon: '' },
      { id: 12, name: '水果零食', type: 'expense', parent_id: 10, icon: 'grocery', color: '#ff7043', sort_order: 12, custom_icon: '' },
      { id: 26, name: '数码电器', type: 'expense', parent_id: null, icon: 'electronics', color: '#9c27b0', sort_order: 26, custom_icon: '' },
      { id: 27, name: '数码装备', type: 'expense', parent_id: 26, icon: 'electronics', color: '#9c27b0', sort_order: 27, custom_icon: '' },
      { id: 33, name: '水电燃气', type: 'expense', parent_id: null, icon: 'utilities', color: '#607d8b', sort_order: 33, custom_icon: '' },
      { id: 35, name: '水电煤气', type: 'expense', parent_id: 33, icon: 'utilities', color: '#78909c', sort_order: 35, custom_icon: '' },
      { id: 38, name: '休闲娱乐', type: 'expense', parent_id: null, icon: 'entertainment', color: '#ff9800', sort_order: 38, custom_icon: '' },
      { id: 70, name: '休闲娱乐', type: 'expense', parent_id: 38, icon: 'entertainment', color: '#ff9800', sort_order: 39, custom_icon: '' },
      { id: 41, name: '休闲玩乐', type: 'expense', parent_id: 38, icon: 'leisure', color: '#ffb74d', sort_order: 41, custom_icon: '' },
      { id: 45, name: '医疗健康', type: 'expense', parent_id: null, icon: 'medicine', color: '#f44336', sort_order: 45, custom_icon: '' },
      { id: 71, name: '医疗健康', type: 'expense', parent_id: 45, icon: 'medicine', color: '#f44336', sort_order: 46, custom_icon: '' }
    ],
    accounts: [{ id: 1, name: '现金', type: 'cash', balance: 0, icon: 'wallet', custom_icon: '', sort_order: 0 }],
    transactions: [
      { id: 1, type: 'expense', amount: 12.5, category_id: 12, account_id: 1, note: '苹果', datetime: '2026-12-01 10:00:00', created_at: '2026-12-01T02:00:00.000Z', updated_at: '2026-12-01T02:00:00.000Z' },
      { id: 2, type: 'expense', amount: 88, category_id: 12, account_id: 1, note: '坚果', datetime: '2026-12-02 10:00:00', created_at: '2026-12-02T02:00:00.000Z', updated_at: '2026-12-02T02:00:00.000Z' },
      { id: 3, type: 'expense', amount: 200, category_id: 35, account_id: 1, note: '电费', datetime: '2026-12-03 10:00:00', created_at: '2026-12-03T02:00:00.000Z', updated_at: '2026-12-03T02:00:00.000Z' }
    ],
    _schemaVersion: 4
  }
  return base
}

{
  resetService()
  storage.setItem(STORAGE_KEY, JSON.stringify(makeLegacyV4()))
  await localDatabaseService.init()
  const data = localDatabaseService.exportData()
  check('已有用户 v4 数据 init 后：水果零食分类与 2 条记录原样保留', () => {
    const c = data.categories.find(x => Number(x.id) === 12)
    assert.ok(c)
    assert.strictEqual(c.name, '水果零食')
    assert.strictEqual(c.icon, 'grocery')
    assert.strictEqual(data.transactions.filter(t => Number(t.category_id) === 12).length, 2)
    assert.ok(!data.categories.some(x => x.name === '水果' || x.name === '零食'))
  })
  check('已有用户 v4 数据 init 后：其他旧分类名/图标不被改写', () => {
    assert.strictEqual(data.categories.find(x => Number(x.id) === 26).name, '数码电器')
    assert.strictEqual(data.categories.find(x => Number(x.id) === 35).name, '水电煤气')
    assert.strictEqual(data.categories.find(x => Number(x.id) === 70).name, '休闲娱乐')
    assert.strictEqual(data.transactions.length, 3)
  })
}

// ===== 3. 恢复旧备份（importData）也不动已有用户的「水果零食」 =====
{
  resetService()
  await localDatabaseService.init()
  await localDatabaseService.importData(makeLegacyV4())
  const data = localDatabaseService.exportData()
  check('importData 恢复旧备份后：水果零食仍在，记录不丢', () => {
    const c = data.categories.find(x => Number(x.id) === 12)
    assert.ok(c)
    assert.strictEqual(c.name, '水果零食')
    assert.strictEqual(data.transactions.filter(t => Number(t.category_id) === 12).length, 2)
    assert.strictEqual(data.transactions.length, 3)
    assert.ok(!data.categories.some(x => x.name === '水果' || x.name === '零食'))
  })
}

console.log(`\n结果: ${results.passed} 通过, ${results.failed} 失败\n`)
process.exit(results.failed > 0 ? 1 : 0)
