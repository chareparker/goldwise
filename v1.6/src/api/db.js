// 唯一的数据源：浏览器 / Android WebView 用真实 localStorage，
// Node 下跑测试时由 tests/env.js 垫一个内存 localStorage
export let databaseService

export async function initDatabaseService() {
  const { localDatabaseService } = await import('../utils/localDatabase.js')
  databaseService = localDatabaseService
}

// 数据库初始化标志
let isDbInitialized = false
let initPromise = null

export const ensureDbInitialized = async () => {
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
    } catch (error) {
      console.error('数据库初始化失败:', error)
      throw error
    } finally {
      initPromise = null
    }
  })()
  
  await initPromise
}
