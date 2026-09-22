/**
 * 测试用内存数据库服务
 * 用于 Node.js 环境下的测试
 * 不依赖浏览器或移动端 API
 */

class TestDatabaseService {
  constructor() {
    this.initialized = false
    this.data = {
      categories: [],
      accounts: [],
      transactions: [],
      budgets: [],
      settings: []
    }
  }

  async init() {
    if (this.initialized) {
      return
    }

    // 初始化默认数据
    await this.initDefaultData()
    this.initialized = true
    console.log('测试数据库初始化完成')
  }

  async initDefaultData() {
    // 检查是否已有数据
    if (this.data.categories.length > 0) {
      return
    }

    // 插入默认分类
    const defaultCategories = [
      // 收入分类
      { id: 1, name: '工资', type: 'income', parent_id: null, icon: 'wallet', color: '#4caf50', sort_order: 0 },
      { id: 2, name: '奖金', type: 'income', parent_id: null, icon: 'gift', color: '#8bc34a', sort_order: 1 },
      { id: 3, name: '投资收益', type: 'income', parent_id: null, icon: 'trending-up', color: '#00bcd4', sort_order: 2 },
      { id: 4, name: '其他收入', type: 'income', parent_id: null, icon: 'attach_money', color: '#009688', sort_order: 3 },
      
      // 支出分类
      { id: 5, name: '餐饮', type: 'expense', parent_id: null, icon: 'restaurant', color: '#ff5722', sort_order: 4 },
      { id: 6, name: '早餐', type: 'expense', parent_id: 5, icon: 'free_breakfast', color: '#ff9800', sort_order: 0 },
      { id: 7, name: '午餐', type: 'expense', parent_id: 5, icon: 'lunch_dining', color: '#ff5722', sort_order: 1 },
      { id: 8, name: '晚餐', type: 'expense', parent_id: 5, icon: 'dinner_dining', color: '#f44336', sort_order: 2 },
      { id: 9, name: '零食', type: 'expense', parent_id: 5, icon: 'cookie', color: '#ff7043', sort_order: 3 },
      
      { id: 10, name: '交通', type: 'expense', parent_id: null, icon: 'directions_car', color: '#2196f3', sort_order: 5 },
      { id: 11, name: '公交地铁', type: 'expense', parent_id: 10, icon: 'directions_bus', color: '#64b5f6', sort_order: 0 },
      { id: 12, name: '打车', type: 'expense', parent_id: 10, icon: 'local_taxi', color: '#42a5f5', sort_order: 1 },
      { id: 13, name: '加油', type: 'expense', parent_id: 10, icon: 'local_gas_station', color: '#1e88e5', sort_order: 2 },
      
      { id: 14, name: '购物', type: 'expense', parent_id: null, icon: 'shopping_cart', color: '#e91e63', sort_order: 6 },
      { id: 15, name: '居住', type: 'expense', parent_id: null, icon: 'home', color: '#9c27b0', sort_order: 7 },
      { id: 16, name: '娱乐', type: 'expense', parent_id: null, icon: 'theater_comedy', color: '#ff9800', sort_order: 8 },
      { id: 17, name: '医疗', type: 'expense', parent_id: null, icon: 'local_hospital', color: '#f44336', sort_order: 9 },
      { id: 18, name: '教育', type: 'expense', parent_id: null, icon: 'school', color: '#3f51b5', sort_order: 10 },
      { id: 19, name: '其他支出', type: 'expense', parent_id: null, icon: 'more_horiz', color: '#757575', sort_order: 11 },
    ]

    this.data.categories = defaultCategories

    // 插入默认账户
    const defaultAccounts = [
      { id: 1, name: '现金', type: 'cash', balance: 0, color: '#4caf50', icon: 'account_balance_wallet', sort_order: 0 },
      { id: 2, name: '银行卡', type: 'bank', balance: 0, color: '#2196f3', icon: 'account_balance', sort_order: 1 },
      { id: 3, name: '支付宝', type: 'digital', balance: 0, color: '#1677ff', icon: 'alipay', sort_order: 2 },
      { id: 4, name: '微信', type: 'digital', balance: 0, color: '#07c160', icon: 'wechat', sort_order: 3 },
    ]

    this.data.accounts = defaultAccounts

    console.log('默认数据初始化完成')
  }

