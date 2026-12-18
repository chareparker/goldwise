/**
 * 「所有文件访问」权限（Android MANAGE_EXTERNAL_STORAGE）。
 *
 * 为什么需要：导出备份要写公共 Documents 目录，用户和 NAS 才看得到。但从 targetSdk 30 起
 * requestLegacyExternalStorage 被系统忽略、READ/WRITE_EXTERNAL_STORAGE 也不再给公共目录写权限，
 * 结果只能落到应用私有目录（/data/user/0/<包名>/files），文件管理器和同步工具都进不去。
 *
 * 这个权限不能用代码申请，只能把用户送到系统设置页自己打开，所以：
 *   - checkAllFilesAccess()  查当前状态
 *   - requestAllFilesAccess() 跳设置页；调用方要在页面回到前台后再 check 一次
 *
 * 返回 null 表示「问不到」：Web 端本来没有这个概念，或者装的是没有该插件的旧包。
 * 调用方不要把 null 当成「没授权」，否则会一直骚扰用户。
 */

import { registerPlugin } from '@capacitor/core'

const AllFilesAccess = registerPlugin('AllFilesAccess')

const isNativePlatform = () =>
  typeof window !== 'undefined' &&
  typeof window.Capacitor !== 'undefined' &&
  window.Capacitor.isNativePlatform()

/** @returns {Promise<boolean|null>} true/false，问不到时 null */
export async function checkAllFilesAccess() {
  if (!isNativePlatform()) return null
  try {
    const result = await AllFilesAccess.check()
    return !!result.granted
  } catch (err) {
    console.warn('[AllFilesAccess] 查询权限失败:', err && err.message)
    return null
  }
}

/**
 * 跳到系统设置页让用户开启权限。
 * 注意：用户授权后本方法不会自动感知，要重新 checkAllFilesAccess()。
 */
export async function requestAllFilesAccess() {
  if (!isNativePlatform()) return false
  try {
    const result = await AllFilesAccess.request()
    return !!result.granted
  } catch (err) {
    console.warn('[AllFilesAccess] 打开设置页失败:', err && err.message)
    return false
  }
}
