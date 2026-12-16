import { databaseService } from './db.js'
import { sortTransactionsForList } from '../utils/txOrder.js'

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// 每日收支汇总：用于流水页日期分隔线上的「支/收」合计。
// 直接在内存里按与列表完全一致的筛选条件聚合，原因有两个：
// 1. 本地 SQL 引擎是正则分派的，再加一条 GROUP BY date 的查询很可能被误判成
//    「整段区间汇总」，返回的数字会悄悄变成整个账期的合计；
// 2. 列表是分页的，如果按已加载的流水累加，一个跨页的日期会算出半天的数。
const sumByDay = (params) => {
  const list = databaseService.data.transactions || []
  const categories = databaseService.data.categories || []
  const accounts = databaseService.data.accounts || []

  // 分类筛选：与 listTransactions 的 SQL 条件一一对应
  let categoryFilter = null // null=不筛；'uncategorized'=未分类；Set=指定 id 集合
  if (params.category_id === 'uncategorized') {
    categoryFilter = 'uncategorized'
  } else if (params.parent_category_id && (!params.category_id || params.category_id === 'all')) {
    const parentId = parseInt(params.parent_category_id)
    const subIds = categories.filter(c => c.parent_id === parentId).map(c => c.id)
    // 一级分类自身的流水也算进该一级分类（与列表/统计保持一致）
    categoryFilter = new Set([...subIds, parentId].map(Number))
  } else if (params.category_id && params.category_id !== 'all') {
    categoryFilter = new Set([Number(params.category_id)])
  }

  const keyword = params.keyword ? String(params.keyword).toLowerCase() : ''
  const keywordRaw = params.keyword ? String(params.keyword) : ''
  const catNameById = new Map(categories.map(c => [Number(c.id), String(c.name || '')]))
  const accNameById = new Map(accounts.map(a => [Number(a.id), String(a.name || '')]))

  const startDay = params.start_date || null
  const endDay = params.end_date || null
  const accountId = params.account_id ? parseInt(params.account_id) : null

  const result = {}

  for (const t of list) {
    if (!t || !t.datetime) continue
    const day = String(t.datetime).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue

    if (params.type && params.type !== 'all' && t.type !== params.type) continue
    if (categoryFilter === 'uncategorized') {
      if (t.category_id) continue
    } else if (categoryFilter) {
      if (!categoryFilter.has(Number(t.category_id))) continue
    }
    if (accountId !== null && Number(t.account_id) !== accountId) continue
    if (startDay && day < startDay) continue
    if (endDay && day > endDay) continue

    if (keyword) {
      const matched =
        (t.note && String(t.note).toLowerCase().includes(keyword)) ||
        catNameById.get(Number(t.category_id))?.toLowerCase().includes(keyword) ||
        accNameById.get(Number(t.account_id))?.toLowerCase().includes(keyword) ||
        (t.amount != null && String(t.amount).includes(keywordRaw))
      if (!matched) continue
    }

    const amount = Math.abs(parseFloat(t.amount) || 0)
    if (!result[day]) result[day] = { income: 0, expense: 0 }
    if (t.type === 'income') result[day].income += amount
    else if (t.type === 'expense') result[day].expense += amount
  }

  Object.values(result).forEach(bucket => {
    bucket.income = round2(bucket.income)
    bucket.expense = round2(bucket.expense)
  })

  return result
}

// GET /transactions/count - 获取交易总数
export const countTransactions = async (params) => {
  return { count: databaseService.data.transactions?.length || 0 }
}