  async query(sql, params = []) {
    if (!this.initialized) {
      throw new Error('数据库未初始化')
    }

    try {
      // 简化的 SQL 解析 - 只支持基本查询
      const normalizedSql = sql.toLowerCase().trim()
      
      if (normalizedSql.startsWith('select * from categories')) {
        return { values: [...this.data.categories] }
      } else if (normalizedSql.startsWith('select * from accounts')) {
        return { values: [...this.data.accounts] }
      } else if (normalizedSql.startsWith('select * from transactions')) {
        return { values: [...this.data.transactions] }
      } else if (normalizedSql.startsWith('select count')) {
        return { values: [{ count: this.data.categories.length }] }
      }
      
      return { values: [] }
    } catch (error) {
      console.error('查询失败:', error)
      throw error
    }
  }

  async execute(sql, params = []) {
    return this.run(sql, params)
  }

  async run(sql, params = []) {
    if (!this.initialized) {
      throw new Error('数据库未初始化')
    }

    try {
      const normalizedSql = sql.toLowerCase().trim()
      
      if (normalizedSql.startsWith('insert into categories')) {
        const newId = Math.max(0, ...this.data.categories.map(c => c.id)) + 1
        const newCategory = {
          id: newId,
          name: params[0],
          type: params[1],
          parent_id: params[2],
          icon: params[3] || params[4] || '',
          color: params[4] || params[5] || '#666666',
          sort_order: params[5] ?? params[6] ?? 0
        }
        this.data.categories.push(newCategory)
        return { insertId: newId }
      } else if (normalizedSql.startsWith('insert into accounts')) {
        const newId = Math.max(0, ...this.data.accounts.map(a => a.id)) + 1
        const newAccount = {
          id: newId,
          name: params[0],
          type: params[1],
          balance: params[2] || 0,
          color: params[3],
          icon: params[4],
          sort_order: params[6] ?? 0
        }
        this.data.accounts.push(newAccount)
        return { insertId: newId }
      } else if (normalizedSql.startsWith('insert into transactions')) {
        const newId = Math.max(0, ...this.data.transactions.map(t => t.id)) + 1
        const newTransaction = {
          id: newId,
          type: params[0],
          amount: params[1],
          category_id: params[2],
          account_id: params[3],
          note: params[4],
          datetime: params[5],
          created_at: params[6],
          updated_at: params[7]
        }
        this.data.transactions.push(newTransaction)
        return { insertId: newId }
      } else if (normalizedSql.startsWith('update categories')) {
        // UPDATE categories SET name = ? WHERE id = ?
        const id = params[params.length - 1]
        const category = this.data.categories.find(c => c.id === id)
        if (category) {
          category.name = params[0]
          category.type = params[1]
          category.icon = params[3] || params[4]
          category.color = params[4] || params[5]
          category.sort_order = params[6] ?? 0
        }
        return { changes: category ? 1 : 0 }
      } else if (normalizedSql.startsWith('update accounts')) {
        const id = params[params.length - 1]
        const account = this.data.accounts.find(a => a.id === id)
        if (account) {
          account.name = params[0]
          account.type = params[1]
          account.balance = params[2]
        }
        return { changes: account ? 1 : 0 }
      } else if (normalizedSql.startsWith('delete from categories')) {
        const index = this.data.categories.findIndex(c => c.id === params[0])
        if (index !== -1) {
          this.data.categories.splice(index, 1)
          return { changes: 1 }
        }
        return { changes: 0 }
      } else if (normalizedSql.startsWith('delete from accounts')) {
        const index = this.data.accounts.findIndex(a => a.id === params[0])
        if (index !== -1) {
          this.data.accounts.splice(index, 1)
          return { changes: 1 }
        }
        return { changes: 0 }
      } else if (normalizedSql.startsWith('delete from transactions')) {
        const index = this.data.transactions.findIndex(t => t.id === params[0])
        if (index !== -1) {
          this.data.transactions.splice(index, 1)
          return { changes: 1 }
        }
        return { changes: 0 }
      }
      
      return { changes: 0 }
    } catch (error) {
      console.error('执行失败:', error)
      throw error
    }
  }

  async executeTransaction(operations) {
    try {
      // 简化的事务支持
      for (const operation of operations) {
        await this.run(operation.sql, operation.params || [])
      }
    } catch (error) {
      throw error
    }
  }

  // 测试辅助方法
  clearData() {
    this.data.transactions = []
    this.data.budgets = []
    this.data.settings = []
    // 保留分类和账户
  }

  resetToDefault() {
    this.data = {
      categories: [],
      accounts: [],
      transactions: [],
      budgets: [],
      settings: []
    }
    this.initialized = false
  }
}

// 导出单例
export const testDatabaseService = new TestDatabaseService()
export default testDatabaseService
