import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

/**
 * 主题的唯一实现。
 *
 * 历史上 utils/theme.js 里还有一套 ThemeManager（class）与这里并行运行：
 * 两套都写 data-theme / body.dark、都调 Capacitor 状态栏，色值还不一样
 * （#0A101C vs #0F172A），谁后执行谁生效 —— 启动流程最后跑的是 theme.js，
 * 用户点过桌面端主题按钮之后又变成这里，于是同一个主题会出现两种状态栏颜色。
 * 另外运行时切换系统配色只有 theme.js 有 matchMedia 监听，它改完主题不会
 * 同步 body 的内联背景，留下"背景还是上个主题"的残值。现已合并到本文件，
 * theme.js 已删除。
 */
const THEME_COLORS = {
  dark: { bodyBg: '#0F172A', statusBar: '#0A101C', meta: '#0A101C' },
  light: { bodyBg: '#F4F5F7', statusBar: '#F4F5F7', meta: '#F4F5F7' }
}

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

  const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')

  const getSystemTheme = () => (systemThemeQuery.matches ? 'dark' : 'light')

  // <meta name="theme-color">：Android 状态栏 / 浏览器地址栏取色
  // index.html 预置了两条带 media 的静态 meta（避免首屏闪色），必须两条一起改：
  // 只改第一条的话，系统深色时第二条 (prefers-color-scheme: dark) 仍然命中并覆盖，
  // 「应用浅色 + 系统深色」下运行时设的色值就完全不起作用。
  // 改完只保留第一条，多余的删掉，免得又出现两条互相覆盖。
  const updateMetaThemeColor = (isDark) => {
    const content = isDark ? THEME_COLORS.dark.meta : THEME_COLORS.light.meta
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')]
    if (metas.length === 0) {
      const meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
      metas.push(meta)
    }
    metas.forEach((meta, index) => {
      meta.removeAttribute('media')
      meta.content = content
      if (index > 0) meta.remove()
    })
  }

  const setNativeStatusBar = (isDark) => {
    const color = isDark ? THEME_COLORS.dark.statusBar : THEME_COLORS.light.statusBar
    const style = isDark ? 'Light' : 'Dark'

    // 原生状态栏在 Web 上本来就不支持，失败是常态，静默吞掉即可
    import('@capacitor/status-bar').then(({ StatusBar }) => {
      StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
      StatusBar.setBackgroundColor({ color }).catch(() => {})
      StatusBar.setStyle({ style }).catch(() => {})
    }).catch(() => {})
  }

  const applyTheme = (theme) => {
    const isDark = theme === 'dark'
    currentTheme.value = theme

    document.documentElement.setAttribute('data-theme', theme)
    document.body.style.background = isDark ? THEME_COLORS.dark.bodyBg : THEME_COLORS.light.bodyBg
    document.body.classList.toggle('dark', isDark)

    updateMetaThemeColor(isDark)
    setNativeStatusBar(isDark)
  }

  const updateThemeFromMode = () => {
    const resolved = themeMode.value === 'auto' ? getSystemTheme() : themeMode.value
    applyTheme(resolved)
  }

  const setThemeMode = (mode) => {
    themeMode.value = mode
    localStorage.setItem('themeMode', mode)
    updateThemeFromMode()
  }

  const initTheme = () => {
    // 'auto' 模式下跟随系统配色变化（原先只有已删除的 theme.js 监听这个）
    systemThemeQuery.addEventListener('change', () => {
      if (themeMode.value === 'auto') updateThemeFromMode()
    })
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
