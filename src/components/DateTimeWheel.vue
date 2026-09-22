<template>
  <transition name="slide-up">
    <div v-if="modelValue" class="wheel-overlay" @pointerdown.self.prevent="onCancel">
      <div class="wheel-panel">
        <div class="wheel-header">
          <button class="wheel-btn wheel-btn-cancel" @click="onCancel">取消</button>
          <span class="wheel-title">{{ title }}</span>
          <button class="wheel-btn wheel-btn-confirm" @click="onConfirm">确定</button>
        </div>
        <div class="wheel-labels">
          <div class="wheel-label">年</div>
          <div class="wheel-label">月</div>
          <div class="wheel-label">日</div>
          <div v-if="!dateOnly" class="wheel-label">时</div>
          <div v-if="!dateOnly" class="wheel-label">分</div>
        </div>
        <div class="wheel-body">
          <div class="wheel-columns">
            <div ref="yearRef" class="wheel-list" @scroll="onYearScroll">
              <div v-for="y in years" :key="y" class="wheel-item" :class="{ active: y === currentYear }">{{ y }}</div>
            </div>
            <div ref="monthRef" class="wheel-list" @scroll="onMonthScroll">
              <div v-for="m in months" :key="m" class="wheel-item" :class="{ active: m === currentMonth }">{{ pad(m) }}</div>
            </div>
            <div ref="dayRef" class="wheel-list" @scroll="onDayScroll">
              <div v-for="d in days" :key="d" class="wheel-item" :class="{ active: d === currentDay }">{{ pad(d) }}</div>
            </div>
            <div v-if="!dateOnly" ref="hourRef" class="wheel-list" @scroll="onHourScroll">
              <div v-for="h in hours" :key="h" class="wheel-item" :class="{ active: h === currentHour }">{{ pad(h) }}</div>
            </div>
            <div v-if="!dateOnly" ref="minuteRef" class="wheel-list" @scroll="onMinuteScroll">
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
  modelValue: { type: Boolean, default: false },
  modelDatetime: { type: String, default: '' },
  title: { type: String, default: '选择时间' },
  /** 只选年月日：隐藏「时/分」两列，确认结果仍是 YYYY-MM-DDTHH:mm 格式 */
  dateOnly: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel', 'update:modelDatetime'])

const yearRef = ref(null)
const monthRef = ref(null)
const dayRef = ref(null)
const hourRef = ref(null)
const minuteRef = ref(null)

const ITEM_HEIGHT = 44
const VISIBLE_ITEMS = 5
const BODY_HEIGHT = VISIBLE_ITEMS * ITEM_HEIGHT
const PAD = (BODY_HEIGHT - ITEM_HEIGHT) / 2

const now = new Date()
const currentYear = ref(now.getFullYear())
const currentMonth = ref(now.getMonth() + 1)
const currentDay = ref(now.getDate())
const currentHour = ref(now.getHours())
const currentMinute = ref(now.getMinutes())

