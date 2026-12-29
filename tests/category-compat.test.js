/**
 * v2.1 分类改名兼容测试（CSV 导入按分类名查库 + 映射表校验）
 *
 * 覆盖：
 * 1. categoryMapping 每个条目的 parent/child/icon 齐全，icon 都在 icons.js 中
 * 2. 改名对照表双向展开（新名↔旧名）
 * 3. 全新用户默认结构（水果/零食、家用电器、水费/电费/燃气费、治疗费、休闲玩乐、教育学习）
 *    下：CSV 旧名/新名都能落到正确分类，不会在缺分类时建成「与一级同名」的子分类
 * 4. 老用户旧结构（水果零食、数码电器、水电煤气、水、电、医疗健康、休闲娱乐）下：
 *    映射表里换成新名后仍能回退命中旧分类，不会重复建一个一级分类
 *
 * 运行：node tests/category-compat.test.js
 */
import './env.js'
import assert from 'node:assert'
import { categoryMapping } from '../src/config/categoryMapping.js'
import { presetIcons } from '../src/utils/icons.js'
import {
  expandCategoryNames,
  findLeafCategory,
  findTopCategory,
  isTopLevelCategory
} from '../src/utils/categoryImport.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'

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

// 全新用户默认分类（真实 initDefaultData 产物）
globalThis.localStorage.clear()
localDatabaseService.initialized = false
localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
await localDatabaseService.init()
const fresh = localDatabaseService.exportData().categories

// 老用户 v4 旧结构（节选，与 v2.0 默认/真实用户备份一致）
const legacy = [
  { id: 10, name: '餐饮美食', type: 'expense', parent_id: null, icon: 'food' },
  { id: 11, name: '早午晚餐', type: 'expense', parent_id: 10, icon: 'food' },
  { id: 12, name: '水果零食', type: 'expense', parent_id: 10, icon: 'grocery' },
  { id: 26, name: '数码电器', type: 'expense', parent_id: null, icon: 'electronics' },
  { id: 27, name: '数码装备', type: 'expense', parent_id: 26, icon: 'electronics' },
  { id: 28, name: '日常购物', type: 'expense', parent_id: null, icon: 'shopping' },
  { id: 30, name: '书报杂志', type: 'expense', parent_id: 28, icon: 'book' },
  { id: 33, name: '水电燃气', type: 'expense', parent_id: null, icon: 'utilities' },
  { id: 34, name: '水', type: 'expense', parent_id: 33, icon: 'water' },
  { id: 35, name: '水电煤气', type: 'expense', parent_id: 33, icon: 'utilities' },
  { id: 38, name: '休闲娱乐', type: 'expense', parent_id: null, icon: 'entertainment' },
  { id: 41, name: '休闲玩乐', type: 'expense', parent_id: 38, icon: 'leisure' },
  { id: 45, name: '医疗健康', type: 'expense', parent_id: null, icon: 'medicine' },
  { id: 46, name: '药品费', type: 'expense', parent_id: 45, icon: 'medicine' },
  { id: 47, name: '医疗保险', type: 'expense', parent_id: 45, icon: 'insurance' }
]

check('categoryMapping 条目 parent/child/icon 齐全且图标都存在', () => {
  for (const [key, v] of Object.entries(categoryMapping)) {
    assert.ok(v.parent && v.child && v.icon, `条目「${key}」不完整`)
    assert.ok(presetIcons[v.icon], `条目「${key}」的图标 ${v.icon} 不存在`)
  }
})

check('改名对照表双向展开', () => {
  assert.deepStrictEqual(expandCategoryNames('家用电器').sort(), ['家用电器', '数码电器'].sort())
  assert.deepStrictEqual(expandCategoryNames('数码电器').sort(), ['家用电器', '数码电器'].sort())
  assert.deepStrictEqual(expandCategoryNames('水果零食').sort(), ['水果零食', '零食'].sort())
  assert.deepStrictEqual(expandCategoryNames('治疗费').sort(), ['治疗费', '医疗健康'].sort())
  assert.deepStrictEqual(expandCategoryNames('水果').sort(), ['水果'].sort())
})

// ===== 全新用户默认结构 =====
check('全新结构：CSV「水果零食」映射到「零食」，「水果」单独映射', () => {
  assert.strictEqual(categoryMapping['水果零食'].child, '零食')
  const snack = findLeafCategory(fresh, categoryMapping['水果零食'].child, 'expense')
  assert.ok(snack && snack.name === '零食')
  const fruit = findLeafCategory(fresh, categoryMapping['水果'].child, 'expense')
  assert.ok(fruit && fruit.name === '水果')
})

