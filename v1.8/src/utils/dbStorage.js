/**
 * 库数据的落盘位置。
 *
 * 主存储用 IndexedDB：localStorage 只有 5MB，而且是**硬**上限 —— 撞上之后
 * 应用会直接拒绝写入（记不了账了），得先导出再清空才能继续。而记账数据是要
 * 长期涨的，实测默认就有 51 个分类，配上自定义图标（CanvasCropper 固定输出
 * 200×200 PNG 再转 base64，照片类约 90KB 一个）很容易吃掉几 MB；纯文本也要
 * 攒到两万笔才到 4.5MB。IndexedDB 的额度是磁盘可用空间的百分之几十，
 * 而且写入是异步的、不阻塞主线程。
 *
 * IndexedDB 打不开时（少数 WebView、隐私模式、存储损坏）回退 localStorage，
 * 行为与改造前完全一致，包括原来的 3MB 警告 / 4.5MB 硬拦截。
 *
 * 老版本装在 localStorage 里的数据会在首次运行时自动搬过来（写后回读校验，
 * 搬不动就整体留在 localStorage，绝不出现「读新库发现是空的 → 给默认数据」）。
 */

const DB_NAME = 'goldwise'
const STORE_NAME = 'kv'
const KEY = 'data'

const LOCAL_KEY = 'goldwise_data'
// 与改造前的 _doSave 完全一致的阈值（那边判的是 json.length / 1024）
const LOCAL_WARN_KB = 3000
const LOCAL_LIMIT_KB = 4500

// IndexedDB 卡住（被其它标签页占着升级、存储损坏）时不会回调。
// 启动阶段卡在这里等于应用永远打不开，宁可超时后回退 localStorage。
const OPEN_TIMEOUT_MS = 3000

let backend = null // 'indexeddb' | 'localStorage'
let dbPromise = null
// 本次启动是否刚把老数据从 localStorage 搬进 IndexedDB。
// 搬完必须立刻写一次库（顺带落镜像），否则在用户改第一笔数据之前，
// 磁盘上既没有镜像、localStorage 那份又刚被删掉，中间有个空窗。
let migratedThisSession = false

function openDb() {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    let settled = false
    const settle = (fn, arg) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn(arg)
    }
    const timer = setTimeout(() => settle(reject, new Error('打开超时')), OPEN_TIMEOUT_MS)

    let request
    try {
      request = indexedDB.open(DB_NAME, 1)
    } catch (err) {
      settle(reject, err)
      return
    }

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => settle(resolve, request.result)
    request.onerror = () => settle(reject, request.error || new Error('打开失败'))
    request.onblocked = () => settle(reject, new Error('被其它页面占用'))
  })

  return dbPromise
}

function idbRun(mode, action) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    let tx
    try {
      tx = db.transaction(STORE_NAME, mode)
    } catch (err) {
      reject(err)
      return
    }
    let result
    const request = action(tx.objectStore(STORE_NAME))
    if (request) {
      request.onsuccess = () => { result = request.result }
      request.onerror = () => reject(request.error)
    }
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error || new Error('事务失败'))
    tx.onabort = () => reject(tx.error || new Error('事务被中止'))
  }))
}

function idbGet() {
  return idbRun('readonly', (store) => store.get(KEY)).then((value) =>
    typeof value === 'string' ? value : null
  )
}

function idbPut(json) {
  return idbRun('readwrite', (store) => store.put(json, KEY))
}

function idbDelete() {
  return idbRun('readwrite', (store) => store.delete(KEY))
}

/**
 * 第一次用到存储时确定后端：能开 IndexedDB 就用它，顺便把 localStorage 里的
 * 老数据搬过来；开不了就整体留在 localStorage。
 */
async function resolveBackend() {
  if (backend) return backend

  if (typeof indexedDB === 'undefined') {
    backend = 'localStorage'
    return backend
  }

  try {
    await openDb()
    await adoptLegacyData()
    backend = 'indexeddb'
  } catch (err) {
    console.warn('[DBStorage] IndexedDB 不可用，改用 localStorage：', err && err.message)
    backend = 'localStorage'
  }
  return backend
}

/**
 * 把老版本存在 localStorage 里的库数据搬进 IndexedDB。
 *
 * 搬之前先回读校验：只有确认新库里是同一份内容，才清掉 localStorage 的副本。
 * 任何一步出错都往外抛，调用方会把后端整体退回 localStorage —— 数据留在原地，
 * 下次启动再试，绝不出现「读到空库 → 播种默认数据」。
 */