const years = computed(() => {
  const list = []
  for (let y = now.getFullYear() - 50; y <= now.getFullYear() + 50; y++) list.push(y)
  return list
})
const months = computed(() => {
  const list = []
  for (let m = 1; m <= 12; m++) list.push(m)
  return list
})
const days = computed(() => {
  const d = new Date(currentYear.value, currentMonth.value, 0).getDate()
  const list = []
  for (let i = 1; i <= d; i++) list.push(i)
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

const formatOutput = () => {
  const y = String(currentYear.value).padStart(4, '0')
  const mo = String(currentMonth.value).padStart(2, '0')
  const d = String(currentDay.value).padStart(2, '0')
  const h = String(currentHour.value).padStart(2, '0')
  const mi = String(currentMinute.value).padStart(2, '0')
  return `${y}-${mo}-${d}T${h}:${mi}`
}

const clampDay = () => {
  const maxDay = new Date(currentYear.value, currentMonth.value, 0).getDate()
  if (currentDay.value > maxDay) {
    currentDay.value = maxDay
  }
}

const snapTo = (list, val, refEl, immediate = false) => {
  if (!refEl.value) return
  const idx = list.indexOf(val)
  if (idx < 0) return
  const scrollTo = idx * ITEM_HEIGHT
  if (immediate) {
    refEl.value.scrollTop = scrollTo
  } else {
    refEl.value.scrollTo({ top: scrollTo, behavior: 'smooth' })
  }
}

const detectSnap = (list, scrollTop) => {
  const idx = Math.round(scrollTop / ITEM_HEIGHT)
  const clamped = Math.max(0, Math.min(idx, list.length - 1))
  return list[clamped]
}

const onYearScroll = () => {
  nextTick(() => {
    if (!yearRef.value) return
    const val = detectSnap(years.value, yearRef.value.scrollTop)
    if (currentYear.value !== val) {
      currentYear.value = val
      clampDay()
      nextTick(() => snapTo(days.value, currentDay.value, dayRef, true))
      emit('update:modelDatetime', formatOutput())
    }
  })
}
const onMonthScroll = () => {
  nextTick(() => {
    if (!monthRef.value) return
    const val = detectSnap(months.value, monthRef.value.scrollTop)
    if (currentMonth.value !== val) {
      currentMonth.value = val
      clampDay()
      nextTick(() => snapTo(days.value, currentDay.value, dayRef, true))
      emit('update:modelDatetime', formatOutput())
    }
  })
}
const onDayScroll = () => {
  nextTick(() => {
    if (!dayRef.value) return
    const val = detectSnap(days.value, dayRef.value.scrollTop)
    if (currentDay.value !== val) {
      currentDay.value = val
      emit('update:modelDatetime', formatOutput())
    }
  })
}
const onHourScroll = () => {
  nextTick(() => {
    if (!hourRef.value) return
    const val = detectSnap(hours.value, hourRef.value.scrollTop)
    if (currentHour.value !== val) {
      currentHour.value = val
      emit('update:modelDatetime', formatOutput())
    }
  })
}
const onMinuteScroll = () => {
  nextTick(() => {
    if (!minuteRef.value) return
    const val = detectSnap(minutes.value, minuteRef.value.scrollTop)
    if (currentMinute.value !== val) {
      currentMinute.value = val
      emit('update:modelDatetime', formatOutput())
    }
  })
}

const onConfirm = () => {
  emit('confirm', formatOutput())
  emit('update:modelValue', false)
}

const onCancel = () => {
  emit('cancel')
  emit('update:modelValue', false)
}

const parseDatetime = (str) => {
  if (!str) return
  const parts = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!parts) return
  currentYear.value = parseInt(parts[1])
  currentMonth.value = parseInt(parts[2])
  currentDay.value = parseInt(parts[3])
  currentHour.value = parseInt(parts[4])
  currentMinute.value = parseInt(parts[5])
  clampDay()
}

watch(() => props.modelValue, async (val) => {
  if (val) {
    if (props.modelDatetime) parseDatetime(props.modelDatetime)
    await nextTick()
    snapTo(years.value, currentYear.value, yearRef, true)
    snapTo(months.value, currentMonth.value, monthRef, true)
    snapTo(days.value, currentDay.value, dayRef, true)
    snapTo(hours.value, currentHour.value, hourRef, true)
    snapTo(minutes.value, currentMinute.value, minuteRef, true)
  }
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

.slide-up-enter-active,
.slide-up-leave-active {
  transition: opacity 0.25s, transform 0.25s;
}

.slide-up-enter-active .wheel-panel,
.slide-up-leave-active .wheel-panel {
  transition: transform 0.25s ease;
}

.slide-up-enter-from { opacity: 0; }
.slide-up-enter-from .wheel-panel { transform: translateY(100%); }
.slide-up-leave-to { opacity: 0; }
.slide-up-leave-to .wheel-panel { transform: translateY(100%); }
</style>
