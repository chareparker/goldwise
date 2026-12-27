<template>
  <transition name="picker-slide">
    <div v-if="show" class="picker-overlay" @click.self.stop="$emit('update:show', false)">
      <div class="picker-content category-picker-content">
        <div class="sheet-handle"></div>
        <div class="picker-header">
          <span>选择分类</span>
          <div class="header-actions">
            <button v-if="showManage" class="header-btn" @click.stop="$emit('manage')" title="管理分类">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
            <button class="close-btn" @click.stop="$emit('update:show', false)">✕</button>
          </div>
        </div>
        <div v-if="recentCategories.length > 0" class="recent-categories">
          <div class="recent-title">近期使用过的</div>
          <div class="recent-grid">
            <button
              v-for="child in recentCategories"
              :key="'recent-' + child.id"
              type="button"
              class="recent-category-item"
              :class="{ active: isSelected(child) }"
              @click="selectChild(child, parentOf(child))"
            >
              <span class="recent-icon" v-html="categoryIcon(child)"></span>
              <span class="recent-name">{{ child.name }}</span>
            </button>
          </div>
        </div>
        <div class="category-picker-body">
          <div ref="sidebarRef" class="parent-category-sidebar">
            <div v-for="category in grouped" :key="category.id" class="parent-category-item" :class="{ active: activeParent && activeParent.id === category.id }" @click="selectParent(category)">
              <div class="parent-icon-small" v-html="categoryIcon(category)"></div>
              <span>{{ category.name }}</span>
            </div>
          </div>
          <div class="child-category-scroll" @scroll="onScroll">
            <div v-for="parent in grouped" :key="parent.id" :id="sectionId(parent.id)" class="parent-section">
              <div class="parent-section-header">
                <div class="parent-section-icon" v-html="categoryIcon(parent)"></div>
                <span class="parent-section-name">{{ parent.name }}</span>
                <div class="parent-section-divider"></div>
              </div>
              <div class="child-category-grid">
                <div v-for="child in parent.children" :key="child.id" class="category-item" :class="{ active: isSelected(child) }" @click="selectChild(child, parent)">
                  <div class="child-icon" v-html="categoryIcon(child)"></div>
                  <span>{{ child.name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { getIconByKey, defaultIcon } from '../utils/icons'

const props = defineProps({
  show: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
  /** 分类类型：expense / income */
  type: { type: String, default: 'expense' },
  selectedId: { type: [Number, String], default: null },
  /** 最近使用过的分类 id（按时间倒序），顶部取前 6 个展示 */
  recentIds: { type: Array, default: () => [] },
  /** 是否显示右上角"管理分类"入口 */
  showManage: { type: Boolean, default: true }
})
const emit = defineEmits(['update:show', 'select', 'manage'])

// 实例内唯一 id 前缀，避免多实例同时存在时锚点冲突
const uid = Math.random().toString(36).slice(2, 8)
const sectionId = (id) => `cp-section-${uid}-${id}`

const sidebarRef = ref(null)
const activeParent = ref(null)

const grouped = computed(() => {
  const type = props.type
  const parents = props.categories.filter((c) => c.type === type
    && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0))
  return parents.map((parent) => ({
    ...parent,
    children: props.categories.filter((c) => c.type === type && Number(c.parent_id) === Number(parent.id))
  }))
})

const isSelected = (child) => props.selectedId != null && Number(child.id) === Number(props.selectedId)

// 「近期使用过的」：只列当前收支类型下仍存在、可选的二级分类，最多 6 个
const recentCategories = computed(() => {
  const byId = new Map(props.categories.map((c) => [Number(c.id), c]))
  const result = []
  for (const id of props.recentIds || []) {
    const cat = byId.get(Number(id))
    if (!cat) continue
    if (cat.type !== props.type) continue
    if (cat.parent_id === null || cat.parent_id === undefined || Number(cat.parent_id) === 0) continue
    if (result.some((c) => Number(c.id) === Number(cat.id))) continue
    result.push(cat)
    if (result.length >= 6) break
  }
  return result
})

const parentOf = (child) => {
  return props.categories.find((c) => Number(c.id) === Number(child.parent_id)) || { name: '' }
}

const categoryIcon = (category) => {
  if (category.custom_icon) {
    return `<img src="${category.custom_icon}" class="category-icon-img" />`
  }
  const iconKey = category.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey)
    if (icon && icon.svg) return icon.svg
  }
  return defaultIcon.svg
}

