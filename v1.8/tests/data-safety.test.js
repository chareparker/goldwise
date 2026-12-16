/**
 * 数据安全专项测试
 *
 * 这里覆盖的都是「一旦出错就丢数据」的路径：平时跑不到，但踩中就是不可恢复的。
 *
 * 1. 库数据解析失败时的兜底：必须先留档，再重置
 * 2. 连留档都写不出去时，绝不能把唯一副本删掉
 * 3. 迁移阶段的保存失败不能被误判成「数据损坏」（否则会把好数据换成默认数据）
 * 4. 损坏备份不能越攒越多 —— 它们持续吃 localStorage 配额，会让写入更容易失败
 * 5. 写入失败后内存要回滚，不能留下「界面里有、磁盘上没有」的幻影数据
 * 6. localStorage 空了/坏了时优先用原生镜像，而不是直接给一份默认数据
 *
 * 运行：node tests/data-safety.test.js
 *
 * 注意：Node 里没有 indexedDB，所以这一套跑的是 dbStorage 的 **localStorage 回退路径**
 * （配额拦截、回滚、损坏留档都在那里）。IndexedDB 主路径由浏览器里的 E2E 覆盖。
 */

// 必须放在最前：Node 下垫好内存 localStorage/window
import './env.js'
import { localDatabaseService } from '../src/utils/localDatabase.js'
import { backupService } from '../src/utils/backup.js'

const STORAGE_KEY = 'goldwise_data'
const storage = globalThis.localStorage
const realSetItem = storage.setItem.bind(storage)

// ============================================
// 工具
// ============================================

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

/** 让 setItem 在命中的 key 上抛配额错误，模拟存储写满 */
function breakSetItem(matchFn) {
  storage.setItem = (key, value) => {
    if (matchFn(key)) {
      const err = new Error('quota exceeded (simulated)')
      err.name = 'QuotaExceededError'
      throw err
    }
    return realSetItem(key, value)
  }
}

function restoreSetItem() {
  storage.setItem = realSetItem
}

function corruptBackupKeys() {
  const keys = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key && key.startsWith('goldwise_data_backup')) keys.push(key)
  }
  return keys
}

/** 让原生镜像返回指定内容。Node 下 isNativePlatform() 恒为 false，
 *  真实的 loadMirror 永远返回 null，所以要测镜像恢复就得把它换掉。 */
const realLoadMirror = backupService.loadMirror.bind(backupService)
function withMirror(data) {
  backupService.loadMirror = async () => data
}

/** 把服务打回未初始化状态并清空存储，让每个用例互不影响 */
function freshStart() {
  storage.clear()
  restoreSetItem()
  backupService.loadMirror = realLoadMirror
  localDatabaseService.initialized = false
  localDatabaseService.data = { categories: [], accounts: [], transactions: [] }
  localDatabaseService._batchMode = false
  localDatabaseService._dirty = false
}

const results = { passed: 0, failed: 0 }

async function run(name, testFn) {
  try {
    await testFn()
    results.passed++
    console.log(`✅ ${name}`)
  } catch (error) {
    results.failed++
    console.error(`❌ ${name}`)
    console.error(`   错误：${error.message}`)
  }
  restoreSetItem()
}

// ============================================
// 用例
// ============================================

