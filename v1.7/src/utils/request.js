/**
 * Mock API 请求 - 安卓版本使用本地数据库
 * 所有 API 调用都会被重定向到本地 SQLite 或 localStorage（Web 端）
 */

import { databaseService, ensureDbInitialized } from '../api/db.js'
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  resetCategories,
  moveCategory,
  moveChildCategory
} from '../api/categories.js'
import { listAccounts, createAccount, updateAccount, deleteAccount } from '../api/accounts.js'
import {
  countTransactions,
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  clearAll
} from '../api/transactions.js'
import { getStatistics } from '../api/statistics.js'
import { parseImportFile } from '../api/importParse.js'

// API 方法映射
const apiHandlers = {
  // GET /categories
  '/categories': listCategories,
  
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
  '/accounts': listAccounts,
  
  // POST /accounts
  '/accounts:post': createAccount,
  
  // PUT /accounts/:id
  '/accounts:put': updateAccount,
  
  // DELETE /accounts/:id
  '/accounts:delete': deleteAccount,
  
  // GET /transactions/count - 获取交易总数
  '/transactions/count': countTransactions,
  
  // GET /transactions
  '/transactions': listTransactions,
  
  // POST /transactions
  '/transactions:post': createTransaction,
  
  // PUT /transactions/:id
  '/transactions:put': updateTransaction,
  
  // DELETE /transactions/:id
  '/transactions:delete': deleteTransaction,
  
  // DELETE /clear-all - 清空所有交易数据
  '/clear-all:delete': clearAll,
  
  // POST /categories - 添加新分类
  '/categories:post': createCategory,
  
  // PUT /categories/:id - 更新分类
  '/categories:put': updateCategory,
  
  // DELETE /categories/:id - 删除分类
  '/categories:delete': deleteCategory,
  
  // POST /categories/reset - 重置分类数据
  '/categories/reset:post': resetCategories,
  
  // POST /categories/:id/move - 移动分类（排序）
  '/categories/move:post': moveCategory,
  
  // POST /categories/child/:id/move - 移动子分类（排序）
  '/categories/child/move:post': moveChildCategory,
  
  // GET /statistics
  '/statistics': getStatistics,
  
  // 预算功能待实现
  
  // POST /import/parse - 解析导入文件
  '/import/parse:post': parseImportFile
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
    // 确保数据库已初始化
    await ensureDbInitialized()
    
    // 支持多种调用方式：
    // 1. delete('/accounts:delete', id) -> handlerKey = '/accounts:delete'
    // 2. delete('/accounts/5') -> 提取 ID，查找 /accounts:delete
    // 3. delete('/categories/123') -> 提取 ID，查找 /categories:delete
    let handlerKey
    let param
    
    if (id !== undefined) {
      handlerKey = url
      param = id
    } else if (url.includes('/:')) {
      handlerKey = `${url}:delete`
      param = undefined
    } else if (apiHandlers[url + ':delete']) {
      handlerKey = url + ':delete'
      param = undefined
    } else {
      const urlParts = url.split('/')
      const lastPart = urlParts[urlParts.length - 1]
      
      param = /^\d+$/.test(lastPart) ? parseInt(lastPart) : lastPart
      const baseUrl = urlParts.slice(0, -1).join('/')
      handlerKey = `${baseUrl}:delete`
    }
    
    
    if (apiHandlers[handlerKey]) {
      try {
        const result = param !== undefined 
          ? await apiHandlers[handlerKey](param)
          : await apiHandlers[handlerKey]()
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
        const { backupService } = await import('./backup.js')
        if (backupService.isNativePlatform()) {
          await backupService.exportDatabase()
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
