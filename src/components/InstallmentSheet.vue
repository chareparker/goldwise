<template>
  <transition name="inst-slide">
      <div v-if="show" class="inst-overlay" @click.self.stop="$emit('update:show', false)">
        <div class="inst-sheet">
          <div class="sheet-handle"></div>
          <div class="inst-header">
            <span>{{ isFromVoice ? '语音识别到分期' : '创建分期' }}</span>
            <button class="inst-close" @click.stop="$emit('update:show', false)">✕</button>
          </div>

          <div class="form-section">
            <div class="form-row">
              <span class="form-label">名称</span>
              <input v-model="form.name" class="form-input-inline" placeholder="如：手机分期" maxlength="20" enterkeyhint="done" />
            </div>
            <div class="form-row" @click="showCategoryPicker = true">
              <span class="form-label">分类</span>
              <span class="form-value" :class="{ placeholder: !selectedCategory }">{{ selectedCategory ? selectedCategory.name : '请选择分类' }}</span>
              <span class="arrow">›</span>
            </div>
            <div class="form-row" @click="showAccountPicker = true">
              <span class="form-label">账户</span>
              <span class="form-value" :class="{ placeholder: !selectedAccount }">
                <span class="account-icon-small" v-if="selectedAccount" v-html="accountIcon(selectedAccount)"></span>{{ selectedAccount ? selectedAccount.name : '请选择账户' }}
              </span>
              <span class="arrow">›</span>
            </div>
            <div class="form-row">
              <span class="form-label">每期金额</span>
              <input v-model.number="form.amountPerPeriod" type="number" class="form-input-inline" placeholder="如：600" min="0" step="0.01" enterkeyhint="done" />
              <span class="inst-unit">元</span>
            </div>
            <div class="form-row">
              <span class="form-label">期数</span>
              <input v-model.number="form.periods" type="number" class="form-input-inline" placeholder="如：24" min="1" max="120" enterkeyhint="done" />
              <span class="inst-unit">期</span>
            </div>
            <div class="form-row" @click="showStartPicker = true">
              <span class="form-label">起始日期</span>
              <span class="form-value">{{ formatDate(form.startDate) }}</span>
              <span class="arrow">›</span>
            </div>
            <div class="form-row" @click="showDayPicker = true">
              <span class="form-label">还款日</span>
              <span class="form-value">每月 {{ form.dayOfMonth }} 号 {{ pad(form.hour) }}:{{ pad(form.minute) }}</span>
              <span class="arrow">›</span>
            </div>
          </div>

          <div v-if="form.amountPerPeriod > 0 && form.periods > 0" class="inst-preview">
            共 <b>{{ form.periods }}</b> 期 × <b>¥{{ Number(form.amountPerPeriod).toFixed(2) }}</b> = <b>¥{{ total.toFixed(2) }}</b>
            <br />每月 {{ form.dayOfMonth }} 号 {{ pad(form.hour) }}:{{ pad(form.minute) }} 扣款，首期 {{ firstDate }}
          </div>

          <div class="inst-actions">
            <button class="inst-btn cancel" @click.stop="$emit('update:show', false)">取消</button>
            <button class="inst-btn confirm" :disabled="!canCreate" @click.stop="onConfirm">
              确认生成 {{ form.periods || 0 }} 条
            </button>
          </div>
        </div>
      </div>
    </transition>

    <CategoryPicker
      v-model:show="showCategoryPicker"
      :categories="categories"
      type="expense"
      :selected-id="form.categoryId"
      :show-manage="false"
      @select="onCategoryPicked"
    />
    <AccountPicker
      v-model:show="showAccountPicker"
      :accounts="accounts"
      :selected-id="form.accountId"
      @select="onAccountPicked"
    />
    <DayTimeWheel
      v-model:show="showDayPicker"
      :day="form.dayOfMonth"
      :hour="form.hour"
      :minute="form.minute"
      @confirm="onTimePicked"
    />
    <DateTimeWheel
      v-model="showStartPicker"
      :model-datetime="form.startDate + 'T00:00'"
      title="选择起始日期"
      date-only
      @confirm="onStartDatePicked"
    />
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import dayjs from 'dayjs'
import { createInstallment, buildSchedule } from '../services/installmentService'
import { useUiStore } from '../stores/ui'
import { getIconByKey, defaultIcon } from '../utils/icons'
import CategoryPicker from './CategoryPicker.vue'
import AccountPicker from './AccountPicker.vue'
import DayTimeWheel from './DayTimeWheel.vue'
import DateTimeWheel from './DateTimeWheel.vue'