// GET /transactions
export const listTransactions = async (params) => {
  let sql = 'SELECT * FROM transactions'
  const queryParams = []
  const conditions = []
  
  // 只有当 type 不是 'all' 时才添加筛选
  if (params.type && params.type !== 'all') {
    conditions.push('type = ?')
    queryParams.push(params.type)
  }
  
  // 处理分类筛选逻辑
  // 历史导入时没匹配上分类的流水（统计页里的「未分类」就是它们）需要能单独筛出来
  if (params.category_id === 'uncategorized') {
    conditions.push('category_id IS NULL')
  } else if (params.parent_category_id && (!params.category_id || params.category_id === 'all')) {
    // 选择了一级分类，但二级分类为"全部"
    // 需要找到所有一级分类下的二级分类，然后筛选这些分类的交易
    const parentCategoryId = parseInt(params.parent_category_id)
    const subCategories = databaseService.data.categories?.filter(c => 
      c.parent_id === parentCategoryId
    ) || []
    
    if (subCategories.length > 0) {
      // 一级分类自己也可能直接挂着流水（例如「其他支出」有 647 笔就挂在它下面，不在任何二级分类里）。
      // 统计页把「一级自身的流水」也算进该一级分类，所以筛选时必须把它自己一起包含进来，
      // 否则统计页看得到金额、流水页却查不到（以前的坑）
      const subCategoryIds = subCategories.map(c => c.id).concat(parentCategoryId)
      // 使用 IN 查询
      conditions.push('category_id IN (' + subCategoryIds.map(() => '?').join(',') + ')')
      queryParams.push(...subCategoryIds)
    } else {
      // 没有二级分类，直接筛选一级分类本身的交易
      conditions.push('category_id = ?')
      queryParams.push(parentCategoryId)
    }
  } else if (params.category_id && params.category_id !== 'all') {
    // 选择了具体的二级分类
    conditions.push('category_id = ?')
    queryParams.push(parseInt(params.category_id))
  }
  
  if (params.account_id) {
    conditions.push('account_id = ?')
    queryParams.push(params.account_id)
  }
  
  if (params.start_date && params.end_date) {
    const nextDay = new Date(params.end_date)
    nextDay.setDate(nextDay.getDate() + 1)
    const pad = (n) => String(n).padStart(2, '0')
    const endInclusive = `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}`
    conditions.push("datetime BETWEEN ? AND ?")
    queryParams.push(params.start_date, endInclusive)
  } else {
    if (params.year && params.month && params.month !== 'all') {
      const yearMonth = `${params.year}-${String(params.month).padStart(2, '0')}`
      conditions.push("strftime('%Y-%m', datetime) = ?")
      queryParams.push(yearMonth)
    } else if (params.year) {
      conditions.push("strftime('%Y', datetime) = ?")
      queryParams.push(String(params.year))
    }
  }
  
  if (params.keyword) {
    conditions.push('(note LIKE ? OR category_name LIKE ? OR account_name LIKE ? OR CAST(amount AS TEXT) LIKE ?)')
    queryParams.push(`%${params.keyword}%`, `%${params.keyword}%`, `%${params.keyword}%`, `%${params.keyword}%`)
  }
  
  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ')
  }

  // 排序和分页不交给 SQL 引擎：需要把「今天之后的分期」挪到列表末尾（见 txOrder.js），
  // 引擎只认 ORDER BY datetime DESC/ASC，表达不了。这里把全部命中记录拿出来自己排，再切片
  const result = await databaseService.query(sql, queryParams)
  const allRows = result.values || []
  const sorted = sortTransactionsForList(allRows)

  const pageLimit = params.limit ? parseInt(params.limit) : undefined
  const pageOffset = params.offset !== undefined
    ? parseInt(params.offset)
    : (params.page ? (parseInt(params.page) - 1) * parseInt(params.limit || 100) : 0)
  const transactions = pageLimit ? sorted.slice(pageOffset, pageOffset + pageLimit) : sorted.slice(pageOffset)
  const filteredTotal = sorted.length
  
  if (transactions.length === 0 && (databaseService.data.transactions?.length || 0) > 0) {
    console.error('数据库有数据但查询返回空，可能是查询条件过滤了所有数据')
    console.error('请检查年份、月份筛选条件')
  }
  
  // 优化：使用 SQL 聚合查询计算统计，避免遍历所有数据
  const stats = {
    total_income: 0,
    total_expense: 0,
    balance: 0
  }
  
  try {
    // 边界条件 1: 数据量为 0 时直接返回
    const totalCount = databaseService.data.transactions?.length || 0
    if (totalCount === 0) {
      return {
        transactions: [],
        stats,
        dailyStats: {},
        pagination: { page: 1, limit: 100, total: 0, hasMore: false }
      }
    }
    
    // 使用 SQL 查询当前筛选条件下的统计
    let statsSql = 'SELECT type, SUM(amount) as total FROM transactions'
    const statsParams = []
    const statsConditions = []
    
    // 应用筛选条件
    if (params.type && params.type !== 'all') {
      statsConditions.push('type = ?')
      statsParams.push(params.type)
    }
    
    if (params.category_id === 'uncategorized') {
      statsConditions.push('category_id IS NULL')
    } else if (params.category_id && params.category_id !== 'all') {
      statsConditions.push('category_id = ?')
      statsParams.push(params.category_id)
    }
    
    if (params.parent_category_id && (!params.category_id || params.category_id === 'all')) {
      const parentCategoryId = parseInt(params.parent_category_id)
      const subCategories = databaseService.data.categories?.filter(c =>
        c.parent_id === parentCategoryId
      ) || []
      if (subCategories.length > 0) {
        // 同列表查询：一级分类自身的流水也要算进来
        const subCategoryIds = subCategories.map(c => c.id).concat(parentCategoryId)
        statsConditions.push('category_id IN (' + subCategoryIds.map(() => '?').join(',') + ')')
        statsParams.push(...subCategoryIds)
      } else {
        statsConditions.push('category_id = ?')
        statsParams.push(parentCategoryId)
      }
    }
    
    if (params.account_id) {
      statsConditions.push('account_id = ?')
      statsParams.push(params.account_id)
    }
    
    if (params.start_date && params.end_date) {
      const nextDay = new Date(params.end_date)
      nextDay.setDate(nextDay.getDate() + 1)
      const pad = (n) => String(n).padStart(2, '0')
      const endInclusive = `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}`
      statsConditions.push("datetime BETWEEN ? AND ?")
      statsParams.push(params.start_date, endInclusive)
    } else if (params.year && params.month && params.month !== 'all') {
      const yearMonth = `${params.year}-${String(params.month).padStart(2, '0')}`
      statsConditions.push("strftime('%Y-%m', datetime) = ?")
      statsParams.push(yearMonth)
    } else if (params.year) {
      statsConditions.push("strftime('%Y', datetime) = ?")
      statsParams.push(String(params.year))
    }
    
    if (params.keyword) {
      statsConditions.push('(note LIKE ? OR category_name LIKE ? OR account_name LIKE ? OR CAST(amount AS TEXT) LIKE ?)')
      statsParams.push(`%${params.keyword}%`, `%${params.keyword}%`, `%${params.keyword}%`, `%${params.keyword}%`)
    }
    
    if (statsConditions.length > 0) {
      statsSql += ' WHERE ' + statsConditions.join(' AND ')
    }
    
    statsSql += ' GROUP BY type'
    
    const statsResult = await databaseService.query(statsSql, statsParams)
    
    // 边界条件 2: 处理查询结果为空的情况
    if (statsResult.values && Array.isArray(statsResult.values) && statsResult.values.length > 0) {
      statsResult.values.forEach(row => {
        // 边界条件 3: 验证 row 数据有效性
        if (!row || typeof row.type !== 'string') {
          console.warn('无效的统计行数据:', row)
          return
        }
        
        const totalAmount = parseFloat(row.total)
        if (isNaN(totalAmount)) {
          console.warn('无效的金额数据:', row.total)
          return
        }
        
        if (row.type === 'income') {
          stats.total_income = Math.abs(totalAmount)
        } else if (row.type === 'expense') {
          stats.total_expense = Math.abs(totalAmount)
        }
      })
    }
    
    stats.balance = stats.total_income - stats.total_expense
  } catch (error) {
    console.error('统计计算失败:', error)
    // 边界条件 4: 错误时返回默认值，避免页面崩溃
  }
  
  
  return {
    transactions,
    stats,
    // 每个自然日的收支合计（不受分页影响），流水页日期分隔线用
    dailyStats: sumByDay(params),
    // 当前筛选条件下命中的总条数（分页前），便于判断是否还有下一页
    filteredTotal,
    total: databaseService.data.transactions?.length || 0
  }
}

