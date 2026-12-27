/**
 * Node 测试环境准备
 *
 * 应用的存储层（src/utils/dbStorage.js）优先用 IndexedDB，开不了才回退 localStorage。
 * Node 里没有 indexedDB，所以这里的用例跑的是 **localStorage 回退路径**：
 * 垫一个内存版 localStorage 就能让测试跑在**真实的**数据库与 SQL 解析逻辑上，
 * 而不是另写一个假的实现（之前那个 testDatabase.js 就是假的，query 直接忽略
 * WHERE 返回全表、UPDATE 还会把参数按位置塞错，测试结果没有参考价值）。
 * IndexedDB 主路径由浏览器里的 E2E 覆盖。
 *
 * request.js 用 `typeof window === 'undefined'` 判断运行环境，这里一并补上
 * window，让它在 Node 下也走 localDatabase。
 *
 * 用法：在被测模块之前 import 本文件即可
 *   import './env.js'
 *   import { request } from '../src/utils/request.js'
 */

class MemoryStorage {
  #map = new Map()

  get length() {
    return this.#map.size
  }

  key(index) {
    return [...this.#map.keys()][index] ?? null
  }

  getItem(key) {
    const k = String(key)
    return this.#map.has(k) ? this.#map.get(k) : null
  }

  setItem(key, value) {
    this.#map.set(String(key), String(value))
  }

  removeItem(key) {
    this.#map.delete(String(key))
  }

  clear() {
    this.#map.clear()
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  globalThis.localStorage = new MemoryStorage()
}

// localDatabase.js 末尾会把实例挂到 window.localDB（那里已有 typeof 守卫）
if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis
}

/** 每个用例之间清空存储，避免相互污染 */
export function resetStorage() {
  globalThis.localStorage.clear()
}

export default globalThis.localStorage
