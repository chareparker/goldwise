/**
 * Mock API 请求 - 安卓版本使用本地数据库
 * 所有 API 调用都会被重定向到本地 SQLite 或 localStorage（Web 端）
 */

// 测试环境下使用 testDatabase，否则使用 localDatabase
let databaseService

async function initDatabaseService() {
  try {
    if (typeof window === 'undefined') {
      const { testDatabaseService } = await import('./testDatabase.js')
      databaseService = testDatabaseService
    } else {
      const { localDatabaseService } = await import('./localDatabase.js')
      databaseService = localDatabaseService
    }
  } catch (error) {
    console.error('[Request] 数据库服务加载失败，使用降级方案:', error.message)
    const { localDatabaseService } = await import('./localDatabase.js')
    databaseService = localDatabaseService
  }
}

// 数据库初始化标志
let isDbInitialized = false
let initPromise = null

const ensureDbInitialized = async () => {
  if (isDbInitialized) {
    return
  }
  
  if (initPromise) {
    await initPromise
    return
  }
  
  initPromise = (async () => {
    try {
      if (!databaseService) {
        await initDatabaseService()
      }
      await databaseService.init()
      isDbInitialized = true
      console.log('数据库初始化完成（Web 模式）')
    } catch (error) {
      console.error('数据库初始化失败:', error)
      throw error
    } finally {
      initPromise = null
    }
  })()
  
  await initPromise
}