check('全新结构：水电煤气/水/电/煤气映射到 水费/电费/燃气费', () => {
  for (const [csv, expected] of [['水', '水费'], ['电', '电费'], ['煤气', '燃气费'], ['水费', '水费'], ['电费', '电费'], ['燃气费', '燃气费']]) {
    const hit = findLeafCategory(fresh, categoryMapping[csv].child, 'expense')
    assert.ok(hit && hit.name === expected, `CSV「${csv}」应落到 ${expected}，实际 ${hit && hit.name}`)
  }
  const top = findTopCategory(fresh, categoryMapping['水费'].parent, 'expense')
  assert.ok(top && top.name === '水电燃气')
  assert.ok(!isTopLevelCategory(findLeafCategory(fresh, '水费', 'expense', top.id)))
})

check('全新结构：数码装备/书报杂志/治疗费/休闲玩乐按改名后的父分类命中', () => {
  const home = findTopCategory(fresh, categoryMapping['数码装备'].parent, 'expense')
  assert.ok(home && home.name === '家用电器')
  const gear = findLeafCategory(fresh, '数码装备', 'expense', home.id)
  assert.ok(gear)

  const edu = findTopCategory(fresh, categoryMapping['书报杂志'].parent, 'expense')
  assert.ok(edu && edu.name === '教育学习')
  const book = findLeafCategory(fresh, '书报杂志', 'expense')
  assert.ok(book && Number(book.parent_id) === Number(edu.id))

  const treatTop = findTopCategory(fresh, categoryMapping['药品费'].parent, 'expense')
  assert.ok(treatTop && treatTop.name === '治疗费')
  const drug = findLeafCategory(fresh, '药品费', 'expense', treatTop.id)
  assert.ok(drug)

  const leisureTop = findTopCategory(fresh, categoryMapping['游戏'].parent, 'expense')
  assert.ok(leisureTop && leisureTop.name === '休闲玩乐')
  const leisureLeaf = findLeafCategory(fresh, '休闲玩乐', 'expense', leisureTop.id)
  assert.ok(leisureLeaf && Number(leisureLeaf.parent_id) === Number(leisureTop.id))
  const movie = findLeafCategory(fresh, '电影', 'expense', leisureTop.id)
  assert.ok(movie)
})

check('全新结构：库里没有的分类不会误命中别的二级分类', () => {
  // 全新默认里没有二级「游戏」「家电」「水电煤气」，查找应为 null（由导入逻辑按映射新建）
  assert.strictEqual(findLeafCategory(fresh, '游戏', 'expense'), null)
  assert.strictEqual(findLeafCategory(fresh, '家电', 'expense'), null)
  assert.strictEqual(findLeafCategory(fresh, '水电煤气', 'expense'), null)
  // 教育学习下没有「培训进修」，也不能退回去匹配别的一级分类
  assert.strictEqual(findLeafCategory(fresh, '培训进修', 'expense'), null)
})

// ===== 老用户旧结构 =====
check('旧结构：新名映射回退命中旧分类（不重复建一级）', () => {
  assert.strictEqual(findLeafCategory(legacy, '零食', 'expense').name, '水果零食')
  assert.strictEqual(findLeafCategory(legacy, '水费', 'expense').name, '水')
  assert.strictEqual(findLeafCategory(legacy, '电费', 'expense'), null)
  assert.strictEqual(findTopCategory(legacy, '家用电器', 'expense').name, '数码电器')
  assert.strictEqual(findTopCategory(legacy, '治疗费', 'expense').name, '医疗健康')
  assert.strictEqual(findTopCategory(legacy, '休闲玩乐', 'expense').name, '休闲娱乐')
  const topLeisure = findTopCategory(legacy, '休闲玩乐', 'expense')
  assert.strictEqual(findLeafCategory(legacy, '休闲玩乐', 'expense', topLeisure.id).name, '休闲玩乐')
  // 医保等：治疗费一级在旧库里叫医疗健康，二级 医疗保险 原样命中
  assert.strictEqual(findLeafCategory(legacy, '医疗保险', 'expense').name, '医疗保险')
})

check('旧结构：旧分类原样名字（水电煤气/水/水果零食）在映射里仍能找到', () => {
  assert.ok(findLeafCategory(legacy, '水电煤气', 'expense'))
  assert.ok(findLeafCategory(legacy, '水', 'expense'))
  assert.ok(findLeafCategory(legacy, '水果零食', 'expense'))
  assert.strictEqual(findLeafCategory(legacy, '水电煤气', 'expense').id, 35)
})

console.log(`\n结果: ${results.passed} 通过, ${results.failed} 失败\n`)
process.exit(results.failed > 0 ? 1 : 0)