async function main() {
  console.log('\n🔐 数据安全专项测试\n')

  await run('解析失败：先留存损坏副本，再重置为默认数据', async () => {
    freshStart()
    const garbage = '{ 这不是合法 JSON'
    realSetItem.call(storage, STORAGE_KEY, garbage)

    await localDatabaseService.init()

    const backups = corruptBackupKeys()
    assert(backups.length === 1, `应留存 1 份损坏副本，实际 ${backups.length} 份`)
    assert(storage.getItem(backups[0]) === garbage, '损坏副本的内容应与原始完全一致')
    assert(localDatabaseService.initialized === true, '应完成初始化')

    const now = JSON.parse(storage.getItem(STORAGE_KEY))
    assert(Array.isArray(now.categories) && now.categories.length > 0, '应重置出默认分类')
  })

  await run('解析失败且留档写不出去时：保留原始数据并抛错，绝不静默清空', async () => {
    freshStart()
    const garbage = '{ 还是坏掉的 JSON'
    realSetItem.call(storage, STORAGE_KEY, garbage)

    // 任何写入都失败：等价于配额满 + 原生兜底不可用
    breakSetItem(() => true)

    let thrown = null
    try {
      await localDatabaseService.init()
    } catch (error) {
      thrown = error
    }

    assert(thrown !== null, '无处留档时应当抛错')
    assert(
      storage.getItem(STORAGE_KEY) === garbage,
      '原始数据必须原样保留，这是用户唯一的一份'
    )
    assert(corruptBackupKeys().length === 0, '不应留下半份副本')
    assert(localDatabaseService.initialized === false, '不应被标记为已初始化')
  })

  await run('迁移阶段的保存失败不能被当成数据损坏（回归）', async () => {
    freshStart()
    const oldData = {
      // 刻意不带 _schemaVersion，逼它走迁移分支
      categories: [
        {
          id: 1,
          name: '老分类',
          type: 'expense',
          parent_id: null,
          icon: 'food',
          color: '#ff0000',
          sort_order: 1
        }
      ],
      accounts: [{ id: 1, name: '现金', type: 'cash', balance: 0, icon: 'wallet' }],
      transactions: [
        {
          id: 1,
          type: 'expense',
          amount: 10,
          category_id: 1,
          account_id: 1,
          note: '老流水',
          datetime: '2026-01-01 10:00:00'
        }
      ]
    }
    const serialized = JSON.stringify(oldData)
    realSetItem.call(storage, STORAGE_KEY, serialized)

    // 迁移完后要保存，这一步失败（配额满）
    breakSetItem((key) => key === STORAGE_KEY)

    let thrown = null
    try {
      await localDatabaseService.init()
    } catch (error) {
      thrown = error
    }

    assert(thrown !== null, '保存失败应当抛出')
    assert(!(thrown instanceof SyntaxError), '不应被当成解析错误')
    assert(corruptBackupKeys().length === 0, '不该产生「损坏副本」')
    assert(storage.getItem(STORAGE_KEY) === serialized, '原始数据必须一字未改')
  })

  await run('损坏备份只保留最新一份', async () => {
    freshStart()
    realSetItem.call(storage, 'goldwise_data_backup_1000', 'old-1')
    realSetItem.call(storage, 'goldwise_data_backup_2000', 'old-2')
    realSetItem.call(storage, 'goldwise_data_backup_reload_3000', 'old-3')

    await localDatabaseService.init()

    const backups = corruptBackupKeys()
    assert(backups.length === 1, `应只留 1 份，实际留下 ${backups.length} 份`)
    assert(
      backups[0] === 'goldwise_data_backup_reload_3000',
      `应保留最新的那份，实际留下 ${backups[0]}`
    )
  })

  await run('写入失败时内存回滚到上次落盘状态，不留幻影数据', async () => {
    freshStart()
    await localDatabaseService.init()

    await localDatabaseService.execute(
      'INSERT INTO categories (name, type) VALUES (?, ?)',
      ['先写进去的', 'expense']
    )
    const goodCount = localDatabaseService.data.categories.length
    assert(
      JSON.parse(storage.getItem(STORAGE_KEY)).categories.length === goodCount,
      '这一条应当已经落盘'
    )

    breakSetItem((key) => key === STORAGE_KEY)

    let thrown = null
    try {
      await localDatabaseService.execute(
        'INSERT INTO categories (name, type) VALUES (?, ?)',
        ['写不进去的', 'expense']
      )
    } catch (error) {
      thrown = error
    }

    assert(thrown !== null, '保存失败应当抛出')
    assert(
      localDatabaseService.data.categories.length === goodCount,
      `内存应回滚到 ${goodCount} 条，实际 ${localDatabaseService.data.categories.length} 条`
    )
    assert(
      !localDatabaseService.data.categories.some((c) => c.name === '写不进去的'),
      '没存下来的那条不应留在内存里'
    )
  })

  await run('localStorage 为空时：从原生镜像恢复整库，而不是给默认数据', async () => {
    freshStart()
    withMirror({
      _schemaVersion: 2,
      categories: [{ id: 7, name: '镜像分类', type: 'expense', parent_id: null, sort_order: 1 }],
      accounts: [{ id: 3, name: '镜像账户', type: 'cash', balance: 0 }],
      transactions: [{
        id: 42, type: 'expense', amount: 88, category_id: 7, account_id: 3,
        note: '镜像流水', datetime: '2026-02-02 10:00:00'
      }]
    })

    await localDatabaseService.init()

    assert(localDatabaseService.initialized === true, '应完成初始化')
    assert(
      localDatabaseService.data.transactions.length === 1 &&
      localDatabaseService.data.transactions[0].note === '镜像流水',
      '恢复的应是镜像内容而不是默认数据'
    )
    // 只放在内存里没用，必须写回 localStorage，否则下次启动又是空的
    const persisted = JSON.parse(storage.getItem(STORAGE_KEY))
    assert(persisted.transactions.length === 1, '应把镜像内容写回 localStorage')
    assert(storage.getItem('goldwise_mirror_restored_at'), '应记下「从镜像恢复过」，设置页要提示用户')
    // 自增 id 要跟着镜像走，否则新记录会和镜像里的 id 撞车
    assert(localDatabaseService._maxTxId === 42, `_maxTxId 应为 42，实际 ${localDatabaseService._maxTxId}`)
  })

  await run('主数据解析失败时：用镜像顶上来，而不是换成默认数据', async () => {
    freshStart()
    const garbage = '{ 又是坏掉的 JSON'
    realSetItem.call(storage, STORAGE_KEY, garbage)
    withMirror({
      _schemaVersion: 2,
      categories: [],
      accounts: [],
      transactions: [{
        id: 9, type: 'expense', amount: 5, category_id: null, account_id: null,
        note: '镜像救回来的', datetime: '2026-03-03 09:00:00'
      }]
    })

    await localDatabaseService.init()

    assert(corruptBackupKeys().length === 1, '仍要先留存损坏副本')
    assert(
      localDatabaseService.data.transactions.length === 1 &&
      localDatabaseService.data.transactions[0].note === '镜像救回来的',
      '应从镜像恢复，而不是重置为默认数据'
    )
  })

  await run('镜像内容不像库数据时不认它（别拿半截文件顶掉可用数据）', async () => {
    freshStart()
    withMirror({ hello: 'world' })

    await localDatabaseService.init()

    assert(localDatabaseService.data.categories.length > 0, '应回落到默认数据')
    assert(!storage.getItem('goldwise_mirror_restored_at'), '不应记成「从镜像恢复」')
  })

  console.log('\n========================================')
  console.log(`通过：${results.passed}，失败：${results.failed}`)
  console.log('========================================')

  if (results.failed > 0) {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error('测试执行失败：', error)
  process.exit(1)
})