const props = defineProps({
  show: Boolean,
  categories: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  defaultCategoryId: { type: [Number, String], default: null },
  defaultAccountId: { type: [Number, String], default: null },
  /** 语音识别到的分期意图预填 */
  voiceIntent: { type: Object, default: null },
  isFromVoice: { type: Boolean, default: false }
})
const emit = defineEmits(['update:show', 'created'])
const ui = useUiStore()

const showCategoryPicker = ref(false)
const showAccountPicker = ref(false)
const showDayPicker = ref(false)
const showStartPicker = ref(false)

const today = () => dayjs().format('YYYY-MM-DD')

const form = ref({
  name: '',
  categoryId: null,
  accountId: null,
  amountPerPeriod: null,
  periods: null,
  startDate: today(),
  dayOfMonth: new Date().getDate(),
  hour: 9,
  minute: 0
})

const selectedCategory = computed(() =>
  props.categories.find((c) => Number(c.id) === Number(form.value.categoryId)) || null
)
const selectedAccount = computed(() =>
  props.accounts.find((a) => Number(a.id) === Number(form.value.accountId)) || null
)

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

const pad = (n) => String(n ?? 0).padStart(2, '0')
const formatDate = (d) => dayjs(d).format('YYYY-MM-DD')

const total = computed(() => (form.value.amountPerPeriod || 0) * (form.value.periods || 0))

// 起始日期只是一个下界：首期落在「起始日期所在月」的还款日，若已过则顺延到下个月
const startDate = computed(() => form.value.startDate || today())
const firstDate = computed(() => buildSchedule(startDate.value, 1, form.value.dayOfMonth || 1)[0])

const canCreate = computed(() => {
  return form.value.amountPerPeriod > 0 && form.value.periods > 0 && form.value.accountId != null
})

watch(
  () => props.show,
  (v) => {
    if (!v) return
    const intent = props.voiceIntent
    form.value = {
      name: intent?.name || '',
      categoryId: props.defaultCategoryId != null ? Number(props.defaultCategoryId) : null,
      accountId: props.defaultAccountId != null ? Number(props.defaultAccountId) : null,
      amountPerPeriod: intent?.amountPerPeriod != null ? Number(intent.amountPerPeriod) : null,
      periods: intent?.periods != null ? Number(intent.periods) : null,
      startDate: today(),
      dayOfMonth: intent?.dayOfMonth || new Date().getDate(),
      hour: 9,
      minute: 0
    }
    if (!form.value.name && selectedCategory.value) {
      form.value.name = selectedCategory.value.name + '分期'
    }
  }
)

const onCategoryPicked = (child) => {
  form.value.categoryId = child.id
  if (!form.value.name) form.value.name = child.name + '分期'
  showCategoryPicker.value = false
}

const onAccountPicked = (account) => {
  form.value.accountId = account.id
  showAccountPicker.value = false
}

const onTimePicked = ({ day, hour, minute }) => {
  form.value.dayOfMonth = day
  form.value.hour = hour
  form.value.minute = minute
  showDayPicker.value = false
}

const onStartDatePicked = (value) => {
  const d = dayjs(String(value).slice(0, 10))
  if (d.isValid()) form.value.startDate = d.format('YYYY-MM-DD')
  showStartPicker.value = false
}

const onConfirm = async () => {
  try {
    await createInstallment({
      name: form.value.name || '分期',
      categoryId: form.value.categoryId,
      accountId: form.value.accountId,
      amountPerPeriod: form.value.amountPerPeriod,
      periods: form.value.periods,
      dayOfMonth: form.value.dayOfMonth,
      hour: form.value.hour,
      minute: form.value.minute,
      startDate: startDate.value,
      type: 'expense'
    })
    emit('update:show', false)
    emit('created', { periods: form.value.periods, total: total.value })
  } catch (e) {
    ui.showToast('创建失败: ' + (e.message || ''), 'error')
  }
}
</script>

