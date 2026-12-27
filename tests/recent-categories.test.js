/**
 * 最近使用分类单元测试
 * 运行: node tests/recent-categories.test.js
 */
import { getRecentCategoryIds } from '../src/utils/recentCategories.js'

let pass = 0
let fail = 0
function check(name, cond) {
  if (cond) { pass++; console.log('  ✓', name) }
  else { fail++; console.error('  ✗', name) }
}

console.log('\n[用例1] 按最近一次记账时间去重倒序')
{
  const txs = [
    { id: 1, category_id: 11, created_at: '2026-12-10T08:00:00.000Z' },
    { id: 2, category_id: 12, created_at: '2026-12-15T12:00:00.000Z' },
    { id: 3, category_id: 11, created_at: '2026-12-16T08:00:00.000Z' },
    { id: 4, category_id: 13, created_at: '2026-12-12T19:00:00.000Z' },
    { id: 5, category_id: 12, created_at: '2026-12-14T09:00:00.000Z' },
    { id: 6, category_id: null, created_at: '2026-12-17T09:00:00.000Z' }
  ]
  const ids = getRecentCategoryIds(txs)
  check('去重后只有 3 个分类', ids.length === 3)
  check('顺序 11 > 12 > 13', ids.join(',') === '11,12,13')
}

console.log('\n[用例2] 空数据/无流水不报错')
{
  check('空数组返回空', getRecentCategoryIds([]).length === 0)
  check('null 返回空', getRecentCategoryIds(null).length === 0)
}

console.log('\n[用例3] 同一时间用 id 兜底稳定排序')
{
  const txs = [
    { category_id: 21, created_at: '2026-12-16T08:00:00.000Z' },
    { category_id: 20, created_at: '2026-12-16T08:00:00.000Z' }
  ]
  check('id 小的在前', getRecentCategoryIds(txs).join(',') === '20,21')
}

console.log('\n[用例4] 缺 created_at 时退回 datetime；未来分期不影响')
{
  const txs = [
    { category_id: 5, datetime: '2026-12-01 00:00:00' },
    { category_id: 6, datetime: '2026-12-02 00:00:00' },
    // 补记昨天的账：虽然 datetime 更早，但 created_at 更新，应排最前
    { category_id: 7, datetime: '2026-11-30 00:00:00', created_at: '2026-12-18T10:00:00.000Z' }
  ]
  check('按记账时间 created_at 排：7,6,5', getRecentCategoryIds(txs).join(',') === '7,6,5')
}

console.log(`\n结果: ${pass} 通过, ${fail} 失败`)
if (fail > 0) process.exit(1)