const selectParent = (category) => {
  activeParent.value = category
  const el = document.getElementById(sectionId(category.id))
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const onScroll = (e) => {
  const container = e.target
  const viewportCenter = container.scrollTop + container.clientHeight / 2
  let currentParent = null
  let minDistance = Infinity
  for (const parent of grouped.value) {
    const el = document.getElementById(sectionId(parent.id))
    if (el) {
      const center = el.offsetTop + el.offsetHeight / 2
      const distance = Math.abs(viewportCenter - center)
      if (distance < minDistance) {
        minDistance = distance
        currentParent = parent
      }
    }
  }
  if (currentParent && (!activeParent.value || activeParent.value.id !== currentParent.id)) {
    activeParent.value = currentParent
    nextTick(() => {
      const sidebar = sidebarRef.value
      const activeItem = sidebar && sidebar.querySelector('.parent-category-item.active')
      if (sidebar && activeItem) {
        const sidebarRect = sidebar.getBoundingClientRect()
        const itemRect = activeItem.getBoundingClientRect()
        if (itemRect.top < sidebarRect.top + 10 || itemRect.bottom > sidebarRect.bottom - 10) {
          activeItem.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }
    })
  }
}

const selectChild = (child, parent) => {
  emit('select', child, parent)
}

watch(() => props.show, (v) => {
  if (!v) return
  const list = grouped.value
  if (list.length > 0) {
    const withSelected = list.find((p) => p.children.some((c) => isSelected(c)))
    activeParent.value = withSelected || list[0]
  } else {
    activeParent.value = null
  }
})
</script>

<style scoped>
/* 遮罩层级高于记账页的分期弹窗(300)，保证在分期弹窗内打开时可覆盖其上 */
.picker-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(6, 9, 16, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 400; display: flex; align-items: flex-end }
.picker-content { width: 100%; max-width: 768px; margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px)); background-color: var(--bg-primary); border-radius: var(--radius-2xl) var(--radius-2xl) 0 0; max-height: 85vh; overflow-y: auto; -webkit-overflow-scrolling: touch }
.sheet-handle { width: 40px; height: 4px; border-radius: var(--radius-full); background: var(--border-strong); margin: 10px auto 2px }
.picker-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px 14px; font-size: 17px; font-weight: 600; letter-spacing: 0.01em }
.header-actions { display: flex; gap: 6px; align-items: center }
.header-btn { min-width: 44px; min-height: 44px; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); border: none; border-radius: var(--radius-sm); color: var(--primary-color); cursor: pointer; transition: all 0.2s ease; -webkit-tap-highlight-color: transparent; touch-action: manipulation }
.header-btn:active { transform: scale(0.94) }
.header-btn svg { width: 20px; height: 20px; stroke-width: 2 }
.close-btn { width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; background: var(--bg-tertiary); border: none; border-radius: var(--radius-sm); color: var(--text-secondary); font-size: 17px; cursor: pointer; transition: all 0.2s ease; -webkit-tap-highlight-color: transparent; margin-left: 4px }
.close-btn:active { transform: scale(0.94) }
.category-picker-content { display: flex; flex-direction: column; max-height: 85vh }

/* 近期使用过的：分类选择最上方的快捷入口 */
.recent-categories { flex-shrink: 0; padding: 0 16px 10px; border-bottom: 1px solid var(--border-color); margin-bottom: 6px }
.recent-title { font-size: 12px; font-weight: 500; color: var(--text-muted); padding: 2px 0 8px }
.recent-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px }
.recent-category-item { display: flex; align-items: center; gap: 6px; min-width: 0; height: 38px; padding: 0 10px; background-color: var(--bg-tertiary); border: none; border-radius: var(--radius-md); color: var(--text-primary); font-size: 12px; font-weight: 500; cursor: pointer; text-align: left; transition: background-color 0.16s ease, transform 0.16s ease; -webkit-tap-highlight-color: transparent }
.recent-category-item:active { transform: scale(0.96) }
.recent-category-item.active { background-color: var(--primary-color); color: var(--on-primary); font-weight: 600 }
.recent-icon { width: 20px; height: 20px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: var(--text-secondary) }
.recent-category-item.active .recent-icon { color: var(--on-primary) }
.recent-icon :deep(img) { width: 100%; height: 100%; object-fit: contain }
.recent-name { min-width: 0; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
/* 超窄屏（320px）三列放不下四个字，改两列保证分类名完整可读 */
@media (max-width: 350px) {
  .recent-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) }
}

.category-picker-body { display: flex; flex: 1; overflow: hidden; min-height: 0 }
.parent-category-sidebar { width: 92px; background-color: transparent; overflow-y: auto; flex-shrink: 0; padding: 0 6px }
.parent-category-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 11px 6px; font-size: 11px; color: var(--text-secondary); cursor: pointer; transition: all 0.2s; border-radius: var(--radius-md); text-align: center }
.parent-category-item.active { background-color: var(--primary-soft); color: var(--primary-color); font-weight: 600 }
.parent-icon-small { width: 22px; height: 22px; display: flex; align-items: center; justify-content: center }
.child-category-scroll { flex: 1; overflow-y: auto; padding: 4px 12px 12px }
.parent-section { margin-bottom: 16px }
.parent-section:last-child { margin-bottom: 0 }
/* 分组标题跟随内容一起滚动：之前做成 sticky 会在顶部变成一条悬浮白条，下面二级分类滑过时视觉上透出来 */
.parent-section-header { display: flex; align-items: center; gap: 8px; padding: 8px 0; margin-bottom: 8px }
.parent-section-icon { width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; color: var(--text-muted) }
.parent-section-name { font-size: 13px; font-weight: 600; letter-spacing: 0.02em; color: var(--text-secondary); white-space: nowrap }
.parent-section-divider { flex: 1; height: 1px; background: linear-gradient(to right, var(--border-color), transparent); margin-left: 4px }
.child-category-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px }
.category-item { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 12px 6px; text-align: center; background-color: var(--bg-tertiary); border-radius: var(--radius-md); font-size: 12px; font-weight: 500; cursor: pointer; transition: background-color 0.18s ease, transform 0.18s ease; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.category-item:active { transform: scale(0.96) }
.category-item.active { background-color: var(--primary-color); color: var(--on-primary); font-weight: 600 }
.child-icon { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; color: var(--text-secondary) }
.category-item.active .child-icon { color: var(--on-primary) }
.child-icon :deep(img) { width: 100%; height: 100%; object-fit: contain }
:deep(.category-icon-img) { width: 100%; height: 100%; object-fit: contain }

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