// API 方法映射
const apiHandlers = {
  // GET /categories
  '/categories': async (params) => {
    const result = await databaseService.query('SELECT * FROM categories ORDER BY sort_order, id')
    return result.values || []
  },
  
  // GET /settings
  '/settings': async (params) => {
    // 从 localStorage 获取设置
    const stored = localStorage.getItem('goldwise_settings')
    if (stored) {
      return JSON.parse(stored)
    }
    return { billing_cycle_start: 1 } // 默认自然月
  },
  
  // PUT /settings
  '/settings:put': async (data) => {
    localStorage.setItem('goldwise_settings', JSON.stringify(data))
    return data
  },
  
  // GET /accounts
  '/accounts': async (params) => {
    const result = await databaseService.query('SELECT * FROM accounts ORDER BY sort_order, id')
    return result.values || []
  },
  
  // POST /accounts
  '/accounts:post': async (data) => {
    const allAccounts = databaseService.data.accounts || []
    const maxSort = allAccounts.reduce((max, a) => Math.max(max, a.sort_order || 0), 0)
    const nextSort = maxSort + 1
    const result = await databaseService.execute(
      `INSERT INTO accounts (name, type, balance, icon, custom_icon, billing_cycle_start, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name,
        data.type,
        data.balance || 0,
        data.icon || 'cash',
        data.custom_icon || '',
        data.billing_cycle_start || 1,
        nextSort
      ]
    )
    return { id: result.insertId, ...data }
  },
  
  // PUT /accounts/:id
  '/accounts:put': async (id, data) => {
    const result = await databaseService.execute(
      `UPDATE accounts SET name = ?, type = ?, balance = ?, icon = ?, custom_icon = ?, billing_cycle_start = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      [
        data.name,
        data.type,
        data.balance,
        data.icon,
        data.custom_icon || '',
        data.billing_cycle_start,
        data.sort_order,
        new Date().toISOString(),
        id
      ]
    )
    
    return { id, ...data }
  },
  
  // DELETE /accounts/:id
  '/accounts:delete': async (id) => {
    console.log('=== 执行 DELETE accounts ===')
    console.log('删除 ID:', id)
    console.log('删除前账户数:', databaseService.data.accounts?.length || 0)
    console.log('所有账户:', databaseService.data.accounts?.map(a => ({ id: a.id, name: a.name })))
    
    const result = await databaseService.execute('DELETE FROM accounts WHERE id = ?', [id])
    
    console.log('DELETE 执行结果:', result)
    console.log('删除后账户数:', databaseService.data.accounts?.length || 0)
    console.log('删除后账户:', databaseService.data.accounts?.map(a => ({ id: a.id, name: a.name })))
    
    return { success: true }
  },
  
  // GET /transactions/count - 获取交易总数
  '/transactions/count': async (params) => {
    return { count: databaseService.data.transactions?.length || 0 }
  },
  
  // GET /transactions
  '/transactions': async (params) => {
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
        console.log('一级分类筛选，包含自身及二级分类 IDs:', subCategoryIds)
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
    
    sql += ' ORDER BY datetime DESC'
    
    if (params.limit) {
      sql += ' LIMIT ?'
      queryParams.push(parseInt(params.limit))
    }
    
    if (params.offset || params.page) {
      const offset = params.offset !== undefined ? parseInt(params.offset) : (parseInt(params.page) - 1) * parseInt(params.limit || 100)
      sql += ' OFFSET ?'
      queryParams.push(offset)
    }
    
    console.log('=== request.js 查询 ===')
    console.log('SQL:', sql)
    console.log('参数:', queryParams)
    console.log('原始 params:', params)
    
    const result = await databaseService.query(sql, queryParams)
    const transactions = result.values || []
    console.log('GET /transactions - 查询结果:', transactions.length, '条')
    console.log('GET /transactions - 数据库总交易数:', databaseService.data.transactions?.length || 0)
    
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
        console.log('GET /transactions - 无数据，跳过统计计算')
        return {
          transactions: [],
          stats,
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
      
      console.log('GET /transactions - 统计 SQL:', statsSql, statsParams)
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
      } else {
        console.log('GET /transactions - 统计查询无结果，使用默认值')
      }
      
      stats.balance = stats.total_income - stats.total_expense
    } catch (error) {
      console.error('统计计算失败:', error)
      // 边界条件 4: 错误时返回默认值，避免页面崩溃
      console.log('GET /transactions - 统计失败，返回默认值')
    }
    
    console.log('GET /transactions - 统计:', stats)
    
    return {
      transactions,
      stats,
      total: databaseService.data.transactions?.length || 0
    }
  },
  
  // POST /transactions
  '/transactions:post': async (data) => {
    console.log('POST /transactions - 准备插入数据:', data)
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
    console.log('POST /transactions - 插入结果:', result)
    console.log('POST /transactions - 当前交易总数:', databaseService.data.transactions?.length || 0)
    return { id: result.insertId, ...data }
  },
  
  // PUT /transactions/:id
  '/transactions:put': async (id, data) => {
    console.log('=== PUT /transactions ===')
    console.log('交易 ID:', id)
    console.log('更新数据:', data)
    
    const result = await databaseService.execute(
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
    console.log('数据库更新结果:', result)
    
    return { id, ...data }
  },
  
  // DELETE /transactions/:id
  '/transactions:delete': async (id) => {
    await databaseService.execute('DELETE FROM transactions WHERE id = ?', [id])
    return { success: true }
  },
  
  // DELETE /clear-all - 清空所有交易数据
  '/clear-all:delete': async () => {
    // 完全重置数据
    databaseService.data.transactions = []
    databaseService.data.accounts = []
    databaseService.data.categories = []
    // 重新初始化默认数据
    await databaseService.initDefaultData()
    databaseService._recalcMaxIds()
    console.log('所有数据已清空并重新初始化')
    return { success: true, message: '所有数据已清空' }
  },
  
  // POST /categories - 添加新分类
  '/categories:post': async (data) => {
    const allCategories = databaseService.data.categories || []
    const maxSort = allCategories.reduce((max, c) => Math.max(max, c.sort_order || 0), 0)
    const nextSort = maxSort + 1
    const result = await databaseService.execute(
      `INSERT INTO categories (name, type, parent_id, icon, custom_icon, color, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name,
        data.type,
        data.parent_id,
        data.icon || '',
        data.custom_icon || '',
        data.color || '#666666',
        data.sort_order || nextSort,
        new Date().toISOString(),
        new Date().toISOString()
      ]
    )
    return { id: result.insertId, ...data }
  },
  
  // PUT /categories/:id - 更新分类
  '/categories:put': async (id, data) => {
    // 确保 id 是有效数字（处理字符串 ID 和无效值）
    let numericId;
    if (typeof id === 'number' && !isNaN(id)) {
      numericId = id;
    } else if (typeof id === 'string' && /^\d+$/.test(id)) {
      numericId = parseInt(id);
    } else {
      console.error('无效的分类 ID:', id);
      throw new Error(`无效的分类 ID: ${id}`);
    }
    
    await databaseService.execute(
      `UPDATE categories SET name = ?, type = ?, parent_id = ?, icon = ?, custom_icon = ?, color = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      [
        data.name,
        data.type,
        data.parent_id,
        data.icon || '',
        data.custom_icon || '',
        data.color,
        data.sort_order,
        new Date().toISOString(),
        numericId
      ]
    )
    return { id: numericId, ...data }
  },
  
  // DELETE /categories/:id - 删除分类
  '/categories:delete': async (id) => {
    await databaseService.execute('DELETE FROM categories WHERE id = ?', [id])
    return { success: true }
  },
  
  // POST /categories/reset - 重置分类数据
  '/categories/reset:post': async () => {
    // 重置为默认分类
    await databaseService.initDefaultData()
    console.log('分类数据已重置')
    return { success: true, message: '分类数据已重置' }
  },
  
  // POST /categories/:id/move - 移动分类（排序）
  '/categories/move:post': async (data) => {
    const { id, direction } = data
    const type = data.type
    
    // 获取同类型的所有父分类（只筛选 parent_id IS NULL）
    const result = await databaseService.query(
      'SELECT * FROM categories WHERE type = ? AND parent_id IS NULL ORDER BY sort_order ASC',
      [type]
    )
    const categories = result.values || []
    
    if (categories.length <= 1) {
      return { message: '无需移动' }
    }
    
    const index = categories.findIndex(c => c.id === parseInt(id))
    
    if (index === -1) {
      throw new Error('分类未找到')
    }
    
    let newIndex = index
    
    switch (direction) {
      case 'up':
        newIndex = Math.max(0, index - 1)
        break
      case 'down':
        newIndex = Math.min(categories.length - 1, index + 1)
        break
      case 'top':
        newIndex = 0
        break
      case 'bottom':
        newIndex = categories.length - 1
        break
      default:
        throw new Error('无效的移动方向')
    }
    
    if (newIndex === index) {
      return { message: '无需移动' }
    }
    
    // 保存要更新的值（在修改数组之前）
    const sortOrderForIndex = categories[newIndex].sort_order
    const sortOrderForNewIndex = categories[index].sort_order
    const idForIndex = categories[index].id
    const idForNewIndex = categories[newIndex].id
    
    // 交换排序值（仅用于内存中的数组排序，不实际更新数据库）
    const temp = categories[index].sort_order
    categories[index].sort_order = categories[newIndex].sort_order
    categories[newIndex].sort_order = temp
    
    // 更新数据库：使用保存的值
    await databaseService.execute(
      'UPDATE categories SET sort_order = ? WHERE id = ?',
      [sortOrderForIndex, idForIndex]
    )
    
    await databaseService.execute(
      'UPDATE categories SET sort_order = ? WHERE id = ?',
      [sortOrderForNewIndex, idForNewIndex]
    )
    
    console.log(`分类移动成功：${categories[index].name} (${index} -> ${newIndex})`)
    return { message: '排序更新成功' }
  },
  
  // POST /categories/child/:id/move - 移动子分类（排序）
  '/categories/child/move:post': async (data) => {
    const { id, direction, parent_id } = data
    
    console.log('移动子分类请求:', { id, direction, parent_id })
    
    // 获取同父级的所有子分类
    const result = await databaseService.query(
      'SELECT * FROM categories WHERE parent_id = ? ORDER BY sort_order ASC',
      [parent_id]
    )
    const categories = result.values || []
    
    console.log('获取到的子分类列表:', categories)
    
    if (categories.length <= 1) {
      console.log('只有一个子分类，无需移动')
      return { message: '无需移动' }
    }
    
    const index = categories.findIndex(c => c.id === parseInt(id))
    console.log('当前分类索引:', index, '分类名称:', categories[index]?.name)
    
    if (index === -1) {
      throw new Error('分类未找到')
    }
    
    let newIndex = index
    
    switch (direction) {
      case 'up':
        newIndex = Math.max(0, index - 1)
        break
      case 'down':
        newIndex = Math.min(categories.length - 1, index + 1)
        break
      case 'top':
        newIndex = 0
        break
      case 'bottom':
        newIndex = categories.length - 1
        break
      default:
        throw new Error('无效的移动方向')
    }
    
    if (newIndex === index) {
      console.log('目标位置相同，无需移动')
      return { message: '无需移动' }
    }
    
    console.log('移动子分类:', categories[index].name, '从索引', index, '到', newIndex)
    console.log('交换前 sort_order:', categories[index].sort_order, categories[newIndex].sort_order)
    
    // 保存要更新的值（在修改数组之前）
    const sortOrderForIndex = categories[newIndex].sort_order
    const sortOrderForNewIndex = categories[index].sort_order
    const idForIndex = categories[index].id
    const idForNewIndex = categories[newIndex].id
    
    // 交换排序值（仅用于内存中的数组排序，不实际更新数据库）
    const temp = categories[index].sort_order
    categories[index].sort_order = categories[newIndex].sort_order
    categories[newIndex].sort_order = temp
    
    console.log('交换后 sort_order:', categories[index].sort_order, categories[newIndex].sort_order)
    console.log('准备更新数据库:', { id1: idForIndex, sort1: sortOrderForIndex, id2: idForNewIndex, sort2: sortOrderForNewIndex })
    
    // 更新数据库：使用保存的值
    await databaseService.execute(
      'UPDATE categories SET sort_order = ? WHERE id = ?',
      [sortOrderForIndex, idForIndex]
    )
    console.log('已更新子分类 1:', idForIndex, 'sort_order ->', sortOrderForIndex)
    
    await databaseService.execute(
      'UPDATE categories SET sort_order = ? WHERE id = ?',
      [sortOrderForNewIndex, idForNewIndex]
    )
    console.log('已更新子分类 2:', idForNewIndex, 'sort_order ->', sortOrderForNewIndex)
    
    console.log(`子分类移动成功：${categories[index].name} (${index} -> ${newIndex})`)
    return { message: '排序更新成功' }
  },
  
  // GET /statistics
  '/statistics': async (params) => {
    console.log('=== 统计 API 收到参数 ===', params)
    
    // 构建时间筛选条件
    let timeFilter = ''
    let timeParams = []
    
    // 优先使用日期范围（支持自定义记账周期）
    if (params.start_date && params.end_date) {
      const nextDay = new Date(params.end_date)
      nextDay.setDate(nextDay.getDate() + 1)
      const pad = (n) => String(n).padStart(2, '0')
      const endInclusive = `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}`
      timeFilter = "WHERE datetime BETWEEN ? AND ?"
      timeParams = [params.start_date, endInclusive]
      console.log('筛选条件：日期范围', params.start_date, '~', params.end_date)
    } else if (params.year) {
      if (params.month && params.month !== 'all') {
        const yearMonth = `${params.year}-${String(params.month).padStart(2, '0')}`
        timeFilter = "WHERE strftime('%Y-%m', datetime) = ?"
        timeParams = [yearMonth]
        console.log('筛选条件：月份', yearMonth)
      } else {
        timeFilter = "WHERE strftime('%Y', datetime) = ?"
        timeParams = [String(params.year)]
        console.log('筛选条件：年份', params.year)
      }
    } else {
      const now = new Date()
      const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      timeFilter = "WHERE strftime('%Y-%m', datetime) = ?"
      timeParams = [yearMonth]
      console.log('默认筛选条件：当前月份', yearMonth)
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
    console.log('支出分类 SQL:', categorySql)
    console.log('支出分类 SQL 参数:', expenseParams)
    const expenseResult = await databaseService.query(categorySql, expenseParams)
    
    // 收入分类
    const incomeParams = [...timeParams, 'income']
    console.log('收入分类 SQL 参数:', incomeParams)
    const incomeResult = await databaseService.query(categorySql, incomeParams)
    
    console.log('分类统计 - 支出:', expenseResult.values?.length || 0, '条')
    console.log('分类统计 - 收入:', incomeResult.values?.length || 0, '条')
    console.log('分类统计 - 支出详情:', expenseResult.values)
    console.log('分类统计 - 收入详情:', incomeResult.values)
    
    // 账户统计
    const accountSql = 'SELECT * FROM accounts ORDER BY sort_order, id'
    const accounts = await databaseService.query(accountSql)
    
    // 月度趋势统计 - 根据筛选条件动态调整（至少覆盖 12 个月）
    let monthlyTrendSql
    let monthlyTrendParams = []
    // 趋势图的月份窗口，用于把没有数据的月份补成 0，避免只画出有数据的两个点
    let trendWindowStart = null
    let trendWindowEnd = null
    
    if (params.start_date && params.end_date) {
      // 月度趋势至少展示 1 年：筛选范围不足一年时补足到 12 个月，
      // 范围更大时按范围展示（前端用 dataZoom 让用户自己缩放查看）
      const pad2 = (n) => String(n).padStart(2, '0')
      const [startYear, startMonth] = String(params.start_date).slice(0, 7).split('-').map(Number)
      const [endYear, endMonth] = String(params.end_date).slice(0, 7).split('-').map(Number)
      const span = Math.max(12, (endYear - startYear) * 12 + (endMonth - startMonth) + 1)
      const winStart = new Date(endYear, endMonth - 1 - (span - 1), 1)
      const winStartStr = `${winStart.getFullYear()}-${pad2(winStart.getMonth() + 1)}`
      const winEndStr = `${endYear}-${pad2(endMonth)}`
      monthlyTrendSql = `
        SELECT 
          strftime('%Y', datetime) as year,
          strftime('%m', datetime) as month,
          type,
          SUM(amount) as total
        FROM transactions
        WHERE strftime('%Y-%m', datetime) >= ?
          AND strftime('%Y-%m', datetime) <= ?
        GROUP BY strftime('%Y', datetime), strftime('%m', datetime), type
        ORDER BY year ASC, month ASC
      `
      monthlyTrendParams = [winStartStr, winEndStr]
      trendWindowStart = winStartStr
      trendWindowEnd = winEndStr
    } else if (params.year && params.month && params.month !== 'all') {
      // 如果指定了具体月份，根据规则计算日期范围
      const targetYear = parseInt(params.year)
      const targetMonth = parseInt(params.month)
      const targetDate = new Date(targetYear, targetMonth - 1, 1)
      const today = new Date()
      const currentYear = today.getFullYear()
      const currentMonth = today.getMonth() + 1
      
      let startDate, endDate
      
      // 判断是否是当前月或未来月
      const isCurrentOrFuture = targetYear > currentYear || 
        (targetYear === currentYear && targetMonth >= currentMonth)
      
      if (isCurrentOrFuture) {
        // 当前月或未来月：往前推 12 个月（共 13 个月）
        // 例如：2026-04，则显示 2025-04 到 2026-04
        endDate = new Date(targetYear, targetMonth - 1, 1)
        startDate = new Date(targetYear, targetMonth - 13, 1)
      } else {
        // 过去的月：前后各 6 个月，居中显示
        // 例如：2025-08，则显示 2025-02 到 2026-02
        startDate = new Date(targetYear, targetMonth - 7, 1)
        endDate = new Date(targetYear, targetMonth + 5, 1)
        
        // 检查未来是否不足 6 个月
        const futureMonths = (currentYear - targetYear) * 12 + (currentMonth - targetMonth)
        if (futureMonths < 6) {
          // 未来不足 6 个月，往前补足
          // 例如：当前是 2026-04，查询 2026-01，则未来只有 4 个月（1-4 月）
          // 需要往前再推 2 个月，显示 2025-11 到 2026-04
          const additionalMonths = 6 - futureMonths
          startDate = new Date(targetYear, targetMonth - 7 - additionalMonths, 1)
          endDate = new Date(currentYear, currentMonth - 1, 1)
        }
      }
      
      // 使用本地时间格式，避免时区问题
      const startDateStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}`
      const endDateStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`
      
      console.log('月度趋势日期范围:', startDateStr, '至', endDateStr)
      console.log('startDate:', startDate, 'endDate:', endDate)
      console.log('startDateStr:', startDateStr, 'endDateStr:', endDateStr)
      
      monthlyTrendSql = `
        SELECT 
          strftime('%Y', datetime) as year,
          strftime('%m', datetime) as month,
          type,
          SUM(amount) as total
        FROM transactions
        WHERE strftime('%Y-%m', datetime) >= ?
          AND strftime('%Y-%m', datetime) <= ?
        GROUP BY strftime('%Y', datetime), strftime('%m', datetime), type
        ORDER BY year ASC, month ASC
      `
      monthlyTrendParams = [startDateStr, endDateStr]
      trendWindowStart = startDateStr
      trendWindowEnd = endDateStr
    } else if (params.year) {
      // 如果只指定了年份，显示该年份的月度数据
      monthlyTrendSql = `
        SELECT 
          strftime('%Y', datetime) as year,
          strftime('%m', datetime) as month,
          type,
          SUM(amount) as total
        FROM transactions
        WHERE strftime('%Y', datetime) = ?
        GROUP BY strftime('%Y', datetime), strftime('%m', datetime), type
        ORDER BY month ASC
      `
      monthlyTrendParams = [String(params.year)]
      trendWindowStart = `${params.year}-01`
      trendWindowEnd = `${params.year}-12`
    } else {
      // 没有筛选条件，显示最近 12 个月
      const pad = (n) => String(n).padStart(2, '0')
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth() - 11, 1)
      monthlyTrendSql = `
        SELECT 
          strftime('%Y', datetime) as year,
          strftime('%m', datetime) as month,
          type,
          SUM(amount) as total
        FROM transactions
        GROUP BY strftime('%Y', datetime), strftime('%m', datetime), type
        ORDER BY year DESC, month DESC
        LIMIT 12
      `
      monthlyTrendParams = []
      trendWindowStart = `${start.getFullYear()}-${pad(start.getMonth() + 1)}`
      trendWindowEnd = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
    }
    
    console.log('月度趋势 SQL:', monthlyTrendSql)
    console.log('月度趋势参数:', monthlyTrendParams)
    const monthlyTrendResult = await databaseService.query(monthlyTrendSql, monthlyTrendParams)
    const monthlyTrend = monthlyTrendResult.values || []
    
    // 按月份分组
    const monthlyData = {}
    monthlyTrend.forEach(item => {
      const key = `${item.year}-${String(item.month).padStart(2, '0')}`
      if (!monthlyData[key]) {
        monthlyData[key] = { month: key, income: 0, expense: 0 }
      }
      if (item.type === 'income') {
        monthlyData[key].income = Math.abs(parseFloat(item.total) || 0)
      } else {
        monthlyData[key].expense = Math.abs(parseFloat(item.total) || 0)
      }
    })
    
    // 补齐窗口内没有流水的月份（金额为 0），否则折线图只会画出有数据的点
    if (trendWindowStart && trendWindowEnd) {
      const pad = (n) => String(n).padStart(2, '0')
      const cursor = new Date(Number(trendWindowStart.slice(0, 4)), Number(trendWindowStart.slice(5, 7)) - 1, 1)
      const last = new Date(Number(trendWindowEnd.slice(0, 4)), Number(trendWindowEnd.slice(5, 7)) - 1, 1)
      while (cursor.getTime() <= last.getTime()) {
        const key = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`
        if (!monthlyData[key]) {
          monthlyData[key] = { month: key, income: 0, expense: 0 }
        }
        cursor.setMonth(cursor.getMonth() + 1)
      }
    }
    
    // 计算每个月的结余
    Object.values(monthlyData).forEach(item => {
      item.balance = item.income - item.expense
    })
    
    // 转换为数组并按月份排序
    const monthlyTrendArray = Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month))
    
    console.log('月度趋势数据:', monthlyTrendArray)
    
    // 计算财务概览 - 根据筛选条件过滤
    let filteredTransactions = databaseService.data.transactions || []
    
    if (params.start_date && params.end_date) {
      const endNext = new Date(params.end_date)
      endNext.setDate(endNext.getDate() + 1)
      const pad = (n) => String(n).padStart(2, '0')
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
    
    console.log('财务概览筛选后交易数:', filteredTransactions.length)
    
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
    
    console.log('财务概览:', overview)
    
    // 合并支出和收入分类为 categories 数组，供前端使用
    const allCategories = [...(expenseResult.values || []), ...(incomeResult.values || [])]
    console.log('合并后的分类数据:', allCategories)
    
    return {
      expense: expenseResult.values || [],
      income: incomeResult.values || [],
      categories: allCategories,
      accounts: accounts.values || [],
      monthlyTrend: monthlyTrendArray,
      overview: overview
    }
  },
  
  // 预算功能待实现
  
  // POST /import/parse - 解析导入文件
  '/import/parse:post': async (formData) => {
    const file = formData.get('file')
    if (!file) {
      throw new Error('未选择文件')
    }
    
    console.log('解析文件:', file.name)
    console.log('文件类型:', file.type)
    console.log('文件大小:', file.size, 'bytes')
    
    // 读取文件内容
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      
      reader.onload = async (event) => {
        try {
          const content = event.target.result
          console.log('文件内容预览:', content.substring(0, 500))
          
          // 根据文件类型解析
          if (file.name.endsWith('.csv')) {
            // CSV 文件解析
            const lines = content.split('\n').filter(line => line.trim())
            const headers = lines[0].split(',').map(h => h.trim())
            console.log('CSV 表头:', headers)
            
            const records = []
            
            // 检测 CSV 格式
            const isEnglishFormat = headers.includes('Time') || headers.includes('Type')
            
            for (let i = 1; i < lines.length; i++) {
              const line = lines[i].trim()
              if (!line) continue
              
              const values = line.split(',').map(v => v.trim())
              
              let record
              
              if (isEnglishFormat) {
                // 英文格式：Time,Category,Type,Amount,Merchant,Project,Remark
                const timeIndex = headers.indexOf('Time')
                const categoryIndex = headers.indexOf('Category')
                const typeIndex = headers.indexOf('Type')
                const amountIndex = headers.indexOf('Amount')
                const remarkIndex = headers.indexOf('Remark')
                
                if (timeIndex === -1 || typeIndex === -1 || amountIndex === -1) {
                  continue
                }
                
                const typeValue = values[typeIndex] || ''
                
                // 判断类型：(支) -> expense, (收) -> income
                // 注意：要先检查原始值是否包含'支'，再转小写检查expense
                const isExpense = typeValue.includes('支') || 
                                  typeValue === '(支)' ||
                                  typeValue.toLowerCase().includes('expense')
                
                record = {
                  date: values[timeIndex] || new Date().toISOString().split('T')[0],
                  type: isExpense ? 'expense' : 'income',
                  category: values[categoryIndex] || null,
                  account: '现金', // 默认账户
                  amount: parseFloat(values[amountIndex]) || 0,
                  note: values[remarkIndex] || '',
                  normalizedType: isExpense ? 'expense' : 'income'
                }
              } else {
                // 中文格式：日期，类型，分类，账户，金额，备注
                if (values.length < 4) continue
                
                record = {
                  date: values[0] || new Date().toISOString().split('T')[0],
                  type: values[1] === '支出' ? 'expense' : values[1] === '收入' ? 'income' : 'expense',
                  category: values[2] || '其他支出',
                  account: values[3] || '现金',
                  amount: parseFloat(values[4]) || 0,
                  note: values[5] || '',
                  normalizedType: values[1] === '支出' ? 'expense' : values[1] === '收入' ? 'income' : 'expense'
                }
              }
              
              records.push(record)
            }
            
            console.log('解析 CSV 记录数:', records.length)
            resolve(records)
          } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
            // Excel 文件 - 需要 xlsx 库
            console.warn('Excel 文件解析需要 xlsx 库支持')
            reject(new Error('Excel 文件解析暂不支持，请使用 CSV 格式'))
          } else {
            reject(new Error('不支持的文件格式，请使用 CSV 文件'))
          }
        } catch (error) {
          console.error('文件解析失败:', error)
          reject(error)
        }
      }
      
      reader.onerror = () => {
        reject(new Error('文件读取失败'))
      }
      
      reader.readAsText(file)
    })
  }
}

// Request 类
class MockRequest {
  constructor() {
    this._backupBatch = false;
  }

  async get(url, config = {}) {
    // 确保数据库已初始化
    await ensureDbInitialized()
    
    const params = config.params || {}
    const handlerKey = url
    
    if (apiHandlers[handlerKey]) {
      try {
        return await apiHandlers[handlerKey](params)
      } catch (error) {
        console.error(`API Error [GET ${url}]:`, error)
        throw error
      }
    }
    
    console.warn(`Mock API: No handler for GET ${url}`)
    return { data: [] }
  }

  async post(url, data) {
    // 确保数据库已初始化
    await ensureDbInitialized()
    
    // 处理动态路径，如 /categories/123/move -> /categories/move
    let handlerKey = `${url}:post`
    
    // 特殊处理 /categories/:id/move
    if (url.match(/^\/categories\/\d+\/move$/)) {
      handlerKey = '/categories/move:post'
      // 从 URL 中提取 id
      const id = parseInt(url.split('/')[2])
      // 将 id 添加到 data 中
      data = { ...data, id }
    }
    // 特殊处理 /categories/child/:id/move
    else if (url.match(/^\/categories\/child\/\d+\/move$/)) {
      handlerKey = '/categories/child/move:post'
      const id = parseInt(url.split('/')[3])
      data = { ...data, id }
    }
    
    if (apiHandlers[handlerKey]) {
      try {
        const result = await apiHandlers[handlerKey](data)
        // 数据变化时触发自动备份（排除 clear-all）
        if (url !== '/clear-all') {
          this.triggerAutoBackup()
        }
        return result
      } catch (error) {
        console.error(`API Error [POST ${url}]:`, error)
        throw error
      }
    }
    
    console.warn(`Mock API: No handler for POST ${url}`)
    return { data: {} }
  }
  
  async put(url, data) {
    // 确保数据库已初始化
    await ensureDbInitialized()
    
    const urlParts = url.split('/')
    const rawId = urlParts.length > 2 ? urlParts[urlParts.length - 1] : ''
    const id = rawId && /^\d+$/.test(rawId) ? parseInt(rawId) : rawId || null
    const baseUrl = id ? urlParts.slice(0, -1).join('/') : url
    
    const handlerKey = `${baseUrl}:put`
    
    if (apiHandlers[handlerKey]) {
      try {
        const result = await apiHandlers[handlerKey](id, data)
        // 数据变化时触发自动备份
        this.triggerAutoBackup()
        return result
      } catch (error) {
        console.error(`API Error [PUT ${url}]:`, error)
        throw error
      }
    }
    
    console.warn(`Mock API: No handler for PUT ${url}`)
    return {}
  }
  
  async delete(url, id) {
    console.log('=== request.js DELETE ===')
    console.log('URL:', url)
    console.log('ID:', id)
    
    // 支持多种调用方式：
    // 1. delete('/accounts:delete', id) -> handlerKey = '/accounts:delete'
    // 2. delete('/accounts/5') -> 提取 ID，查找 /accounts:delete
    // 3. delete('/categories/123') -> 提取 ID，查找 /categories:delete
    let handlerKey
    let param
    
    if (id !== undefined) {
      handlerKey = url
      param = id
      console.log('方式 1: handlerKey =', handlerKey, ', param =', param)
    } else if (url.includes('/:')) {
      handlerKey = `${url}:delete`
      param = undefined
      console.log('方式 2: handlerKey =', handlerKey)
    } else if (apiHandlers[url + ':delete']) {
      handlerKey = url + ':delete'
      param = undefined
      console.log('方式 3: 直接匹配 handlerKey =', handlerKey)
    } else {
      const urlParts = url.split('/')
      const lastPart = urlParts[urlParts.length - 1]
      
      param = /^\d+$/.test(lastPart) ? parseInt(lastPart) : lastPart
      const baseUrl = urlParts.slice(0, -1).join('/')
      handlerKey = `${baseUrl}:delete`
      console.log('方式 4: handlerKey =', handlerKey, ', param =', param)
    }
    
    console.log('查找 handler:', handlerKey)
    console.log('handler 存在:', !!apiHandlers[handlerKey])
    
    if (apiHandlers[handlerKey]) {
      try {
        console.log('执行 handler:', handlerKey, ', 参数:', param)
        const result = param !== undefined 
          ? await apiHandlers[handlerKey](param)
          : await apiHandlers[handlerKey]()
        console.log('handler 返回:', result)
        // 数据变化时触发自动备份（跳过清空/重置操作，避免覆盖有效备份）
        const skipBackupUrls = ['/clear-all', '/reset-database']
        if (!skipBackupUrls.some(u => url.includes(u))) {
          this.triggerAutoBackup()
        }
        return result
      } catch (error) {
        console.error(`API Error [DELETE ${url}]:`, error)
        throw error
      }
    }
    
    console.warn(`Mock API: No handler for DELETE ${url}, handlerKey: ${handlerKey}`)
    return {}
  }
  
  // 触发自动备份
  triggerAutoBackup() {
    if (this._backupBatch) {
      return;
    }
    setTimeout(async () => {
      try {
        const { backupService } = await import('./backup')
        const isNative = typeof window !== 'undefined' &&
          typeof window.Capacitor !== 'undefined' &&
          window.Capacitor.isNativePlatform()
        if (isNative) {
          await backupService.exportDatabase()
          console.log('自动备份成功')
        }
      } catch (error) {
        console.error('自动备份失败:', error)
      }
    }, 1000)
  }

  // 批量操作：开始批量模式，暂停逐条 save 和自动备份
  // 注意：databaseService 是异步懒加载的，必须先 await 初始化，否则首次调用时为 undefined
  async beginBatch() {
    this._backupBatch = true;
    await ensureDbInitialized()
    if (databaseService && databaseService.beginBatch) {
      databaseService.beginBatch()
    }
  }

  // 批量操作：结束批量模式，一次性 save + 备份
  async endBatch() {
    this._backupBatch = false;
    await ensureDbInitialized()
    if (databaseService && databaseService.endBatch) {
      await databaseService.endBatch()
    }
    this.triggerAutoBackup()
  }

  async flushBatch() {
    await ensureDbInitialized()
    if (databaseService && databaseService.flushBatch) {
      await databaseService.flushBatch()
    }
  }
}

// 导出单例
export const request = new MockRequest()
export default request
