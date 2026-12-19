/**
 * 账期（记账周期）相关测试
 *
 * 覆盖两处改动：
 * 1. 流水页日期分隔线上的「当日支/收合计」（dailyStats）
 * 2. 统计页月度趋势按账期分桶，而不是按自然月
 *
 * 运行: cd frontend && node tests/billing-cycle.test.js
 */

import './env.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { request } from '../src/utils/request.js'
import {
  getCycleRange,
  getCycleKey,
  getCycleRangeByMonth,
  formatCycleLabel
} from '../src/utils/billingCycle.js'

let pass = 0
let fail = 0
const assert = (label, condition, detail) => {
  if (condition) {
    pass++
    return true
  }
  fail++
  console.error('  FAIL [' + label + '] ' + (detail || ''))
  return false
}

const eq = (label, actual, expected) =>
  assert(label, actual === expected, `期望 ${expected}，实际 ${actual}`)

async function main() {
  console.log('========================================')
  console.log('账期 / 每日合计 / 趋势分桶测试')
  console.log('========================================\n')

  // ── 1. 账期纯函数 ──
  console.log('── 1. 账期区间 ──')
  const c11 = getCycleRange('2026-12-10', 11)
  eq('1.1 起始日 11：12/10 属于 11 月账期', c11.key, '2026-11')
  eq('1.2 账期开始日', c11.start, '2026-11-11')
  eq('1.3 账期结束日', c11.end, '2026-12-10')

  const c11b = getCycleRange('2026-12-11', 11)
  eq('1.4 起始日 11：12/11 起进入下个账期', c11b.key, '2026-12')

  const jan = getCycleRange('2027-01-05', 11)
  eq('1.5 跨年账期归属', jan.key, '2026-12')
  eq('1.6 跨年账期区间', jan.start + '~' + jan.end, '2026-12-11~2027-01-10')

  const natural = getCycleRange('2026-02-14', 1)
  eq('1.7 起始日 1 = 自然月', natural.start + '~' + natural.end, '2026-02-01~2026-02-28')

  const clamp = getCycleRange('2026-02-28', 31)
  eq('1.8 起始日 31 遇 2 月收敛到月末', clamp.start + '~' + clamp.end, '2026-02-28~2026-03-30')
  eq('1.9 起始日 31 的 2 月归属', clamp.key, '2026-02')

  eq('1.10 账期 key：11 日之前算上月', getCycleKey('2026-11-10 23:59:59', 11), '2026-10')
  eq('1.11 账期 key：11 日当天算本月', getCycleKey('2026-11-11 00:00:00', 11), '2026-11')
  eq('1.12 自然月 key', getCycleKey('2026-11-11 08:00:00', 1), '2026-11')

  const byMonth = getCycleRangeByMonth(2026, 11, 11)
  eq('1.13 按起始月构造账期', byMonth.start + '~' + byMonth.end, '2026-11-11~2026-12-10')
  eq('1.14 账期横轴标签', formatCycleLabel(2026, 11, 11), '11/11')
  eq('1.15 自然月横轴标签', formatCycleLabel(2026, 11, 1), '11')

  // ── 2. 造数据 ──
  console.log('\n── 2. 流水数据 ──')
  await localDatabaseService.init()
  const categories = await request.get('/categories')
  const accounts = await request.get('/accounts')
  const expenseCat = categories.find(c => c.type === 'expense')
  const incomeCat = categories.find(c => c.type === 'income')
  const account = accounts[0]

  const seed = [
    { type: 'expense', amount: 100, datetime: '2026-11-10 12:00:00' },
    { type: 'expense', amount: 200, datetime: '2026-11-11 09:00:00' },
    { type: 'income', amount: 300, datetime: '2026-12-10 20:00:00' },
    { type: 'expense', amount: 400, datetime: '2026-12-11 08:30:00' }
  ]
  for (const item of seed) {
    await request.post('/transactions', {
      ...item,
      category_id: item.type === 'income' ? incomeCat.id : expenseCat.id,
      account_id: account.id,
      note: '测试' + item.amount
    })
  }

  // ── 3. 每日合计 ──
  console.log('\n── 3. 每日支收合计（不受分页影响）──')
  const page = await request.get('/transactions', {
    params: { start_date: '2026-11-01', end_date: '2026-12-31', type: 'all', limit: 2, page: 1 }
  })
  eq('3.1 本页只返回 2 条', page.transactions.length, 2)
  eq('3.2 四个日期都有合计', Object.keys(page.dailyStats).length, 4)
  eq('3.3 11/10 支出', page.dailyStats['2026-11-10'].expense, 100)
  eq('3.4 11/11 支出', page.dailyStats['2026-11-11'].expense, 200)
  eq('3.5 12/10 收入', page.dailyStats['2026-12-10'].income, 300)
  eq('3.6 12/10 无支出', page.dailyStats['2026-12-10'].expense, 0)

  const onlyExpense = await request.get('/transactions', {
    params: { start_date: '2026-11-01', end_date: '2026-12-31', type: 'expense', limit: 100, page: 1 }
  })
  eq('3.7 按类型筛选后只有支出日', Object.keys(onlyExpense.dailyStats).length, 3)
  eq('3.8 按类型筛选后 12/10 不再出现', onlyExpense.dailyStats['2026-12-10'], undefined)
  assert('3.9 合计与顶部汇总一致',
    Math.abs(onlyExpense.dailyStats['2026-11-10'].expense + onlyExpense.dailyStats['2026-11-11'].expense +
      onlyExpense.dailyStats['2026-12-11'].expense - onlyExpense.stats.total_expense) < 1e-6)

  const keyword = await request.get('/transactions', {
    params: { start_date: '2026-11-01', end_date: '2026-12-31', keyword: '测试200', limit: 100, page: 1 }
  })
  eq('3.10 关键词筛选的每日合计只含命中记录', keyword.dailyStats['2026-11-11'].expense, 200)

  // ── 4. 趋势按账期分桶 ──
  console.log('\n── 4. 月度趋势分桶 ──')
  const stats = await request.get('/statistics', {
    params: {
      start_date: '2026-11-11',
      end_date: '2026-12-10',
      cycle_start_day: 11
    }
  })
  const trend = stats.monthlyTrend
  eq('4.1 至少 12 个账期点', trend.length >= 12, true)
  eq('4.2 最后一个点是当前账期', trend[trend.length - 1].month, '2026-11')
  eq('4.3 当前账期区间', trend[trend.length - 1].start + '~' + trend[trend.length - 1].end, '2026-11-11~2026-12-10')
  eq('4.4 当前账期横轴标签', trend[trend.length - 1].label, '11/11')

  const nov = trend.find(t => t.month === '2026-11')
  eq('4.5 11 月账期收入', nov.income, 300)
  eq('4.6 11 月账期支出', nov.expense, 200)
  eq('4.7 11 月账期结余', nov.balance, 100)

  const oct = trend.find(t => t.month === '2026-10')
  eq('4.8 10 月账期只含 10/11~11/10 的支出', oct.expense, 100)
  eq('4.9 12 月账期不在窗口内', trend.find(t => t.month === '2026-12'), undefined)

  // 自然月模式保持原样
  const naturalStats = await request.get('/statistics', {
    params: { start_date: '2026-11-01', end_date: '2026-11-30', cycle_start_day: 1 }
  })
  const naturalNov = naturalStats.monthlyTrend.find(t => t.month === '2026-11')
  eq('4.10 自然月模式 11 月支出', naturalNov.expense, 300)
  eq('4.11 自然月模式标签仍是月份', naturalNov.label, '11')

  // 跨年的账期不能串到别的桶里
  const decStats = await request.get('/statistics', {
    params: { start_date: '2026-12-11', end_date: '2027-01-10', cycle_start_day: 11 }
  })
  const decBucket = decStats.monthlyTrend.find(t => t.month === '2026-12')
  eq('4.12 12 月账期含 12/11 支出', decBucket.expense, 400)

  console.log('\n========================================')
  console.log(`通过：${pass} ✅  失败：${fail} ❌  总计：${pass + fail}`)
  console.log('========================================')
  if (fail > 0) process.exit(1)
}

main().catch((error) => {
  console.error('测试异常:', error)
  process.exit(1)
})
