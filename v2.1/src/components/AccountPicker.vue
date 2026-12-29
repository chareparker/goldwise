<template>
  <transition name="picker-slide">
    <div v-if="show" class="picker-overlay" @click.self.stop="$emit('update:show', false)">
      <div class="picker-content">
        <div class="sheet-handle"></div>
        <div class="picker-header">
          <span>选择账户</span>
          <button class="close-btn" @click.stop="$emit('update:show', false)">✕</button>
        </div>
        <div class="account-list">
          <div v-for="account in accounts" :key="account.id" class="account-item" :class="{ active: isSelected(account) }" @click="$emit('select', account)">
            <span class="account-icon" v-html="accountIcon(account)"></span>
            <span class="account-name">{{ account.name }}</span>
            <span class="account-balance">¥{{ account.balance }}</span>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { getIconByKey, defaultIcon } from '../utils/icons'

const props = defineProps({
  show: { type: Boolean, default: false },
  accounts: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null }
})
defineEmits(['update:show', 'select'])

const isSelected = (account) => props.selectedId != null && Number(account.id) === Number(props.selectedId)

const accountIcon = (account) => {
  if (!account) return ''
  if (account.custom_icon) {
    return `<img src="${account.custom_icon}" class="category-icon-img" />`
  }
  const iconKey = account.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey)
    if (icon && icon.svg) return icon.svg
  }
  return defaultIcon.svg
}
</script>

<style scoped>
/* 遮罩层级高于记账页的分期弹窗(300)，保证在分期弹窗内打开时可覆盖其上 */
.picker-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(6, 9, 16, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 400; display: flex; align-items: flex-end }
.picker-content { width: 100%; max-width: 768px; margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px)); background-color: var(--bg-primary); border-radius: var(--radius-2xl) var(--radius-2xl) 0 0; max-height: 85vh; overflow-y: auto; -webkit-overflow-scrolling: touch }
.sheet-handle { width: 40px; height: 4px; border-radius: var(--radius-full); background: var(--border-strong); margin: 10px auto 2px }
.picker-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px 14px; font-size: 17px; font-weight: 600; letter-spacing: 0.01em }
.close-btn { width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); border: none; border-radius: var(--radius-sm); color: var(--text-secondary); font-size: 17px; cursor: pointer; transition: all 0.2s ease; -webkit-tap-highlight-color: transparent; margin-left: 4px }
.close-btn:active { transform: scale(0.94) }
.account-list { padding: 4px 12px 16px; display: flex; flex-direction: column; gap: 8px }
.account-item { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: var(--radius-md); background: var(--bg-tertiary); cursor: pointer; transition: background-color 0.18s ease, transform 0.18s ease }
.account-item:active { transform: scale(0.98) }
.account-item.active { background: var(--primary-soft) }
.account-icon { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--primary-color) }
.account-icon :deep(img) { width: 30px; height: 30px; object-fit: contain; border-radius: 8px }
.account-name { font-size: 15px; font-weight: 500; flex: 1 }
.account-balance { font-size: 14px; color: var(--text-muted); font-variant-numeric: tabular-nums }

/* 遮罩立即覆盖全屏、仅面板上滑：避免动画期间点击穿透 */
.picker-slide-enter-active,
.picker-slide-leave-active { transition: opacity 0.25s; }
.picker-slide-enter-from,
.picker-slide-leave-to { opacity: 0; }
.picker-slide-enter-active .picker-content,
.picker-slide-leave-active .picker-content { transition: transform 0.25s ease; }
.picker-slide-enter-from .picker-content,
.picker-slide-leave-to .picker-content { transform: translateY(100%); }
</style>
