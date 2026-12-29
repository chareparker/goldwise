<template>
  <div class="app">
    <!-- 宽屏布局 -->
    <DesktopLayout v-if="isDesktop" />
    
    <!-- 移动端布局 -->
    <template v-else>
      <div class="mobile-layout">
        <main :class="['main-content', { 'fullscreen': !showTabBar }]">
          <router-view v-slot="{ Component, route }">
            <transition :name="route.meta.transition || 'slide'" mode="out-in">
              <component :is="Component" :key="route.fullPath" />
            </transition>
          </router-view>
        </main>
        <TabBar v-if="showTabBar" />
      </div>
    </template>
    
    <Toast ref="toastRef" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Keyboard } from '@capacitor/keyboard'
import { useUiStore } from './stores/ui'
import TabBar from './components/TabBar.vue'
import DesktopLayout from './components/DesktopLayout.vue'
import Toast from './components/Toast.vue'
import { gestureHandler } from './utils/gesture'
import { hapticFeedback } from './utils/haptic'
import { ensureDbInitialized } from './api/db.js'

const route = useRoute()
const router = useRouter()
const uiStore = useUiStore()
const toastRef = ref(null)

// 检测宽屏（>=1024px）
const isDesktop = ref(window.innerWidth >= 1024)

// 监听窗口大小变化
const handleResize = () => {
  isDesktop.value = window.innerWidth >= 1024
}

const showTabBar = computed(() => {
  const hidePaths = ['/record', '/edit-record', '/accounts', '/accounts/add', '/accounts/edit', '/categories', '/categories/add', '/categories/edit', '/installments']
  const currentPath = route.path
  return !hidePaths.some(p => currentPath === p || currentPath.startsWith(p + '/'))
})

// 右滑/左滑返回处理（含右边缘左滑，绕过 MIUI 键盘打开时系统手势失效的问题）
const handleSwipeRight = () => {
  if (isDesktop.value) return
  if (uiStore.navLocked) return
  // 页面内优先处理的返回：与硬件返回键保持一致，
  // 例如流水页搜索框展开时先收起搜索，而不是直接离开页面
  if (uiStore.handleBack()) return
  if (window.history.length > 1) {
    hapticFeedback.vibrate('tick')
    // 设置导航锁：防止同一滑动被系统返回手势（backButton）再次处理导致双重返回
    uiStore.lockNavigation(300)
    router.back()
  }
}

// 全局 toast 方法
const showToast = (message, type = 'info', duration = 2000) => {
  if (toastRef.value) {
    toastRef.value.showToast(message, type, duration)
  }
}

// 注册到全局 UI store，供各页面调用
uiStore.registerToast(showToast)

// 软键盘回车键统一处理：文本输入框上按「完成」后收起键盘
// 各页面不用再逐个绑定，之后新增的输入框也自动生效
const NON_TEXT_INPUT_TYPES = ['file', 'button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'image', 'hidden']
const handleGlobalEnter = (e) => {
  // 输入法组字过程中（九宫格/拼音还在选词）绝不能收起键盘，否则未上屏的内容会被丢掉或变成字母
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return
  const el = e.target
  if (!el || el.tagName !== 'INPUT' || NON_TEXT_INPUT_TYPES.includes(el.type)) return
  e.preventDefault()
  el.blur()
  Keyboard.hide().catch(() => {})
}

onMounted(() => {
  hapticFeedback.init()
  gestureHandler.bindSwipeRight(handleSwipeRight)
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', handleGlobalEnter, true)
  // 任何入口（包括恢复数据后重载直接停在设置页）都保证库已加载：
  // 之前只有记账页/接口请求才会 init，停在设置页时备份会导出空库
  ensureDbInitialized().catch((err) => console.error('[App] 数据库初始化失败:', err))
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', handleGlobalEnter, true)
  gestureHandler.unbind()
})
</script>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* 移动端布局 */
.mobile-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  overflow: hidden;
}

.mobile-layout .page-header {
}

.mobile-layout .page-content {
}

/* 移动端内容区域 */
.mobile-layout main {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
  width: 100%;
  background-color: var(--bg-secondary);
}

/* 全屏页面（无TabBar） */
.main-content.fullscreen {
  overflow: hidden;
  padding-bottom: 0;
}

.main-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
  width: 100%;
  background-color: var(--bg-secondary);
  padding-bottom: calc(64px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
}

/* 宽屏时不显示移动端 TabBar */
@media (min-width: 1024px) {
  .mobile-layout {
    min-height: auto;
  }
  
  .main-content {
    padding-bottom: 0;
  }
}

/* ==================== Material Design 3 页面转场动画 ==================== */

/* 左右滑动转场（默认） */
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-enter-from {
  transform: translateX(100%);
  opacity: 0;
}

.slide-leave-to {
  transform: translateX(-50%);
  opacity: 0;
}

/* 淡入淡出转场 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* 底部弹窗转场 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

/* 缩放转场 */
.scale-enter-active,
.scale-leave-active {
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease;
}

.scale-enter-from {
  transform: scale(0.95);
  opacity: 0;
}

.scale-leave-to {
  transform: scale(1.05);
  opacity: 0;
}
</style>
