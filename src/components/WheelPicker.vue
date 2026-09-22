<template>
  <div ref="wheelRef" class="simple-wheel-list" @scroll="onScroll">
    <div
      v-for="item in items"
      :key="getKey(item)"
      class="simple-wheel-item"
      :class="{ active: isActive(item) }"
    >{{ getLabel(item) }}</div>
  </div>
</template>

<script setup>
import { ref, nextTick, watch, onMounted } from 'vue'

const props = defineProps({
  items: { type: Array, required: true },
  modelValue: { required: true },
  labelKey: { type: String, default: 'label' },
  valueKey: { type: String, default: 'value' }
})

const emit = defineEmits(['update:modelValue'])

const wheelRef = ref(null)
const ITEM_HEIGHT = 44

const getKey = (item) => typeof item === 'object' ? (item[props.valueKey] ?? item[props.labelKey]) : item
const getLabel = (item) => typeof item === 'object' ? item[props.labelKey] : String(item)
const getValue = (item) => typeof item === 'object' ? item[props.valueKey] : item

const isActive = (item) => {
  return getValue(item) == props.modelValue
}

const detectSnap = (scrollTop) => {
  const idx = Math.round(scrollTop / ITEM_HEIGHT)
  const clamped = Math.max(0, Math.min(idx, props.items.length - 1))
  return props.items[clamped]
}

let scrolling = false
const onScroll = () => {
  if (scrolling) return
  scrolling = true
  requestAnimationFrame(() => {
    if (!wheelRef.value) { scrolling = false; return }
    const val = detectSnap(wheelRef.value.scrollTop)
    const v = getValue(val)
    if (v != props.modelValue) {
      emit('update:modelValue', v)
    }
    scrolling = false
  })
}

const snapTo = (val) => {
  if (!wheelRef.value) return
  const idx = props.items.findIndex((item) => getValue(item) == val)
  if (idx < 0) return
  requestAnimationFrame(() => {
    if (!wheelRef.value) return
    wheelRef.value.scrollTop = idx * ITEM_HEIGHT
  })
}

watch(() => props.modelValue, (val) => {
  snapTo(val)
})

onMounted(() => {
  if (props.modelValue != null) {
    snapTo(props.modelValue)
  }
})

defineExpose({ snapTo })
</script>

<style scoped>
.simple-wheel-list {
  flex: 1;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  padding: 88px 0;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.simple-wheel-list::-webkit-scrollbar { display: none }

.simple-wheel-item {
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font: 400 18px/44px 'Roboto', 'Noto Sans SC', sans-serif;
  color: var(--text-muted);
  scroll-snap-align: center;
  user-select: none;
  white-space: nowrap;
  padding: 0 4px;
}

.simple-wheel-item.active {
  color: var(--text-primary);
  font-weight: 500;
  font-size: 20px;
}
</style>
