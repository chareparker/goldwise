import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './style.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)

// Initialize theme - this will set correct StatusBar colors based on system theme
import { useAppStore } from './stores/app'
useAppStore().initTheme()

// Handle Android hardware back button
import { App as CapacitorApp } from '@capacitor/app'
import { Toast } from '@capacitor/toast'
let exitTimer = null
// Main tab routes where back button should trigger exit flow
const mainRoutes = ['/', '/transactions', '/statistics', '/settings']
// Sub-page routes where back button should navigate back to previous page
const subRoutes = ['/categories', '/categories/add', '/categories/edit', '/accounts', '/accounts/add', '/accounts/edit', '/edit-record', '/installments']
// Modal-like routes — back always goes to transactions (Record is a dialog over flow sheet)
const modalRoutes = ['/record']

CapacitorApp.addListener('backButton', async ({ canGoBack }) => {
  // 页面内导航锁：防止短按+号后被 Capacitor 误判为返回手势
  if (window.__navLocked) {
    return
  }

  // 键盘状态由原生层处理（OnBackInvoked/OnBackPressed 拦截会在返回前收起键盘），
  // 这里直接执行路由逻辑，一次返回手势即可完成"收起键盘 + 返回页面"

  const currentPath = router.currentRoute.value.path
  
  // Check if any overlay/picker is open
  const hasOverlay = document.querySelector('.picker-overlay, .modal-overlay, .overlay, .date-time-picker-overlay')
  
  if (hasOverlay) {
    // Close overlay first by clicking close button or overlay itself
    const closeBtn = hasOverlay.querySelector('.close-btn, .cancel-btn')
    if (closeBtn) {
      closeBtn.click()
    } else {
      // Click on overlay to close
      hasOverlay.click()
    }
  } else if (mainRoutes.some(route => currentPath === route || currentPath.startsWith(route + '?'))) {
    // On main tab page - show exit prompt
    if (exitTimer) {
      clearTimeout(exitTimer)
      exitTimer = null
      CapacitorApp.exitApp()
    } else {
      Toast.show({ text: '再按一次退出应用', duration: 'short' })
      exitTimer = setTimeout(() => { exitTimer = null }, 2000)
    }
  } else if (modalRoutes.some(route => currentPath === route || currentPath.startsWith(route + '/'))) {
    router.push('/transactions')
  } else if (subRoutes.some(route => currentPath === route || currentPath.startsWith(route + '/'))) {
    router.back()
  } else if (canGoBack) {
    // Otherwise use normal back navigation
    router.back()
  } else {
    // Fallback to transactions
    router.push('/transactions')
  }
})

app.mount('#app')