// POST /transactions
export const createTransaction = async (data) => {
  const result = await databaseService.execute(
    `INSERT INTO transactions (type, amount, category_id, account_id, note, datetime, installment_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.type,
      data.amount,
      data.category_id,
      data.account_id,
      data.note || null,
      data.datetime,
      data.installment_id || null,
      new Date().toISOString(),
      new Date().toISOString()
    ]
  )
  return { id: result.insertId, ...data }
}

// PUT /transactions/:id
export const updateTransaction = async (id, data) => {
  
  await databaseService.execute(
    `UPDATE transactions SET type = ?, amount = ?, category_id = ?, account_id = ?, note = ?, datetime = ?, updated_at = ? WHERE id = ?`,
    [
      data.type,
      data.amount,
      data.category_id,
      data.account_id,
      data.note || null,
      data.datetime,
      new Date().toISOString(),
      id
    ]
  )
  
  return { id, ...data }
}

// DELETE /transactions/:id
export const deleteTransaction = async (id) => {
  await databaseService.execute('DELETE FROM transactions WHERE id = ?', [id])
  return { success: true }
}

// DELETE /clear-all - 清空所有交易数据
export const clearAll = async () => {
  // 完全重置数据
  databaseService.data.transactions = []
  databaseService.data.accounts = []
  databaseService.data.categories = []
  // 重新初始化默认数据
  await databaseService.initDefaultData()
  databaseService._recalcMaxIds()
  return { success: true, message: '所有数据已清空' }
}
