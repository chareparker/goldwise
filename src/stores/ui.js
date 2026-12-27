import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 全局 UI 状态。
 *
 * 这些状态原先直接挂在 window 上（window.__navLocked、window.__onBackPressed、
 * window.$toast、window.__editXxxData / window.__categoryXxx），既不显式、
 * 也容易被覆盖或忘记清理。统一收敛到这里，调用方通过 useUiStore() 访问。
 */
export const useUiStore = defineStore('ui', () => {
  // ==================== 导航锁 ====================
  // 点"+"等操作后，Capacitor 偶尔会把这次触摸误判成系统返回手势，
  // 短暂锁住导航即可吞掉这次误判。
  // 消费方：main.js 的 backButton、router 守卫、App.vue 的右滑返回
  const navLocked = ref(false)
  let unlockTimer = null

  const lockNavigation = (ms = 800) => {
    navLocked.value = true
    clearTimeout(unlockTimer)
    unlockTimer = setTimeout(() => {
      navLocked.value = false
      unlockTimer = null
    }, ms)
  }

  // 表单页的保存/取消/返回是用户主动发起的跳转，先解锁再跳。
  // 否则在点"+"后的 800ms 内提交，router 守卫会把跳转拦掉，
  // 结果是 toast 报了"保存成功"、数据也写了，页面却停在表单页。
  const unlockNavigation = () => {
    clearTimeout(unlockTimer)
    unlockTimer = null
    navLocked.value = false
  }

  // ==================== 返回键优先处理 ====================
  // 页面注册后，返回键先交给它处理；返回 true 表示这次返回已被消费。
  // 例：流水页搜索框展开时，先收起搜索而不是直接离开页面。
  let backHandler = null

  const registerBackHandler = (fn) => {
    backHandler = fn
  }
  const unregisterBackHandler = (fn) => {
    if (backHandler === fn) backHandler = null
  }
  const handleBack = () => {
    if (typeof backHandler !== 'function') return false
    return backHandler() === true
  }

  // ==================== Toast ====================
  // App.vue 挂载的 Toast 组件通过 registerToast 注册真正的渲染函数，
  // 其它页面直接调用 showToast 即可（未注册时静默忽略）
  let toastHandler = null

  const registerToast = (fn) => {
    toastHandler = fn
  }
  const showToast = (message, type = 'info', duration = 2000) => {
    if (toastHandler) toastHandler(message, type, duration)
  }

  // ==================== 列表页 → 表单页 传参 ====================
  // 分类/账户表单页进来时读取一次并立即消费（consume），避免残留影响下次进入
  const categoryFormParams = ref(null)
  const accountFormParams = ref(null)

  const setCategoryFormParams = (params) => {
    categoryFormParams.value = params
  }
  const consumeCategoryFormParams = () => {
    const params = categoryFormParams.value
    categoryFormParams.value = null
    return params
  }

  const setAccountFormParams = (params) => {
    accountFormParams.value = params
  }
  const consumeAccountFormParams = () => {
    const params = accountFormParams.value
    accountFormParams.value = null
    return params
  }

  return {
    navLocked,
    lockNavigation,
    unlockNavigation,
    registerBackHandler,
    unregisterBackHandler,
    handleBack,
    registerToast,
    showToast,
    setCategoryFormParams,
    consumeCategoryFormParams,
    setAccountFormParams,
    consumeAccountFormParams
  }
})