<style scoped>
.inst-overlay { position: fixed; inset: 0; background: rgba(6, 9, 16, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 300; display: flex; align-items: flex-end }
.inst-sheet { width: 100%; max-width: 768px; margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px)); background-color: var(--bg-primary); border-radius: var(--radius-2xl) var(--radius-2xl) 0 0; max-height: 88vh; overflow-y: auto; padding-bottom: 12px }
.sheet-handle { width: 40px; height: 4px; border-radius: var(--radius-full); background: var(--border-strong); margin: 10px auto 2px }
.inst-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px 14px; font-size: 17px; font-weight: 600; letter-spacing: 0.01em }
.inst-close { background: var(--bg-tertiary); border: none; font-size: 17px; color: var(--text-secondary); width: 38px; height: 38px; border-radius: var(--radius-sm); transition: transform 0.18s ease }
.inst-close:active { transform: scale(0.94) }

/* 行样式与记账页保持一致 */
.form-section { background-color: var(--bg-tertiary); margin: 2px 12px; border-radius: var(--radius-lg); overflow: hidden }
.form-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; min-height: 52px; border-bottom: 1px solid var(--border-color); position: relative }
.form-row:last-child { border-bottom: none }
.form-label { min-width: 50px; font-size: 14px; color: var(--text-secondary); flex-shrink: 0; margin: 0; line-height: 1; display: inline-flex; align-items: center }
.form-value { flex: 1; font-size: 15px; font-weight: 500; color: var(--text-primary); text-align: right; margin: 0; line-height: 1; display: inline-flex; align-items: center; justify-content: flex-end }
.form-value.placeholder { color: var(--text-muted); font-weight: 400 }
.arrow { color: var(--text-disabled); font-size: 16px; flex-shrink: 0; margin-left: 6px; line-height: 1; display: inline-flex; align-items: center }
/* min-width:0 必须保留：<input> 有 size=20 的固有宽度，flex 下不肯收缩，
   会把「元/期」单位和右对齐的占位文字挤出可视区 */
.form-input-inline { flex: 1; min-width: 0; border: none; background: transparent; font-size: 15px; color: var(--text-primary); outline: none; text-align: right }
.account-icon-small { width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; margin-right: 4px; color: var(--primary-color) }
.account-icon-small :deep(img) { width: 18px; height: 18px; object-fit: contain; border-radius: 4px }
.inst-unit { color: var(--text-muted); margin-left: 4px; font-size: 14px }

.inst-preview { margin: 12px 12px 0; padding: 14px 16px; background-color: var(--primary-soft); border-radius: var(--radius-md); font-size: 13px; color: var(--text-secondary); line-height: 1.9 }
.inst-preview b { color: var(--primary-color) }
.inst-actions { display: flex; gap: 12px; padding: 16px 12px 4px }
.inst-btn { flex: 1; padding: 15px; border: none; border-radius: var(--radius-md); font-size: 15px; font-weight: 600; transition: transform 0.16s ease, opacity 0.16s ease }
.inst-btn:active { transform: scale(0.97) }
.inst-btn.cancel { background: var(--bg-tertiary); color: var(--text-secondary) }
.inst-btn.confirm { background: var(--primary-color); color: var(--on-primary) }
.inst-btn.confirm:disabled { opacity: 0.45 }

/* 遮罩立即覆盖全屏、仅面板上滑：避免动画期间点击穿透到记账页 */
.inst-slide-enter-active,
.inst-slide-leave-active { transition: opacity 0.25s; }
.inst-slide-enter-from,
.inst-slide-leave-to { opacity: 0; }
.inst-slide-enter-active .inst-sheet,
.inst-slide-leave-active .inst-sheet { transition: transform 0.25s ease; }
.inst-slide-enter-from .inst-sheet,
.inst-slide-leave-to .inst-sheet { transform: translateY(100%); }
</style>
