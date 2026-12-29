<template>
  <div class="tab-bar">
    <div
      v-for="tab in tabs"
      :key="tab.path"
      class="tab-item"
      :class="{ active: $route.path === tab.path }"
      @click="navigateTo(tab.path)"
    >
      <div class="tab-pill">
        <span class="tab-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path v-if="tab.icon === 'record'" d="M12 5v14M5 12h14"/>
            <path v-if="tab.icon === 'list'" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
            <path v-if="tab.icon === 'chart'" d="M18 20V10M12 20V4M6 20v-6"/>
            <path v-if="tab.icon === 'settings'" d="M12 15a3 3 0 100-6 3 3 0 000 6z"/><path v-if="tab.icon === 'settings'" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
          </svg>
        </span>
        <span class="tab-label">{{ tab.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { hapticFeedback } from '../utils/haptic'

const router = useRouter()
const route = useRoute()

const tabs = [
  { path: '/record', label: '记账', icon: 'record' },
  { path: '/transactions', label: '流水', icon: 'list' },
  { path: '/statistics', label: '统计', icon: 'chart' },
  { path: '/settings', label: '设置', icon: 'settings' }
]

// 记录最后一次路由变更时间，用于拦截 Capacitor 幽灵点击
const lastRouteChangeTime = ref(Date.now())
watch(() => route.fullPath, () => {
  lastRouteChangeTime.value = Date.now()
})

const GHOST_CLICK_THRESHOLD = 300 // 路由变更后 300ms 内的点击视为幽灵点击

const navigateTo = (path) => {
  const elapsed = Date.now() - lastRouteChangeTime.value
  if (elapsed < GHOST_CLICK_THRESHOLD) {
    return
  }
  hapticFeedback.vibrate('tick')
  if (route.path !== path) {
    router.push(path)
  }
}
</script>

<style scoped>

/* 大屏幕时 TabBar 跟随容器 */
@media (min-width: 1024px) {
  .tab-bar {
    position: fixed;
    bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
    left: 50% !important;
    right: auto !important;
    transform: translateX(-50%);
    width: 100%;
    max-width: 800px;
    z-index: 100;
    pointer-events: auto;
    min-height: 64px;
    padding-bottom: 8px;
    background: var(--bg-glass);
    backdrop-filter: blur(24px) saturate(160%);
    border-top: 1px solid var(--border-color);
    border-radius: 0;
    display: flex;
    justify-content: space-around;
    align-items: center;
    box-shadow: 0 -1px 0 var(--border-color), 0 -12px 32px rgba(0, 0, 0, 0.10);
  }
}

/* 超大屏幕 */
@media (min-width: 1440px) {
  .tab-bar {
    max-width: 900px;
  }
}

/* 平板横屏和横屏手机适配 */
@media (max-height: 500px) and (orientation: landscape) {
  .tab-bar {
    position: fixed;
    bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    min-height: 56px !important;
    padding: 0 16px 6px !important;
    border-radius: var(--radius-2xl, 24px) var(--radius-2xl, 24px) 0 0;
    box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.15);
  }
  
  .tab-item {
    min-height: 48px;
    padding: 8px 16px;
    flex-direction: row;
    gap: 8px;
  }
  
  .tab-icon {
    width: 20px;
    height: 20px;
  }
  
  .tab-label {
    font-size: 13px;
  }
}

/* 平板适配 (768px - 1024px) */
@media (min-width: 768px) and (max-width: 1023px) {
  .tab-bar {
    position: fixed;
    bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
    left: 50%;
    transform: translateX(-50%);
    max-width: 768px;
    min-height: 64px;
    padding: 0 24px 8px;
  }
  
  .tab-item {
    max-width: 120px;
    min-height: 56px;
    padding: 8px 16px;
  }
  
  .tab-icon {
    width: 24px;
    height: 24px;
  }
  
  .tab-label {
    font-size: 13px;
    line-height: 18px;
  }
}

/* 小屏幕时 TabBar 固定在底部 - Material Design 3 样式 */
@media (max-width: 767px) {
  .tab-bar {
    position: fixed;
    bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
    left: 0 !important;
    right: 0 !important;
    width: 100%;
    z-index: 100;
    min-height: 64px;
    padding-bottom: 8px;
    background: var(--bg-glass);
    backdrop-filter: blur(24px) saturate(160%);
    -webkit-backdrop-filter: blur(24px) saturate(160%);
    border-top: 1px solid var(--border-color);
    display: flex;
    justify-content: space-around;
    align-items: center;
    box-shadow: 0 -1px 0 var(--border-color), 0 -12px 32px rgba(0, 0, 0, 0.10);
  }
}

.tab-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  text-decoration: none;
  color: var(--text-muted);
  transition: background 0.15s;
  cursor: pointer;
  flex: 1;
  max-width: 96px;
  border-radius: var(--radius-md);
}

/* 不再使用背景胶囊区分选中态：仅靠图标/文字颜色 + 字重 + 微上移 */
.tab-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5px 16px;
  min-width: 62px;
  background: none;
}

/* 图标样式 */
.tab-icon {
  width: 23px;
  height: 23px;
  margin-bottom: 2px;
  color: var(--text-muted);
  transition: color 0.18s ease, transform 0.22s var(--md-easing-standard);
}

.tab-item.active .tab-icon {
  color: var(--primary-color);
  transform: translateY(-1px) scale(1.06);
}

.tab-icon svg {
  width: 100%;
  height: 100%;
}

/* 文字样式 */
.tab-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  transition: color 0.18s ease;
}

.tab-item.active .tab-label {
  color: var(--primary-color);
  font-weight: 600;
}

/* 现代触摸反馈 - 按压缩放效果 */
.tab-item:active {
  transform: scale(0.96);
}

.tab-item {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

/* 禁用状态 */
.tab-item.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
