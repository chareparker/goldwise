import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const LOG = (...args) => console.log('[APP]', ...args)

export const useAppStore = defineStore('app', () => {
  const themeMode = ref(localStorage.getItem('themeMode') || 'auto')
  const currentTheme = ref('light')

  // 流水页的筛选/搜索状态。放在 store 里是为了进编辑页再返回时还能保持，
  // 只存在于本次运行的内存中，App 重启后回到默认的当月视图。
  const txFilter = ref(null)

  const transactionTypes = [
    { value: 'expense', label: '支出', color: 'var(--expense-color)' },
    { value: 'income', label: '收入', color: 'var(--income-color)' }
  ]

  const setNativeStatusBar = (isDark) => {
    const bg = isDark ? '#0A101C' : '#F4F5F7'
    const style = isDark ? 'Light' : 'Dark'
    LOG('setNativeStatusBar isDark=' + isDark + ' bg=' + bg + ' style=' + style)

    import('@capacitor/status-bar').then(({ StatusBar }) => {
      LOG('StatusBar module loaded OK')
      StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
      StatusBar.setBackgroundColor({ color: bg }).then(() => {
        LOG('setBackgroundColor SUCCESS bg=' + bg)
      }).catch(e => {
        LOG('setBackgroundColor FAILED: ' + e.message)
      })
      StatusBar.setStyle({ style: style }).then(() => {
        LOG('setStyle SUCCESS style=' + style)
      }).catch(e => {
        LOG('setStyle FAILED: ' + e.message)
      })
    }).catch(e => {
      LOG('import StatusBar FAILED: ' + e.message)
    })
  }

  const getSystemTheme = () => {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark' : 'light'
  }

  const applyTheme = (theme) => {
    LOG('applyTheme theme=' + theme)
    currentTheme.value = theme
    document.documentElement.setAttribute('data-theme', theme)
    if (theme === 'dark') {
      document.body.style.background = '#0F172A'
      document.body.classList.add('dark')
      setNativeStatusBar(true)
    } else {
      document.body.style.background = '#F4F5F7'
      document.body.classList.remove('dark')
      setNativeStatusBar(false)
    }
  }

  const updateThemeFromMode = () => {
    const resolved = themeMode.value === 'auto' ? getSystemTheme() : themeMode.value
    LOG('updateThemeFromMode mode=' + themeMode.value + ' resolved=' + resolved)
    applyTheme(resolved)
  }

  const setThemeMode = (mode) => {
    LOG('setThemeMode mode=' + mode)
    themeMode.value = mode
    localStorage.setItem('themeMode', mode)
    updateThemeFromMode()
    window.dispatchEvent(new CustomEvent('themechange', { detail: { mode } }))
  }

  const initTheme = () => {
    LOG('initTheme called')
    updateThemeFromMode()
  }

  const getThemeIcon = computed(() => {
    switch (themeMode.value) {
      case 'auto': return 'auto'
      case 'light': return 'sun'
      case 'dark': return 'moon'
      default: return 'auto'
    }
  })

  const getThemeLabel = computed(() => {
    switch (themeMode.value) {
      case 'auto': return '自动'
      case 'light': return '日间'
      case 'dark': return '夜间'
      default: return '自动'
    }
  })

  return {
    themeMode, currentTheme,
    transactionTypes, txFilter,
    setThemeMode, initTheme,
    getThemeIcon, getThemeLabel
  }
})
