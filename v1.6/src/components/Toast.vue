<template>
  <transition name="toast-pop">
    <div v-if="visible" class="toast-wrap" role="status" aria-live="polite">
      <div class="toast" :class="type">
        <span class="toast-badge">
          <svg v-if="type === 'success'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <svg v-else-if="type === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
          <svg v-else-if="type === 'warning'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="8" x2="12" y2="13" />
            <line x1="12" y1="16.5" x2="12.01" y2="16.5" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="11" x2="12" y2="16" />
            <line x1="12" y1="7.5" x2="12.01" y2="7.5" />
          </svg>
        </span>
        <span class="toast-message">{{ message }}</span>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref } from 'vue'

const visible = ref(false)
const message = ref('')
const type = ref('info')
let timer = null

const showToast = (msg, toastType = 'info', duration = 3000) => {
  message.value = msg
  type.value = toastType

  if (timer) clearTimeout(timer)
  visible.value = true

  timer = setTimeout(() => {
    visible.value = false
  }, duration)
}

defineExpose({ showToast })
</script>

<style scoped>
.toast-wrap {
  position: fixed;
  bottom: calc(92px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px)));
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  justify-content: center;
  width: calc(100% - 40px);
  max-width: 420px;
  pointer-events: none;
}

/* 磨砂玻璃浮层：以明度+模糊制造纵深，取代原来的纯色块 */
.toast {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  padding: 12px 18px 12px 12px;
  border-radius: var(--radius-xl);
  background: rgba(24, 26, 32, 0.86);
  color: #F7F8FA;
  border: 1px solid rgba(255, 255, 255, 0.10);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.32), 0 1px 2px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: 0.01em;
}

.toast-message {
  flex: 1;
  min-width: 0;
}

/* 图标徽标：圆形色块 + 白色线性图标 */
.toast-badge {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-badge svg {
  width: 15px;
  height: 15px;
}

.toast.success .toast-badge { background: #2ED47A; color: #06231A; }
.toast.error .toast-badge { background: #FF6B6B; color: #2A0A0C; }
.toast.warning .toast-badge { background: #E0A63A; color: #17110A; }
.toast.info .toast-badge { background: rgba(255, 255, 255, 0.16); color: #F7F8FA; }

/* 轻量弹出：上浮 + 淡入 + 微缩放 */
.toast-pop-enter-active {
  transition: opacity 0.24s var(--md-easing-standard), transform 0.32s var(--md-easing-emphasized-decelerate);
}
.toast-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.toast-pop-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(14px) scale(0.96);
}
.toast-pop-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(6px) scale(0.98);
}
</style>
