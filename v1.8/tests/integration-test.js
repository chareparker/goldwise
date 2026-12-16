/**
 * GoldWise 全量集成测试
 * 直接测试 localDatabase + request 核心逻辑（绕过 Mock）
 *
 * 运行: cd frontend && node tests/integration-test.js
 */

// 必须放在最前：Node 下垫好内存 localStorage/window，下面的模块才能用真实数据库
import './env.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { request as testRequest } from '../src/utils/request.js'

const db = localDatabaseService
const api = testRequest

let pass = 0, fail = 0
const assert = (label, condition, detail) => {
  if (condition) { pass++; return true }
  fail++; console.error('  FAIL [' + label + '] ' + (detail || '')); return false
}

async function main() {
  console.log('========================================')
  console.log('GoldWise 集成测试')
  console.log('========================================\n')

  await db.init()
  console.log('数据库已初始化\n')

  // ── 1. 初始数据 ──
  console.log('── 1. 初始数据 ──')
  let cats = await api.get('/categories')
  assert('1.1 默认分类数 >= 12', cats.length >= 12, 'got ' + cats.length)
  assert('1.2 有收入分类', cats.some(c => c.type === 'income'))
  assert('1.3 有支出分类', cats.some(c => c.type === 'expense'))

  let acts = await api.get('/accounts')
  assert('1.4 默认账户数 >= 3', acts.length >= 3, 'got ' + acts.length)

  // ── 2. 分类 CRUD ──
  console.log('\n── 2. 分类 CRUD ──')
  let cat = await api.post('/categories', {
    name: 'INTEG-测试分类', type: 'expense', parent_id: null, icon: 'test', color: '#ff6600', sort_order: 99
  })
  assert('2.1 创建分类', cat && cat.id > 0, JSON.stringify(cat))

  await api.put('/categories/' + cat.id, { name: 'INTEG-已更新', type: 'expense', icon: 'updated', color: '#00ff00' })
  cats = await api.get('/categories')
  let updated = cats.find(c => c.id === cat.id)
  assert('2.2 更新分类', updated && updated.name === 'INTEG-已更新' && updated.color === '#00ff00',
    JSON.stringify(updated))

  // 子分类
  let child = await api.post('/categories', {
    name: 'INTEG-子分类', type: 'expense', parent_id: cat.id, color: '#ff0000', sort_order: 0
  })
  assert('2.3 创建子分类', child && child.parent_id === cat.id)

  // 删除（先删子后删父）
  await api.delete('/categories/' + child.id)
  cats = await api.get('/categories')
  assert('2.4 删除子分类', !cats.some(c => c.id === child.id))

  await api.delete('/categories/' + cat.id)
  cats = await api.get('/categories')
  assert('2.5 删除父分类', !cats.some(c => c.id === cat.id))

  // ── 3. 账户 CRUD ──
  console.log('\n── 3. 账户 CRUD ──')
  let acct = await api.post('/accounts', {
    name: 'INTEG-测试账户', type: 'bank', initial_balance: 5000, color: '#2196f3', icon: 'bank'
  })
  assert('3.1 创建账户', acct && acct.id > 0 && acct.initial_balance === 5000)

  await api.put('/accounts/' + acct.id, { name: 'INTEG-已更新', type: 'credit', initial_balance: 3000 })
  acts = await api.get('/accounts')
  updated = acts.find(a => a.id === acct.id)
  assert('3.2 更新账户', updated && updated.name === 'INTEG-已更新')

  await api.delete('/accounts/' + acct.id)
  acts = await api.get('/accounts')
  assert('3.3 删除账户', !acts.some(a => a.id === acct.id))

  // ── 4. 交易 CRUD ──
  console.log('\n── 4. 交易 CRUD ──')
  // 需要先创建测试用的分类和账户
  let tCat = await api.post('/categories', {
    name: 'INTEG-交易分类', type: 'expense', parent_id: null, icon: 'test', color: '#ff0000', sort_order: 98
  })
  let tAcct = await api.post('/accounts', {
    name: 'INTEG-交易账户', type: 'bank', initial_balance: 10000, color: '#4caf50', icon: 'wallet'
  })

  let tx = await api.post('/transactions', {
    type: 'expense', amount: 250.5, category_id: tCat.id, account_id: tAcct.id,
    note: 'INTEG-测试支出', datetime: '2026-05-15T12:00'
  })
  assert('4.1 创建支出', tx && tx.id > 0 && tx.amount === 250.5)

  let tx2 = await api.post('/transactions', {
    type: 'income', amount: 3000, category_id: tCat.id, account_id: tAcct.id,
    note: 'INTEG-测试收入', datetime: '2026-05-16T14:00'
  })
  assert('4.2 创建收入', tx2 && tx2.id > 0 && tx2.type === 'income')

  // 查询
  let txs = await api.get('/transactions', { params: { keyword: 'INTEG' } })
  assert('4.3 关键词查询', txs && txs.transactions && txs.transactions.length >= 2,
    'found ' + (txs?.transactions?.length || 0))

  // 统计
  assert('4.4 统计计算', txs && txs.stats &&
    txs.stats.total_expense > 0 && txs.stats.total_income > 0,
    JSON.stringify(txs?.stats))

  // ── 5. 边界条件 ──
  console.log('\n── 5. 边界条件 ──')
  let bigTx = await api.post('/transactions', {
    type: 'expense', amount: 9999999.99, category_id: tCat.id, account_id: tAcct.id,
    note: '超大金额', datetime: '2026-05-17T10:00'
  })
  assert('5.1 超大金额 9,999,999.99', bigTx && Math.abs(parseFloat(bigTx.amount)) === 9999999.99)

  let smallTx = await api.post('/transactions', {
    type: 'income', amount: 0.01, category_id: tCat.id, account_id: tAcct.id,
    note: '最小金额', datetime: '2026-05-17T10:01'
  })
  assert('5.2 最小金额 0.01', smallTx && parseFloat(smallTx.amount) === 0.01)

  let specTx = await api.post('/transactions', {
    type: 'expense', amount: 100, category_id: tCat.id, account_id: tAcct.id,
    note: "特殊字符 !@#$%^&*()_+-=[]{}|;:'\",.<>?/`~ 测试案例",
    datetime: '2026-05-17T10:02'
  })
  assert('5.3 特殊字符备注', specTx && specTx.note && specTx.note.includes('!@#$%'))

  let longTx = await api.post('/transactions', {
    type: 'expense', amount: 50, category_id: tCat.id, account_id: tAcct.id,
    note: 'A'.repeat(500) + 'END', datetime: '2026-05-17T10:03'
  })
  assert('5.4 超长备注 500 字符', longTx && longTx.note && longTx.note.length >= 500)

  // ── 6. 批量写入 ──
  console.log('\n── 6. 批量写入 (模拟导入) ──')
  const batchSize = 100
  let batchIds = []
  for (let i = 0; i < batchSize; i++) {
    let bTx = await api.post('/transactions', {
      type: i % 3 === 0 ? 'income' : 'expense',
      amount: Math.round(Math.random() * 10000) / 100,
      category_id: tCat.id, account_id: tAcct.id,
      note: 'BATCH-' + i, datetime: '2026-05-1' + Math.min(9, Math.floor(i / 10)) + 'T08:00'
    })
    if (bTx && bTx.id) batchIds.push(bTx.id)
  }
  assert('6.1 批量创建 ' + batchSize + ' 条', batchIds.length === batchSize)

  // 分批删除
  let deleted = 0
  for (let i = 0; i < batchIds.length; i++) {
    let result = await api.delete('/transactions/' + batchIds[i])
    if (result && result.success) deleted++
  }
  let remainingCount = batchIds.length - deleted
  // 查询验证
  txs = await api.get('/transactions', { params: { type: 'all' } })
  let remainingBatch = (txs?.transactions || []).filter(t => batchIds.includes(t.id))
  assert('6.2 批量删除 ' + batchSize + ' 条', remainingBatch.length === 0,
    'created ' + batchIds.length + ', deleted ' + deleted + ', remaining ' + remainingBatch.length)

  // ── 7. 数据完整性 ──
  console.log('\n── 7. 数据完整性 ──')
  let allTxs = await api.get('/transactions')
  assert('7.1 最终交易总数 >= 0', allTxs && typeof allTxs.total === 'number', 'total=' + allTxs?.total)

  let stats = await api.get('/statistics')
  assert('7.2 统计返回正常', stats && stats.overview != null)

  txs = await api.get('/transactions', { params: { keyword: 'INTEG' } })
  let ingestIds = (txs?.transactions || []).map(t => t.id)
  for (let id of ingestIds) {
    await api.delete('/transactions/' + id)
  }

  // 清理测试数据
  await api.delete('/categories/' + tCat.id)
  await api.delete('/accounts/' + tAcct.id)

  // ── 8. SQL 分派：不认识的语句必须报错，不能静默返回空 ──
  // query()/execute() 是靠正则匹配 SQL 字符串分派的。以前匹配不上时安静地返回
  // 空数组 / 0 行，界面表现成「没有数据」而没有任何报错，用户会以为账目丢了。
  // 这里锁住「宁可吵，不要哑」这个行为。
  // 复杂形状（分类统计 JOIN、月度趋势、收支合计）由上面 7.2 的 /statistics 端到端覆盖。
  console.log('\n── 8. SQL 分派 ──')
  const expectThrow = async (label, fn) => {
    try {
      await fn()
      assert(label, false, '应当抛错，但正常返回了')
    } catch (e) {
      assert(label, String(e.message || e).includes('不支持的 SQL'), '错误信息不对: ' + e.message)
    }
  }

  await expectThrow('8.1 未知 SELECT 抛错', () => db.query('SELECT * FROM installments'))
  await expectThrow('8.2 未知 INSERT 抛错', () => db.execute('INSERT INTO installments (x) VALUES (?)', [1]))
  await expectThrow('8.3 未知 UPDATE 抛错', () => db.execute('UPDATE installments SET x = ? WHERE id = ?', [1, 1]))
  await expectThrow('8.4 未知 DELETE 抛错', () => db.execute('DELETE FROM installments WHERE id = ?', [1]))
  await expectThrow('8.5 UPDATE transactions 无 WHERE id = ? 抛错',
    () => db.execute('UPDATE transactions SET amount = ? WHERE category_id = ?', [1, 1]))

  const supportedShapes = [
    ['SELECT * FROM categories ORDER BY sort_order, id'],
    ['SELECT * FROM categories WHERE id = ?', [1]],
    ['SELECT * FROM categories WHERE type = ? AND parent_id IS NULL ORDER BY sort_order ASC', ['expense']],
    ['SELECT * FROM categories WHERE parent_id = ? ORDER BY sort_order ASC', [1]],
    ['SELECT * FROM accounts ORDER BY sort_order, id'],
    ['SELECT * FROM accounts WHERE id = ?', [1]],
    ['SELECT * FROM transactions'],
    ['SELECT * FROM transactions WHERE id = ?', [1]],
    ['SELECT * FROM transactions WHERE type = ? ORDER BY datetime DESC LIMIT ? OFFSET ?', ['expense', 10, 0]],
    ["SELECT * FROM transactions WHERE strftime('%Y-%m', datetime) = ? ORDER BY datetime DESC", ['2026-05']],
    ["SELECT * FROM transactions WHERE strftime('%Y', datetime) = ? ORDER BY datetime DESC", ['2026']],
    ['SELECT * FROM transactions WHERE category_id IS NULL ORDER BY datetime DESC'],
    ['SELECT * FROM transactions WHERE category_id IN (?, ?) ORDER BY datetime DESC', [1, 2]],
    ['SELECT * FROM transactions WHERE account_id = ? ORDER BY datetime DESC', [1]],
    ['SELECT * FROM transactions WHERE datetime BETWEEN ? AND ? ORDER BY datetime DESC',
      ['2026-01-01', '2026-12-31']],
    ['SELECT * FROM transactions WHERE (note LIKE ? OR category_name LIKE ? OR account_name LIKE ? OR CAST(amount AS TEXT) LIKE ?) ORDER BY datetime DESC',
      ['%a%', '%a%', '%a%', '%a%']]
  ]
  for (const [sql, params] of supportedShapes) {
    const label = '8.6 支持 ' + sql.slice(0, 46) + (sql.length > 46 ? '…' : '')
    try {
      const result = await db.query(sql, params)
      assert(label, result && Array.isArray(result.values), '未返回 values')
    } catch (e) {
      assert(label, false, e.message)
    }
  }

  console.log('\n========================================')
  console.log('测试结果: ' + pass + ' 通过 / ' + (pass + fail) + ' 总计')
  if (fail === 0) console.log('状态: 全部通过!')
  else console.log('失败: ' + fail)
  console.log('========================================')

  // 最终断言
  let finalCats = await api.get('/categories')
  assert('清理后无测试分类残留', !finalCats.some(c => c.name && c.name.startsWith('INTEG-')),
    finalCats.filter(c => c.name && c.name.startsWith('INTEG-')).map(c => c.name).join(', '))
  let finalActs = await api.get('/accounts')
  assert('清理后无测试账户残留', !finalActs.some(a => a.name && a.name.startsWith('INTEG-')))

  if (fail === 0 && pass >= 25) {
    console.log('\n✓ 所有核心功能测试通过，软件可正式使用。')
  }

  // 让调用方（run-all-tests.js / CI）能拿到正确的退出码
  if (fail > 0) process.exitCode = 1
}

main().catch(err => {
  console.error('测试执行异常:', err)
  process.exit(1)
})
