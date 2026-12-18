<template>
  <transition name="slide-up">
    <div v-if="modelValue" class="drs-overlay" @pointerdown.self.prevent="onCancel">
      <div class="drs-panel">
        <div class="drs-header">
          <button class="drs-btn drs-btn-cancel" @click="onCancel">取消</button>
          <span class="drs-title">{{ title }}</span>
          <button class="drs-btn drs-btn-confirm" @click="onConfirm">确定</button>
        </div>
        <div class="drs-body">
          <div class="drs-quick">
            <button
              v-for="q in quickOptions"
              :key="q.key"
              class="drs-quick-btn"
              :class="{ active: draft.start === q.start && draft.end === q.end }"
              @click="applyQuick(q)"
            >{{ q.label }}</button>
          </div>
          <div class="drs-row" @click="openPicker('start')">
            <span class="drs-row-label">开始日期</span>
            <span class="drs-row-value">{{ draft.start || '请选择' }}</span>
            <span class="drs-row-arrow">›</span>
          </div>
          <div class="drs-row" @click="openPicker('end')">
            <span class="drs-row-label">结束日期</span>
            <span class="drs-row-value">{{ draft.end || '请选择' }}</span>
            <span class="drs-row-arrow">›</span>
          </div>
          <div class="drs-tip">结束日期不能早于开始日期，最长可选 2 年</div>
        </div>
        <div class="drs-footer">
          <button class="drs-reset-btn" @click="onReset">重置</button>
        </div>
      </div>
    </div>
  </transition>

  <DateTimeWheel
    v-model="showWheel"
    :model-datetime="wheelValue"
    :title="wheelTitle"
    date-only
    @confirm="onWheelConfirm"
  />
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import dayjs from 'dayjs'
import DateTimeWheel from './DateTimeWheel.vue'
import { useToast } from '../composables/useToast'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  start: { type: String, default: '' },
  end: { type: String, default: '' },
  title: { type: String, default: '选择时间范围' },
  /** 「重置」要回到的默认范围（当前月/当前账期） */
  defaultStart: { type: String, default: '' },
  defaultEnd: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const { showToast } = useToast()

// 范围上限：再大流水渲染和统计都会明显卡顿，这里直接卡住
const MAX_RANGE_DAYS = 731 // 约两年

const draft = ref({ start: props.start, end: props.end })
const showWheel = ref(false)
const pickingField = ref('start')

const fmt = (d) => d.format('YYYY-MM-DD')

// 常用范围快捷项
const quickOptions = computed(() => {
  const now = dayjs()
  const today = fmt(now)
  const monthStart = fmt(now.startOf('month'))
  const monthEnd = fmt(now.endOf('month'))
  return [
    { key: 'thisMonth', label: '本月', start: monthStart, end: monthEnd },
    { key: 'lastMonth', label: '上月', start: fmt(now.subtract(1, 'month').startOf('month')), end: fmt(now.subtract(1, 'month').endOf('month')) },
    { key: 'thisYear', label: '今年', start: fmt(now.startOf('year')), end: fmt(now.endOf('year')) },
    { key: 'today', label: '今天', start: today, end: today }
  ]
})

watch(() => props.modelValue, (val) => {
  if (val) {
    draft.value = {
      start: props.start || props.defaultStart,
      end: props.end || props.defaultEnd
    }
  }
})

const applyQuick = (q) => {
  draft.value = { start: q.start, end: q.end }
}

const wheelValue = computed(() => {
  const base = pickingField.value === 'start' ? draft.value.start : draft.value.end
  return (base ? dayjs(base) : dayjs()).format('YYYY-MM-DDT00:00')
})

const wheelTitle = computed(() => (pickingField.value === 'start' ? '选择开始日期' : '选择结束日期'))

const openPicker = (field) => {
  pickingField.value = field
  showWheel.value = true
}