async function adoptLegacyData() {
  const legacy = localStorage.getItem(LOCAL_KEY)
  if (legacy === null) return

  const current = await idbGet()

  if (current === legacy) {
    // 内容一样，说明上次迁移成了只是没删干净，收个尾
    localStorage.removeItem(LOCAL_KEY)
    return
  }

  if (current !== null) {
    // 两边都有、内容还不一样。这只可能是：用户中途装回过旧版本，而旧版本又会
    // 往 localStorage 写 goldwise_data（切到 IndexedDB 之后新版本再没碰过这个 key）。
    // 这时新库不一定更新，直接删掉 localStorage 那份就是静默丢用户数据。
    // 所以先原样归档到文件里再删；归档不了（浏览器端）就原地留着不动。
    const archived = await archiveSuperseded(legacy)
    if (archived) {
      localStorage.removeItem(LOCAL_KEY)
      console.error(
        '[DBStorage] localStorage 里那份库数据与 IndexedDB 不一致（疑似装回过旧版本），' +
        '已归档到应用私有目录 GoldWise/' + archived + '，当前使用的是 IndexedDB 里的那份'
      )
    } else {
      console.error(
        '[DBStorage] 检测到两份不一致的库数据，且无处归档，已保留 localStorage 里的那份未删除；' +
        '当前使用的是 IndexedDB 里的那份'
      )
    }
    return
  }

  await idbPut(legacy)
  if (await idbGet() !== legacy) {
    throw new Error('迁移后回读内容不一致')
  }
  localStorage.removeItem(LOCAL_KEY)
  migratedThisSession = true
  console.warn('[DBStorage] 已把库数据从 localStorage 搬到 IndexedDB')
}

/**
 * 把一份「被取代」的库数据原样存进应用私有目录（不占配额）。
 * @returns {Promise<string|null>} 存下来的文件名；存不下来返回 null
 */
async function archiveSuperseded(raw) {
  try {
    const { backupService } = await import('./backup.js')
    return await backupService.saveRawSnapshot(raw, 'superseded')
  } catch (err) {
    console.warn('[DBStorage] 归档被取代的库数据失败:', err && err.message)
    return null
  }
}

/** 本次启动是否刚做过「localStorage → IndexedDB」的搬迁 */
export function didMigrate() {
  return migratedThisSession
}

/** 读整库 JSON。没有数据时返回 null。 */
export async function readRaw() {
  const b = await resolveBackend()
  if (b === 'localStorage') {
    return localStorage.getItem(LOCAL_KEY)
  }
  return await idbGet()
}

/**
 * 写整库 JSON。写不进去会抛错（调用方负责回滚内存）。
 *
 * 只有在 localStorage 回退路径上才做体积拦截：那是它的硬上限，撞上会直接
 * 写失败；IndexedDB 没有这个量级的问题。
 */
export async function writeRaw(json) {
  const b = await resolveBackend()

  if (b === 'localStorage') {
    const sizeKB = json.length / 1024
    if (sizeKB > LOCAL_LIMIT_KB) {
      console.error('[DBStorage] 数据量过大(' + sizeKB.toFixed(0) + 'KB)，已阻止写入以防止数据丢失')
      throw new Error('存储空间不足，数据量已接近上限。请立即导出备份后清理旧数据。当前: ' + sizeKB.toFixed(0) + 'KB')
    }
    if (sizeKB > LOCAL_WARN_KB) {
      console.warn('[DBStorage] 数据量较大(' + sizeKB.toFixed(1) + 'KB)，接近 localStorage 限制，建议导出备份')
    }
    localStorage.setItem(LOCAL_KEY, json)
    return
  }

  await idbPut(json)
}

/** 删掉整库数据（清空、或解析失败后用默认数据重建时） */
export async function removeRaw() {
  const b = await resolveBackend()
  if (b === 'localStorage') {
    localStorage.removeItem(LOCAL_KEY)
    return
  }
  await idbDelete()
}

/**
 * 当前占用了多少，给设置页显示用。
 *
 * bytes 是 JSON 字符串长度（UTF-16 码元数），和 writeRaw 里的 4.5MB 拦截用的是
 * 同一套口径，所以显示值和拦截阈值对得上；跟磁盘字节数不完全等同，界面上按「约」显示。
 * 只有 localStorage 回退路径有硬上限，IndexedDB 受磁盘可用空间限制，没有固定值。
 */
export async function getUsage() {
  const b = await resolveBackend()
  const raw = await readRaw()
  const isLocal = b === 'localStorage'
  return {
    backend: b,
    bytes: raw ? raw.length : 0,
    limitBytes: isLocal ? LOCAL_LIMIT_KB * 1024 : null,
    warnBytes: isLocal ? LOCAL_WARN_KB * 1024 : null
  }
}
