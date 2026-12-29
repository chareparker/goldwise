import { databaseService } from './db.js'
import {
  getCycleRange,
  getCycleKey,
  getCycleRangeByMonth,
  formatCycleLabel,
  shiftCycleMonth
} from '../utils/billingCycle.js'

// GET /statistics
export const getStatistics = async (params) => {
  
  // 构建时间筛选条件（下面 if / else if / else 三个分支必然全部分配，无需给初值）
  let timeFilter
  let timeParams
  
  // 优先使用日期范围（支持自定义记账周期）
  if (params.start_date && params.end_date) {
    const nextDay = new Date(params.end_date)
    nextDay.setDate(nextDay.getDate() + 1)
    const pad = (n) => String(n).padStart(2, '0')
    const endInclusive = `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}`
    timeFilter = "WHERE datetime BETWEEN ? AND ?"
    timeParams = [params.start_date, endInclusive]
  } else if (params.year) {
    if (params.month && params.month !== 'all') {
      const yearMonth = `${params.year}-${String(params.month).padStart(2, '0')}`
      timeFilter = "WHERE strftime('%Y-%m', datetime) = ?"
      timeParams = [yearMonth]
    } else {
      timeFilter = "WHERE strftime('%Y', datetime) = ?"
      timeParams = [String(params.year)]
    }
  } else {
    const now = new Date()
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    timeFilter = "WHERE strftime('%Y-%m', datetime) = ?"
    timeParams = [yearMonth]
  }
  
  // 分类统计 - 简化查询，直接在 transactions 表上应用筛选
  // 注意：timeFilter 已经包含 WHERE 关键字，需要和 c.type = ? 合并
  const categorySql = `
    SELECT 
      c.id,
      c.name,
      c.type,
      c.parent_id,
      c.icon,
      c.color,
      COALESCE(SUM(t.amount), 0) as total
    FROM categories c
    LEFT JOIN transactions t ON c.id = t.category_id
    ${timeFilter ? timeFilter + ' AND ' : 'WHERE '}
    c.type = ?
    GROUP BY c.id, c.name, c.type, c.parent_id, c.icon, c.color
    HAVING total != 0
    ORDER BY ABS(total) DESC
  `
  
  // 支出分类
  const expenseParams = [...timeParams, 'expense']
  const expenseResult = await databaseService.query(categorySql, expenseParams)
  
  // 收入分类
  const incomeParams = [...timeParams, 'income']
  const incomeResult = await databaseService.query(categorySql, incomeParams)
  
  
  // 账户统计
  const accountSql = 'SELECT * FROM accounts ORDER BY sort_order, id'
  const accounts = await databaseService.query(accountSql)
  
  // ===== 月度趋势 - 按记账周期分桶 =====
  // 原来用 strftime('%Y-%m') 直接按自然月分组，账期起始日设成 11 的人看到的是
  // 「1 日 ~ 月底」，跟流水页、财务概览的账期完全对不上。现在按账期聚合：
  // 起始日 11 → 11/11 ~ 12/10 算一个点，标签用账期起始月（横轴显示 11/11）。
  const rawCycleDay = params.cycle_start_day ?? params.billing_cycle_start
  const parsedCycleDay = parseInt(rawCycleDay)
  const cycleStartDay = (!isNaN(parsedCycleDay) && parsedCycleDay >= 1 && parsedCycleDay <= 31)
    ? parsedCycleDay
    : 1

  const pad = (n) => String(n).padStart(2, '0')
  const now = new Date()
  const todayValue = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

  // 趋势窗口的终点：跟随当前筛选范围的结束日
  let endValue = todayValue
  if (params.end_date) {
    endValue = params.end_date
  } else if (params.year && params.month && params.month !== 'all') {
    const lastDay = new Date(Number(params.year), Number(params.month), 0)
    endValue = `${lastDay.getFullYear()}-${pad(lastDay.getMonth() + 1)}-${pad(lastDay.getDate())}`
  } else if (params.year) {
    endValue = `${params.year}-12-31`
  }

  const endCycle = getCycleRange(endValue, cycleStartDay)

  // 至少看 12 个账期；筛选范围更长时按范围展示（前端用 dataZoom 缩放查看）
  let trendSpan = 12
  if (params.start_date) {
    const startCycle = getCycleRange(params.start_date, cycleStartDay)
    const monthDiff = (endCycle.startYear * 12 + endCycle.startMonth)
      - (startCycle.startYear * 12 + startCycle.startMonth)
    trendSpan = Math.max(12, Math.min(monthDiff + 1, 240))
  }

  const trendCycles = []
  for (let i = trendSpan - 1; i >= 0; i--) {
    const shifted = shiftCycleMonth(endCycle.startYear, endCycle.startMonth, -i)
    trendCycles.push(getCycleRangeByMonth(shifted.year, shifted.month, cycleStartDay))
  }

  const trendBuckets = new Map()
  trendCycles.forEach((cycle) => {
    trendBuckets.set(cycle.key, {
      month: cycle.key,
      label: formatCycleLabel(cycle.startYear, cycle.startMonth, cycleStartDay),
      start: cycle.start,
      end: cycle.end,
      income: 0,
      expense: 0
    })
  })

  // 单趟扫描全部流水，按账期累加。只做 Map 查表，不额外造 Date 对象，
  // 两万笔量级也不会拖慢统计页
  ;(databaseService.data.transactions || []).forEach((t) => {
    if (!t || !t.datetime) return
    const bucket = trendBuckets.get(getCycleKey(t.datetime, cycleStartDay))
    if (!bucket) return
    const amount = Math.abs(parseFloat(t.amount) || 0)
    if (t.type === 'income') bucket.income += amount
    else if (t.type === 'expense') bucket.expense += amount
  })

  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
  const monthlyTrendArray = Array.from(trendBuckets.values()).map((bucket) => ({
    ...bucket,
    income: round2(bucket.income),
    expense: round2(bucket.expense),
    balance: round2(bucket.income - bucket.expense)
  }))
  
  // 计算财务概览 - 根据筛选条件过滤
  let filteredTransactions = databaseService.data.transactions || []
  
  if (params.start_date && params.end_date) {
    const endNext = new Date(params.end_date)
    endNext.setDate(endNext.getDate() + 1)
    const endNextStr = `${endNext.getFullYear()}-${pad(endNext.getMonth()+1)}-${pad(endNext.getDate())}`
    filteredTransactions = filteredTransactions.filter(t =>
      t.datetime && t.datetime >= params.start_date && t.datetime < endNextStr
    )
  } else if (params.year) {
    if (params.month && params.month !== 'all') {
      const yearMonth = `${params.year}-${String(params.month).padStart(2, '0')}`
      filteredTransactions = filteredTransactions.filter(t => 
        t.datetime && t.datetime.startsWith(yearMonth)
      )
    } else {
      filteredTransactions = filteredTransactions.filter(t => 
        t.datetime && t.datetime.startsWith(String(params.year))
      )
    }
  }
  
  
  const totalIncome = filteredTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Math.abs(parseFloat(t.amount) || 0), 0)
  
  const totalExpense = filteredTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Math.abs(parseFloat(t.amount) || 0), 0)
  
  const totalLiabilities = databaseService.data.accounts
    .filter(a => a.type === 'debt')
    .reduce((sum, a) => sum + Math.abs(parseFloat(a.balance) || 0), 0)
  
  const overview = {
    total_liabilities: totalLiabilities,
    total_income: totalIncome,
    total_expense: totalExpense,
    balance: totalIncome - totalExpense
  }
  
  
  // 合并支出和收入分类为 categories 数组，供前端使用
  const allCategories = [...(expenseResult.values || []), ...(incomeResult.values || [])]
  
  return {
    expense: expenseResult.values || [],
    income: incomeResult.values || [],
    categories: allCategories,
    accounts: accounts.values || [],
    monthlyTrend: monthlyTrendArray,
    overview: overview,
    cycleStartDay: cycleStartDay
  }
}