const onWheelConfirm = (value) => {
  const picked = dayjs(String(value).slice(0, 10))
  if (!picked.isValid()) return
  const date = fmt(picked)
  if (pickingField.value === 'start') {
    draft.value.start = date
    // 选中的开始日期晚于结束日期时，把结束日期一起顺延，避免出现非法区间
    if (!draft.value.end || dayjs(draft.value.end).isBefore(picked)) draft.value.end = date
  } else {
    if (draft.value.start && picked.isBefore(dayjs(draft.value.start))) {
      // 结束日期早于开始日期：提示并按新结束日期回推开始日期
      showToast('结束日期不能早于开始日期，已同步调整')
      draft.value.start = date
    }
    draft.value.end = date
  }
  showWheel.value = false
}

const onReset = () => {
  draft.value = { start: props.defaultStart, end: props.defaultEnd }
}

const onCancel = () => {
  emit('update:modelValue', false)
}

const onConfirm = () => {
  const { start, end } = draft.value
  if (!start || !end) {
    showToast('请选择完整的时间范围')
    return
  }
  if (dayjs(end).isBefore(dayjs(start))) {
    showToast('结束日期不能早于开始日期')
    return
  }
  if (dayjs(end).diff(dayjs(start), 'day') + 1 > MAX_RANGE_DAYS) {
    showToast('时间范围最长 2 年，请缩小范围')
    return
  }
  emit('confirm', { start, end })
  emit('update:modelValue', false)
}
</script>

<style scoped>
.drs-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1900;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.drs-panel {
  width: 100%;
  max-width: 480px;
  background: var(--bg-primary, #1C1B1F);
  border-radius: 20px 20px 0 0;
  overflow: hidden;
  padding-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 16px));
}

.drs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color, #333);
}

.drs-title {
  font: 500 16px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-primary, #E6E1E5);
}

.drs-btn {
  font: 500 15px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  background: none;
  border: none;
  padding: 4px 8px;
  cursor: pointer;
  min-width: 48px;
}

.drs-btn-cancel { color: var(--text-muted, #999); }
.drs-btn-confirm { color: var(--primary-color, #F59E0B); }

.drs-body {
  padding: 12px 16px 4px;
}

.drs-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.drs-quick-btn {
  padding: 6px 14px;
  border: 1px solid var(--border-color, #333);
  border-radius: 20px;
  background: var(--bg-secondary, #2B2930);
  color: var(--text-primary, #E6E1E5);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.drs-quick-btn:active { transform: scale(0.95) }

.drs-quick-btn.active {
  background: var(--primary-color, #F59E0B);
  border-color: var(--primary-color, #F59E0B);
  color: #fff;
}

.drs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-color, #333);
  cursor: pointer;
}

.drs-row-label {
  font-size: 14px;
  color: var(--text-secondary, #CAC4D0);
}

.drs-row-value {
  flex: 1;
  text-align: right;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary, #E6E1E5);
}

.drs-row-arrow {
  margin-left: 6px;
  font-size: 16px;
  color: var(--text-disabled, #666);
}

.drs-tip {
  padding: 10px 0 2px;
  font-size: 12px;
  color: var(--text-muted, #999);
}

.drs-footer {
  padding: 12px 16px 16px;
  border-top: 1px solid var(--border-color, #333);
}

.drs-reset-btn {
  width: 100%;
  padding: 10px;
  border: 1px solid var(--border-color, #333);
  border-radius: var(--radius, 12px);
  background: var(--bg-secondary, #2B2930);
  color: var(--text-primary, #E6E1E5);
  font-size: 14px;
  cursor: pointer;
}

.drs-reset-btn:active { background: var(--bg-tertiary, #3A3740) }

.slide-up-enter-active,
.slide-up-leave-active {
  transition: opacity 0.25s;
}

.slide-up-enter-active .drs-panel,
.slide-up-leave-active .drs-panel {
  transition: transform 0.25s ease;
}

.slide-up-enter-from { opacity: 0; }
.slide-up-enter-from .drs-panel { transform: translateY(100%); }
.slide-up-leave-to { opacity: 0; }
.slide-up-leave-to .drs-panel { transform: translateY(100%); }
</style>
