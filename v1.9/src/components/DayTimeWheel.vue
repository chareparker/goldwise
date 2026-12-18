<template>
  <transition name="dt-slide">
    <div v-if="show" class="wheel-overlay" @click.self.stop="onCancel">
      <div class="wheel-panel">
        <div class="wheel-header">
          <button class="wheel-btn wheel-btn-cancel" @click.stop="onCancel">取消</button>
          <span class="wheel-title">选择扣款时间</span>
          <button class="wheel-btn wheel-btn-confirm" @click.stop="onConfirm">确定</button>
        </div>
        <div class="wheel-labels">
          <div class="wheel-label">日</div>
          <div class="wheel-label">时</div>
          <div class="wheel-label">分</div>
        </div>
        <div class="wheel-body">
          <div class="wheel-columns">
            <div ref="dayRef" class="wheel-list" @scroll="onDayScroll">
              <div v-for="d in days" :key="d" class="wheel-item" :class="{ active: d === currentDay }">{{ d }}</div>
            </div>
            <div ref="hourRef" class="wheel-list" @scroll="onHourScroll">
              <div v-for="h in hours" :key="h" class="wheel-item" :class="{ active: h === currentHour }">{{ pad(h) }}</div>
            </div>
            <div ref="minuteRef" class="wheel-list" @scroll="onMinuteScroll">
              <div v-for="m in minutes" :key="m" class="wheel-item" :class="{ active: m === currentMinute }">{{ pad(m) }}</div>
            </div>
          </div>
          <div class="wheel-indicator"></div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'

const props = defineProps({
  show: { type: Boolean, default: false },
  day: { type: Number, default: 1 },
  hour: { type: Number, default: 9 },
  minute: { type: Number, default: 0 }
})
const emit = defineEmits(['update:show', 'confirm', 'cancel'])

const dayRef = ref(null)
const hourRef = ref(null)
const minuteRef = ref(null)

const ITEM_HEIGHT = 44

const currentDay = ref(props.day)
const currentHour = ref(props.hour)
const currentMinute = ref(props.minute)

const days = computed(() => {
  const list = []
  for (let d = 1; d <= 31; d++) list.push(d)
  return list
})
const hours = computed(() => {
  const list = []
  for (let h = 0; h <= 23; h++) list.push(h)
  return list
})
const minutes = computed(() => {
  const list = []
  for (let m = 0; m <= 59; m++) list.push(m)
  return list
})

const pad = (n) => String(n).padStart(2, '0')

const snapTo = (list, val, refEl, immediate = false) => {
  if (!refEl.value) return
  const idx = list.indexOf(val)
  if (idx < 0) return
  const top = idx * ITEM_HEIGHT
  if (immediate) {
    refEl.value.scrollTop = top
  } else {
    refEl.value.scrollTo({ top, behavior: 'smooth' })
  }
}

const detectSnap = (list, scrollTop) => {
  const idx = Math.round(scrollTop / ITEM_HEIGHT)
  const clamped = Math.max(0, Math.min(idx, list.length - 1))
  return list[clamped]
}

const onDayScroll = () => {
  nextTick(() => {
    if (!dayRef.value) return
    currentDay.value = detectSnap(days.value, dayRef.value.scrollTop)
  })
}
const onHourScroll = () => {
  nextTick(() => {
    if (!hourRef.value) return
    currentHour.value = detectSnap(hours.value, hourRef.value.scrollTop)
  })
}
const onMinuteScroll = () => {
  nextTick(() => {
    if (!minuteRef.value) return
    currentMinute.value = detectSnap(minutes.value, minuteRef.value.scrollTop)
  })
}

const onConfirm = () => {
  emit('confirm', { day: currentDay.value, hour: currentHour.value, minute: currentMinute.value })
  emit('update:show', false)
}
const onCancel = () => {
  emit('cancel')
  emit('update:show', false)
}

watch(() => props.show, async (val) => {
  if (!val) return
  currentDay.value = props.day || 1
  currentHour.value = props.hour ?? 9
  currentMinute.value = props.minute ?? 0
  await nextTick()
  snapTo(days.value, currentDay.value, dayRef, true)
  snapTo(hours.value, currentHour.value, hourRef, true)
  snapTo(minutes.value, currentMinute.value, minuteRef, true)
})
</script>

<style scoped>
.wheel-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.wheel-panel {
  width: 100%;
  max-width: 480px;
  background: var(--bg-primary, #1C1B1F);
  border-radius: 20px 20px 0 0;
  overflow: hidden;
  padding-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 16px));
}

.wheel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color, #333);
}

.wheel-title {
  font: 500 16px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-primary, #E6E1E5);
}

.wheel-btn {
  font: 500 15px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  background: none;
  border: none;
  padding: 4px 8px;
  cursor: pointer;
  min-width: 48px;
}

.wheel-btn-cancel { color: var(--text-muted, #999); }
.wheel-btn-confirm { color: var(--primary-color, #F59E0B); }

.wheel-labels {
  display: flex;
  padding: 4px 0;
  border-bottom: 1px solid var(--border-color, #222);
}

.wheel-label {
  flex: 1;
  text-align: center;
  font: 400 12px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-muted, #999);
}

.wheel-body {
  position: relative;
  height: 220px;
  overflow: hidden;
  background: var(--bg-primary, #1C1B1F);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
}

.wheel-columns {
  display: flex;
  height: 100%;
}

.wheel-list {
  flex: 1;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  padding: 88px 0;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.wheel-list::-webkit-scrollbar { display: none; }

.wheel-item {
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font: 400 18px/44px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-muted, #888);
  scroll-snap-align: center;
  user-select: none;
}

.wheel-item.active {
  color: var(--text-primary, #E6E1E5);
  font-weight: 500;
  font-size: 20px;
}

.wheel-indicator {
  position: absolute;
  top: 50%;
  left: 8px;
  right: 8px;
  height: 44px;
  transform: translateY(-50%);
  border-top: 1px solid var(--border-color, #444);
  border-bottom: 1px solid var(--border-color, #444);
  pointer-events: none;
}

/* 遮罩立即覆盖全屏、仅面板上滑：避免动画期间点击穿透 */
.dt-slide-enter-active,
.dt-slide-leave-active {
  transition: opacity 0.25s;
}

.dt-slide-enter-active .wheel-panel,
.dt-slide-leave-active .wheel-panel {
  transition: transform 0.25s ease;
}

.dt-slide-enter-from,
.dt-slide-leave-to { opacity: 0; }
.dt-slide-enter-from .wheel-panel,
.dt-slide-leave-to .wheel-panel { transform: translateY(100%); }
</style>
