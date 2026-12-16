/**
 * 流水排序测试：今天在页首，未到期的分期（未来日期）排到末尾
 *
 * 运行: cd frontend && node tests/tx-order.test.js
 */
import './env.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { request } from '../src/utils/request.js'
import { sortTransactionsForList, isFutureTransaction, getTodayStr } from '../src/utils/txOrder.js'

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

const ids = (list) => list.map(t => t.id).join(',')

async function main() {
  console.log('========================================')
  console.log('流水排序测试（今天在页首）')
  console.log('========================================\n')

  // ── 1. 纯函数 ──
  console.log('── 1. 排序函数 ──')
  const sample = [
    { id: 'f-far', datetime: '2027-02-20 09:00:00' },
    { id: 'today-early', datetime: '2026-12-16 08:00:00' },
    { id: 'yesterday', datetime: '2026-12-15 21:00:00' },
    { id: 'f-near', datetime: '2026-12-20 09:00:00' },
    { id: 'today-late', datetime: '2026-12-16 23:59:59' },
    { id: 'last-cycle', datetime: '2026-11-20 10:00:00' }
  ]
  const sorted = sortTransactionsForList(sample, '2026-12-16')
  eq('1.1 顺序：今天最新 → 今天较早 → 昨天 → 更早 → 未来近 → 未来远',
    ids(sorted), 'today-late,today-early,yesterday,last-cycle,f-near,f-far')
  eq('1.2 第一条是今天的记录', sorted[0].id, 'today-late')
  eq('1.3 不改动入参数组', sample[0].id, 'f-far')

  // 今天的 23:59:59 不算未来；明天 00:00:00 算未来
  assert('1.4 今天 23:59:59 不是未来', !isFutureTransaction({ datetime: '2026-12-16 23:59:59' }, '2026-12-16'))
  assert('1.5 次日 00:00:00 是未来', isFutureTransaction({ datetime: '2026-12-17 00:00:00' }, '2026-12-16'))

  // 没有未来记录时，就是普通的时间倒序
  const noFuture = [
    { id: 'a', datetime: '2026-12-01 10:00:00' },
    { id: 'b', datetime: '2026-12-16 10:00:00' },
    { id: 'c', datetime: '2026-12-15 10:00:00' }
  ]
  eq('1.6 无未来记录时按时间倒序', ids(sortTransactionsForList(noFuture, '2026-12-16')), 'b,c,a')

  // 全部是未来（比如用户把时间范围切到明年）：仍按时间正序，且不丢记录
  const allFuture = [
    { id: 'x3', datetime: '2027-03-20 09:00:00' },
    { id: 'x1', datetime: '2027-01-20 09:00:00' },
    { id: 'x2', datetime: '2027-02-20 09:00:00' }
  ]
  eq('1.7 全是未来时按时间正序', ids(sortTransactionsForList(allFuture, '2026-12-16')), 'x1,x2,x3')

  // 空值/脏数据不炸
  eq('1.8 空数组', sortTransactionsForList([], '2026-12-16').length, 0)
  eq('1.9 跳过空元素', ids(sortTransactionsForList([null, { id: 'ok', datetime: '2026-12-16 01:00:00' }, undefined], '2026-12-16')), 'ok')
  // 缺 datetime 的记录归入「非未来」并排在最后（不能被当成未来顶到中间）
  const dirty = [
    { id: 'f', datetime: '2026-12-20 09:00:00' },
    { id: 'bad' },
    { id: 'past', datetime: '2026-12-10 09:00:00' }
  ]
  eq('1.10 缺 datetime 不当作未来', ids(sortTransactionsForList(dirty, '2026-12-16')), 'past,bad,f')

  // ── 2. 接入列表查询（分页 / 筛选都走同一套排序）──
  console.log('\n── 2. 列表接口 ──')
  await localDatabaseService.init()
  const categories = await request.get('/categories')
  const accounts = await request.get('/accounts')
  const expenseCat = categories.find(c => c.type === 'expense')
  const account = accounts[0]

  const today = getTodayStr()
  const shift = (days) => {
    const [y, m, d] = today.split('-').map(Number)
    const dt = new Date(y, m - 1, d + days)
    const pad = (n) => String(n).padStart(2, '0')
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
  }

  const seed = [
    { note: '昨天', datetime: shift(-1) + ' 12:00:00', installment_id: null },
    { note: '今天-早', datetime: today + ' 08:00:00', installment_id: null },
    { note: '未来分期-近', datetime: shift(4) + ' 09:00:00', installment_id: 1 },
    { note: '今天-晚', datetime: today + ' 20:00:00', installment_id: null },
    { note: '未来分期-远', datetime: shift(30) + ' 09:00:00', installment_id: 1 },
    { note: '前天', datetime: shift(-2) + ' 12:00:00', installment_id: null }
  ]
  for (const item of seed) {
    await request.post('/transactions', {
      type: 'expense',
      amount: 10,
      category_id: expenseCat.id,
      account_id: account.id,
      ...item
    })
  }

  const res = await request.get('/transactions', {
    params: { start_date: shift(-10), end_date: shift(40), type: 'all', limit: 100, page: 1 }
  })
  eq('2.1 全部 6 条都在', res.transactions.length, 6)
  eq('2.2 首条是今天的记录', res.transactions[0].note, '今天-晚')
  eq('2.3 今天两条相邻且在前', res.transactions[0].note + '|' + res.transactions[1].note, '今天-晚|今天-早')
  eq('2.4 未来分期排在最后', res.transactions[4].note + '|' + res.transactions[5].note, '未来分期-近|未来分期-远')
  eq('2.5 未来记录之前依次是昨天、前天', res.transactions[2].note + '|' + res.transactions[3].note, '昨天|前天')

  // 分页切两页，顺序连续且不重复
  const p1 = await request.get('/transactions', {
    params: { start_date: shift(-10), end_date: shift(40), type: 'all', limit: 4, page: 1 }
  })
  const p2 = await request.get('/transactions', {
    params: { start_date: shift(-10), end_date: shift(40), type: 'all', limit: 4, page: 2 }
  })
  eq('2.6 第一页 4 条', p1.transactions.length, 4)
  eq('2.7 第二页 2 条', p2.transactions.length, 2)
  eq('2.8 两页拼起来顺序一致', ids(p1.transactions) + ',' + ids(p2.transactions), ids(res.transactions))
  eq('2.9 命中总数', res.filteredTotal, 6)

  // 未来分期在第二页时依然排在后面
  eq('2.10 第一页不含未来记录', p1.transactions.some(t => t.installment_id), false)

  console.log('\n========================================')
  console.log(`通过：${pass} ✅  失败：${fail} ❌  总计：${pass + fail}`)
  console.log('========================================')
  if (fail > 0) process.exit(1)
}

main().catch((error) => {
  console.error('测试异常:', error)
  process.exit(1)
})
