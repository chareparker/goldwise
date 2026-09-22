<template>
  <div v-if="modelValue" class="ymw-overlay" @pointerdown.self.prevent="$emit('cancel')">
    <div class="ymw-panel">
      <div class="ymw-header">
        <button class="ymw-btn ymw-btn-cancel" @click="$emit('cancel')">取消</button>
        <span class="ymw-title">{{ title }}</span>
        <button class="ymw-btn ymw-btn-confirm" @click="onConfirm">确定</button>
      </div>
      <div class="ymw-labels">
        <div class="ymw-label">年份</div>
        <div class="ymw-label">月份</div>
      </div>
      <div class="ymw-body">
        <div class="ymw-columns">
          <WheelPicker ref="yearWheelRef" :items="yearItems" v-model="draftYear" />
          <WheelPicker ref="monthWheelRef" :items="monthItems" v-model="draftMonth" />
        </div>
        <div class="ymw-indicator"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import WheelPicker from './WheelPicker.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  year: { type: [String, Number], default: () => new Date().getFullYear() },
  month: { type: [String, Number], default: () => new Date().getMonth() + 1 },
  title: { type: String, default: '选择时间' }
})

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel'])

const yearWheelRef = ref(null)
const monthWheelRef = ref(null)

const draftYear = ref(Number(props.year))
const draftMonth = ref(props.month)

const yearItems = computed(() => {
  const list = []
  for (let y = 2000; y <= 2100; y++) {
    list.push({ label: y + '年', value: y })
  }
  return list
})

const monthItems = computed(() => [
  { label: '全年', value: 'all' },
  { label: '1月', value: 1 }, { label: '2月', value: 2 },
  { label: '3月', value: 3 }, { label: '4月', value: 4 },
  { label: '5月', value: 5 }, { label: '6月', value: 6 },
  { label: '7月', value: 7 }, { label: '8月', value: 8 },
  { label: '9月', value: 9 }, { label: '10月', value: 10 },
  { label: '11月', value: 11 }, { label: '12月', value: 12 }
])

const onConfirm = () => {
  emit('confirm', { year: draftYear.value, month: draftMonth.value })
  emit('update:modelValue', false)
}

watch(() => props.modelValue, async (val) => {
  if (val) {
    draftYear.value = Number(props.year)
    draftMonth.value = props.month === 'all' ? 'all' : Number(props.month)
    await nextTick()
    yearWheelRef.value?.snapTo(draftYear.value)
    monthWheelRef.value?.snapTo(draftMonth.value)
  }
})
</script>

<style scoped>
.ymw-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.ymw-panel {
  width: 100%;
  max-width: 480px;
  background: var(--bg-primary);
  border-radius: 20px 20px 0 0;
  overflow: hidden;
  padding-bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 16px));
}

.ymw-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-color);
}

.ymw-title {
  font: 500 16px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-primary);
}

.ymw-btn {
  font: 500 15px/24px 'Roboto', 'Noto Sans SC', sans-serif;
  background: none;
  border: none;
  padding: 4px 8px;
  cursor: pointer;
  min-width: 48px;
}

.ymw-btn-cancel { color: var(--text-muted) }
.ymw-btn-confirm { color: var(--primary-color) }

.ymw-labels {
  display: flex;
  padding: 4px 0;
  border-bottom: 1px solid var(--border-color);
}

.ymw-label {
  flex: 1;
  text-align: center;
  font: 400 12px/20px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-muted);
}

.ymw-body {
  position: relative;
  height: 220px;
  overflow: hidden;
  background: var(--bg-primary);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%);
}

.ymw-columns {
  display: flex;
  height: 100%;
}

.ymw-indicator {
  position: absolute;
  top: 50%;
  left: 8px;
  right: 8px;
  height: 44px;
  transform: translateY(-50%);
  border-top: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
  pointer-events: none;
}
</style>
