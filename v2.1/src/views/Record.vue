<template>
  <div class="record-page">
    <div class="page-header">
      <h1 class="page-title">记账</h1>
      <div class="header-actions">
        <button class="header-action-btn" @click.stop="openInstallmentSheet">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="5" width="18" height="16" rx="4" stroke="currentColor" stroke-width="2"/>
            <path d="M8 3v4M16 3v4M3.5 10.5h17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <span>分期</span>
        </button>
      </div>
    </div>
    <!-- 支出 / 收入 分段滑块：支持点击，也支持整块区域左右滑动切换 -->
    <div
      ref="typeSwipeRef"
      class="type-swipe-zone"
      @pointerdown="onTypePointerDown"
      @pointermove="onTypePointerMove"
      @pointerup="onTypePointerUp"
      @pointercancel="onTypePointerUp"
    >
      <div class="seg-control">
        <div class="seg-thumb" :class="{ dragging: typeDrag.dragging }" :style="segThumbStyle" aria-hidden="true"></div>
        <div
          v-for="type in transactionTypes"
          :key="type.value"
          class="seg-item"
          :class="{ active: currentType === type.value }"
          :style="{ color: currentType === type.value ? type.color : '' }"
          @click="onSegItemClick(type.value)"
        >{{ type.label }}</div>
      </div>
      <div class="amount-display">
        <div class="amount-label">{{ amountLabel }}</div>
        <div class="amount-value" :style="{ color: currentTypeColor }"><span class="currency">¥</span><span class="number">{{ displayAmount }}</span></div>
        <div v-if="expression" class="expression">{{ expression }}</div>
      </div>
    </div>
    <div class="form-scroll">
      <div class="form-section">
        <div class="form-row" :class="{ 'voice-filled': voiceFilled.category }" @click="openCategoryPicker"><span class="form-label">分类</span><span class="form-value" :class="{ placeholder: !selectedCategory }">{{ selectedCategory ? selectedCategory.name : '请选择分类' }}</span><span class="arrow">›</span></div>
        <div class="form-row" :class="{ 'voice-filled': voiceFilled.account }" @click="showAccountPicker = true"><span class="form-label">账户</span><span class="form-value" :class="{ placeholder: !selectedAccount }"><span class="account-icon-small" v-html="getAccountIcon(selectedAccount)" v-if="selectedAccount"></span>{{ selectedAccount ? selectedAccount.name : '请选择账户' }}</span><span class="arrow">›</span></div>
        <div class="form-row" :class="{ 'voice-filled': voiceFilled.time }" @click="showDatePicker = true"><span class="form-label">时间</span><span class="form-value">{{ formatDateTime(selectedDateTime) }}</span><span class="arrow">›</span></div>
        <div class="form-row" :class="{ 'voice-filled': voiceFilled.note }"><span class="form-label">备注</span><input v-model="note" type="text" class="form-input-inline" placeholder="添加备注..." enterkeyhint="done" /></div>
      </div>
    </div>
    <div class="number-pad" :class="{ 'keyboard-open': keyboardVisible }">
      <div v-if="voiceResult" class="voice-result-bar">
        <div class="voice-result-text">「{{ voiceResult.text }}」</div>
        <div class="voice-result-summary">
          <span v-if="voiceFilled.amount" class="vr-chip">金额 ¥{{ amount }}</span>
          <span v-if="voiceFilled.category" class="vr-chip">{{ selectedCategory?.name }}</span>
          <span v-if="voiceFilled.account" class="vr-chip">{{ selectedAccount?.name }}</span>
          <span v-if="voiceFilled.note" class="vr-chip">备注: {{ note }}</span>
          <span v-if="voiceFilled.time" class="vr-chip">时间已调整</span>
          <span v-if="!voiceFilled.category" class="vr-chip muted">分类未识别，可手动选择</span>
        </div>
        <button class="voice-result-close" @pointerdown.prevent.stop="clearVoiceFill" @contextmenu.prevent>✕</button>
      </div>
      <button v-if="!voiceResult" class="voice-btn" :class="{ pressed: voicePressActive, recording: voiceState === 'recording', processing: voiceState === 'processing' }" @pointerdown.prevent.stop="voicePressStart" @contextmenu.prevent>
        <span class="voice-btn-mic">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="12" y1="19" x2="12" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="8" y1="23" x2="16" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <span class="voice-btn-label">{{ voiceBtnLabel }}</span>
        <div v-if="voiceState === 'recording'" class="voice-btn-level">
          <i v-for="n in 5" :key="n" :class="{ on: voiceLevelBar >= n }"></i>
        </div>
        <span v-if="voiceState === 'recording'" class="voice-btn-timer">{{ voiceSeconds }}s</span>
      </button>
      <div class="pad-grid">
        <button class="pad-btn operator" @pointerdown="handlePadClick('*')" @contextmenu.prevent>*</button>
        <button class="pad-btn" @pointerdown="handlePadClick('7')" @contextmenu.prevent>7</button>
        <button class="pad-btn" @pointerdown="handlePadClick('8')" @contextmenu.prevent>8</button>
        <button class="pad-btn" @pointerdown="handlePadClick('9')" @contextmenu.prevent>9</button>
        <button class="pad-btn operator" @pointerdown="handlePadClick('/')" @contextmenu.prevent>/</button>
        <button class="pad-btn" @pointerdown="handlePadClick('4')" @contextmenu.prevent>4</button>
        <button class="pad-btn" @pointerdown="handlePadClick('5')" @contextmenu.prevent>5</button>
        <button class="pad-btn" @pointerdown="handlePadClick('6')" @contextmenu.prevent>6</button>
        <button class="pad-btn operator" @pointerdown="handlePadClick('-')" @contextmenu.prevent>-</button>
        <button class="pad-btn" @pointerdown="handlePadClick('1')" @contextmenu.prevent>1</button>
        <button class="pad-btn" @pointerdown="handlePadClick('2')" @contextmenu.prevent>2</button>
        <button class="pad-btn" @pointerdown="handlePadClick('3')" @contextmenu.prevent>3</button>
        <button class="pad-btn operator" @pointerdown="handlePadClick('+')" @contextmenu.prevent>+</button>
        <button class="pad-btn operator" @pointerdown="handlePadClick('clear')" @contextmenu.prevent>C</button>
        <button class="pad-btn" @pointerdown="handlePadClick('0')" @contextmenu.prevent>0</button>
        <button class="pad-btn" @pointerdown="handlePadClick('.')" @contextmenu.prevent>.</button>
        <button class="pad-btn delete-btn" @pointerdown="handlePadClick('delete')" @contextmenu.prevent>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="18" y1="9" x2="12" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="12" y1="9" x2="18" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="pad-btn save-btn" :style="{ backgroundColor: currentTypeColor, color: currentTypeOnColor }" @pointerdown="handlePadClick('confirm')" @contextmenu.prevent>保存</button>
      </div>
    </div>
    <transition name="fade">
      <div v-if="showVoiceMask" class="voice-mask">
        <div class="voice-mask-panel">
          <div class="voice-mask-mic">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <line x1="12" y1="19" x2="12" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="voice-mask-wave">
            <i v-for="n in 5" :key="n" :class="{ on: voiceState === 'recording' && voiceLevelBar >= n }"></i>
          </div>
          <div v-if="voiceState === 'recording'" class="voice-mask-timer">{{ voiceSeconds }}s</div>
          <div class="voice-mask-hint">{{ voiceMaskHint }}</div>
        </div>
      </div>
    </transition>
    <!-- 清空识别结果后的瞬时防误触遮罩：避免松手时穿透点到下一层的分类/时间行 -->
    <div v-if="tapGuard" class="tap-guard" @contextmenu.prevent></div>
    <CategoryPicker v-model:show="showCategoryPicker" :categories="categories" :type="currentType" :selected-id="selectedCategory?.id" :recent-ids="recentCategoryIds" @select="selectCategory" @manage="openCategoryManage" />
    <transition name="slide-up"><div v-if="showAddCategoryInRecord" class="picker-overlay" @touchstart.self.prevent.stop="showAddCategoryInRecord = false"><div class="picker-content"><div class="picker-header"><span>添加新分类</span><button class="close-btn" @click="showAddCategoryInRecord = false">✕</button></div><div class="quick-add-form"><div class="form-group"><label class="form-label">分类名称</label><input v-model="newCategory.name" type="text" class="form-input" placeholder="如：餐饮、交通" maxlength="10" enterkeyhint="done" /></div><div class="form-group"><label class="form-label">分类类型</label><div class="type-selector"><button class="type-btn" :class="{ active: newCategory.type === 'expense' }" @click="newCategory.type = 'expense'">支出</button><button class="type-btn" :class="{ active: newCategory.type === 'income' }" @click="newCategory.type = 'income'">收入</button></div></div><div class="form-actions"><button class="btn-cancel" @click="showAddCategoryInRecord = false">取消</button><button class="btn-confirm" @click="confirmAddCategory">添加</button></div></div></div></div></transition>
    <AccountPicker v-model:show="showAccountPicker" :accounts="accounts" :selected-id="selectedAccount?.id" @select="selectAccount" />
    <DateTimeWheel v-model="showDatePicker" :model-datetime="dateTimeInput" @confirm="handleDateTimeConfirm" @cancel="handleDateTimeCancel" @update:model-datetime="handleDateTimeUpdate" />
    <InstallmentSheet v-model:show="showInstallmentSheet" :categories="categories" :accounts="accounts" :default-category-id="selectedCategory?.id" :default-account-id="selectedAccount?.id" :voice-intent="voiceIntent" :is-from-voice="voiceIntent !== null" @created="onInstallmentCreated" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { useAppStore } from '../stores/app'
import { useUiStore } from '../stores/ui'
import { localDatabaseService as databaseService } from '../utils/localDatabase'
import { request } from '../utils/request'
import { hapticFeedback } from '../utils/haptic'
import { getIconByKey, defaultIcon } from '../utils/icons'
import DateTimeWheel from '../components/DateTimeWheel.vue'
import InstallmentSheet from '../components/InstallmentSheet.vue'
import CategoryPicker from '../components/CategoryPicker.vue'
import AccountPicker from '../components/AccountPicker.vue'
import { Keyboard } from '@capacitor/keyboard'
import { voiceService } from '../utils/voiceService'
import { parseVoice } from '../utils/voiceParser'
import { getRecentCategoryIds } from '../utils/recentCategories'

const router = useRouter()
const appStore = useAppStore()
const ui = useUiStore()

const showToast = (message, type = 'info', duration = 3000) => {
  ui.showToast(message, type, duration)
}

hapticFeedback.init()
const transactionTypes = appStore.transactionTypes

const currentType = ref('expense')

// ===== 支出 / 收入 分段滑块：点击或左右滑动切换 =====
const typeSwipeRef = ref(null)
const typeDrag = reactive({ pointerId: null, startX: 0, startY: 0, dx: 0, lock: '', travel: 0, dragging: false, startTime: 0 })
// 滑动结束后浏览器可能补发一次 click，落在起始那一格上会把刚切过去的类型又改回来
let suppressSegClickUntil = 0

const typeIndex = computed(() => Math.max(0, transactionTypes.findIndex(t => t.value === currentType.value)))

const segThumbStyle = computed(() => {
  const dragPx = typeDrag.dragging ? typeDrag.dx : 0
  return { transform: `translateX(calc(${typeIndex.value} * (100% + 3px) + ${dragPx}px))` }
})

const switchTypeTo = (value) => {
  if (currentType.value === value) return
  currentType.value = value
  hapticFeedback.vibrate('click')
}

const onSegItemClick = (value) => {
  if (Date.now() < suppressSegClickUntil) return
  currentType.value = value
}

const onTypePointerDown = (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (e.pointerId === undefined) return
  const thumb = typeSwipeRef.value?.querySelector('.seg-thumb')
  typeDrag.pointerId = e.pointerId
  typeDrag.startX = e.clientX
  typeDrag.startY = e.clientY
  typeDrag.dx = 0
  typeDrag.lock = ''
  typeDrag.dragging = false
  // 一格的行程 = 滑块宽度 + 档位间距(3px)，和 CSS 里 translateX 的 (100% + 3px) 对应
  typeDrag.travel = (thumb?.offsetWidth || 0) + 3
  typeDrag.startTime = Date.now()
}

const onTypePointerMove = (e) => {
  if (typeDrag.pointerId === null || e.pointerId !== typeDrag.pointerId) return
  const dx = e.clientX - typeDrag.startX
  const dy = e.clientY - typeDrag.startY
  if (!typeDrag.lock) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
    // 纵向为主的手势是滚动表单，不能被当成切换
    typeDrag.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (typeDrag.lock === 'x') {
      typeDrag.dragging = true
      try { typeSwipeRef.value?.setPointerCapture(e.pointerId) } catch (err) { /* 解绑/异常时忽略 */ }
    }
  }
  if (typeDrag.lock !== 'x') return
  const travel = typeDrag.travel || 1
  // 有下一格的方向可以拖满一格；反方向只给 22% 的阻尼，手感到此为止
  const idx = typeIndex.value
  const min = idx === 0 ? -travel * 0.22 : -travel
  const max = idx === 0 ? travel : travel * 0.22
  typeDrag.dx = Math.max(min, Math.min(max, dx))
}

const onTypePointerUp = (e) => {
  if (typeDrag.pointerId === null) return
  if (e && e.pointerId !== undefined && e.pointerId !== typeDrag.pointerId) return
  const cancelled = !!e && e.type === 'pointercancel'
  const dragged = typeDrag.dragging && !cancelled
  const dx = typeDrag.dx
  const elapsed = Date.now() - typeDrag.startTime
  const travel = typeDrag.travel || 0
  typeDrag.pointerId = null
  typeDrag.dragging = false
  typeDrag.dx = 0
  typeDrag.lock = ''
  if (cancelled) {
    // 手势被系统打断（来电、通知栏下滑等）只收回滑块，不切换类型
    suppressSegClickUntil = Date.now() + 350
    return
  }
  if (!dragged) return
  suppressSegClickUntil = Date.now() + 350
  const threshold = Math.max(20, travel * 0.26)
  // 慢慢拖到四分之一格以上算切换；快速轻扫（<220ms、14px 以上）也算
  const isFlick = Math.abs(dx) >= 14 && elapsed < 220
  const idx = typeIndex.value
  if (dx < 0 && (dx <= -threshold || isFlick) && idx > 0) {
    switchTypeTo(transactionTypes[idx - 1].value)
  } else if (dx > 0 && (dx >= threshold || isFlick) && idx < transactionTypes.length - 1) {
    switchTypeTo(transactionTypes[idx + 1].value)
  }
}

const amount = ref('')
const expression = ref('')
const note = ref('')
const selectedCategory = ref(null)
const selectedAccount = ref(null)
const selectedDateTime = ref(new Date())
const dateTimeInput = ref(dayjs().format('YYYY-MM-DDTHH:mm'))
const categories = ref([])
const accounts = ref([])
const recentCategoryIds = ref([])
const showCategoryPicker = ref(false)
const showAccountPicker = ref(false)
const showDatePicker = ref(false)
const showAddCategoryInRecord = ref(false)
const newCategory = ref({ name: '', type: 'expense' })

// ---- 语音记账 ----
const voiceState = ref('idle') // idle | model_loading | recording | processing
const voiceLevelBar = ref(0)
const voiceSeconds = ref(0)
const voiceResult = ref(null)
const voiceFilled = ref({ amount: false, category: false, account: false, time: false, note: false })
const showInstallmentSheet = ref(false)
const voiceIntent = ref(null)
const voicePressActive = ref(false) // 手指按住中（含首次模型加载）
let voicePressTime = 0
let voiceElapsedTimer = null

// 最近使用过的分类：按本地流水最近一笔的时间排序，分类选择器再按当前收支类型取前 6 个
const loadRecentCategories = () => {
  recentCategoryIds.value = getRecentCategoryIds(databaseService.data?.transactions || [])
}

const openCategoryPicker = () => {
  loadRecentCategories()
  showCategoryPicker.value = true
  newCategory.value.type = currentType.value
}

const confirmAddCategory = async () => {
  if (!newCategory.value.name.trim()) {
    showToast('请输入分类名称', 'error')
    return
  }
  try {
    await request.post('/categories', {
      name: newCategory.value.name.trim(),
      type: newCategory.value.type,
      parent_id: null,
      icon: 'other',
      sort_order: 999
    })
    await fetchCategories()
    showToast('添加成功', 'success')
    showAddCategoryInRecord.value = false
    newCategory.value = { name: '', type: currentType.value }
  } catch (error) {
    console.error('添加分类失败:', error)
    showToast('添加失败，请重试', 'error')
  }
}

const openCategoryManage = () => {
  showCategoryPicker.value = false
  router.push({ path: '/categories', query: { type: currentType.value } })
}

// 右上角「分期」入口：手动打开时不带入语音意图，避免残留上一次的预填
const openInstallmentSheet = () => {
  voiceIntent.value = null
  showInstallmentSheet.value = true
  hapticFeedback.vibrate('click')
}

// 元素被点击后立刻从 DOM 移除时，松手事件可能穿透到下一层（连击）——用一层瞬时遮罩吃掉
const tapGuard = ref(false)
let tapGuardTimer = null
const armTapGuard = (ms = 350) => {
  tapGuard.value = true
  if (tapGuardTimer) clearTimeout(tapGuardTimer)
  tapGuardTimer = setTimeout(() => { tapGuard.value = false }, ms)
}

const currentTypeColor = computed(() => {
  const type = transactionTypes.find(t => t.value === currentType.value)
  return type?.color || '#333'
})

// 主色/语义色背景上文字统一走对应前景色，避免暗色主题下浅色底 + 白字看不清
const currentTypeOnColor = computed(() => {
  return currentType.value === 'income' ? 'var(--on-income)' : 'var(--on-expense)'
})

const amountLabel = computed(() => {
  const labels = { expense: '支出金额', income: '收入金额' }
  return labels[currentType.value]
})

const displayAmount = computed(() => {
  return amount.value || '0.00'
})

const voiceBtnLabel = computed(() => {
  switch (voiceState.value) {
    case 'model_loading': return '模型加载中…'
    case 'recording': return '正在聆听…松手结束'
    case 'processing': return '识别中…'
    default: return '按住语音记账'
  }
})

// 长按录音时的全屏蒙层（避免手指挡住按钮，同时给出明确反馈）
const showVoiceMask = computed(() => voicePressActive.value || voiceState.value === 'processing')
const voiceMaskHint = computed(() => {
  if (voiceState.value === 'model_loading') return '正在加载识别模型…'
  if (voiceState.value === 'processing') return '识别中…'
  return '松开手指结束'
})

const getAccountIcon = (account) => {
  if (!account) return ''
  if (account.custom_icon) {
    return `<img src="${account.custom_icon}" class="category-icon-img" />`
  }
  const iconKey = account.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey)
    return icon.svg
  }
  return defaultIcon.svg
}

const fetchCategories = async () => {
  try {
    const result = await databaseService.query('SELECT * FROM categories ORDER BY sort_order, id')
    categories.value = result.values || []
  } catch (error) {
    console.error('获取分类失败:', error)
    showToast('加载分类失败', 'error')
  }
}

const fetchAccounts = async () => {
  try {
    const result = await databaseService.query('SELECT * FROM accounts ORDER BY sort_order, id')
    accounts.value = result.values || []
    if (accounts.value.length > 0 && !selectedAccount.value) {
      const lastAccountId = localStorage.getItem('lastAccountId')
      if (lastAccountId) {
        const lastAcc = accounts.value.find(a => a.id == lastAccountId)
        if (lastAcc) { selectedAccount.value = lastAcc; return }
      }
      const defaultAccount = accounts.value.find(a => a.is_default === 1)
      selectedAccount.value = defaultAccount || accounts.value[0]
    }
  } catch (error) {
    console.error('获取账户失败:', error)
    showToast('加载账户失败', 'error')
  }
}

const inputNumber = (num) => {
  if (num === '.' && amount.value.includes('.')) return
  if (amount.value.includes('.') && amount.value.split('.')[1].length >= 2) return
  amount.value += num
}

const inputOperator = (op) => {
  if (amount.value) {
    if (expression.value) {
      expression.value = expression.value + amount.value + ' ' + op + ' '
    } else {
      expression.value = amount.value + ' ' + op + ' '
    }
    amount.value = ''
  } else if (expression.value && !expression.value.endsWith(' ')) {
    expression.value = expression.value.trim().slice(0, -1) + op + ' '
  }
}

const deleteNumber = () => { amount.value = amount.value.slice(0, -1) }

const clearInput = () => { amount.value = ''; expression.value = '' }

const calculateResult = () => {
  if (expression.value && amount.value) {
    const expr = expression.value.replace('×', '*').replace('÷', '/') + amount.value
    try {
      const result = new Function('return ' + expr)()
      amount.value = parseFloat(result.toFixed(2)).toString()
      expression.value = ''
    } catch (e) {
      console.error('计算错误:', e)
    }
  }
}

const selectCategory = (child, parent) => {
  selectedCategory.value = { ...child, parentName: parent.name }
  showCategoryPicker.value = false
  hapticFeedback.vibrate('click')
}

const selectAccount = (account) => {
  selectedAccount.value = account
  showAccountPicker.value = false
  hapticFeedback.vibrate('click')
}

const formatDateTime = (date) => {
  return dayjs(date).format('MM 月 DD 日 HH:mm')
}

const handleDateTimeConfirm = (datetime) => {
  selectedDateTime.value = new Date(datetime)
  dateTimeInput.value = datetime
  hapticFeedback.vibrate('click')
}

const handleDateTimeCancel = () => { hapticFeedback.vibrate('click') }

const handleDateTimeUpdate = (datetime) => { dateTimeInput.value = datetime }

const handlePadClick = (action) => {
  hapticFeedback.vibrate('click')
  switch (action) {
    case '0': case '1': case '2': case '3': case '4':
    case '5': case '6': case '7': case '8': case '9':
    case '.': inputNumber(action); break
    case '+': case '-': case '*': case '/': inputOperator(action); break
    case 'delete': deleteNumber(); break
    case 'clear': clearInput(); hapticFeedback.vibrate('heavy'); break
    case 'confirm': saveTransaction(); break
  }
}


const updateCategoryForType = (type) => {
  let lastCategoryId = localStorage.getItem(`lastCategoryId_${type}`)
  
  // 兼容老版本
  if (!lastCategoryId) {
    const legacyType = localStorage.getItem('lastCategoryType')
    if (legacyType === type) {
      lastCategoryId = localStorage.getItem('lastCategoryId')
    }
  }

  if (lastCategoryId) {
    const lastCat = categories.value.find(c => c.id == lastCategoryId && c.type === type)
    if (lastCat) {
      selectedCategory.value = lastCat
      return
    }
  }

  // 默认取该类型下的第一个父分类的第一个子分类
  const typeParents = categories.value.filter(c => c.type === type && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0))
  if (typeParents.length > 0) {
    const firstParent = typeParents[0]
    const firstChild = categories.value.find(c => c.type === type && Number(c.parent_id) === Number(firstParent.id))
    if (firstChild) {
      selectedCategory.value = firstChild
      return
    }
  }

  selectedCategory.value = null
}

watch(currentType, (newType) => {
  updateCategoryForType(newType)
})

// ==================== 语音记账 ====================
const bindVoiceListeners = () => {
  voiceService.reset()
  voiceService.onState((state) => {
    if (state === 'model_loading') {
      // 进入页面时的模型预热不打扰用户，仅长按期间提示"加载中"
      if (voicePressActive.value) voiceState.value = 'model_loading'
      return
    }
    voiceState.value = state === 'model_ready' && voiceState.value !== 'recording' ? 'idle' : state
    if (state === 'recording') startVoiceTimer()
    if (state === 'model_ready' || state === 'idle' || state === 'canceled') stopVoiceTimer()
  })
  voiceService.onVolume((level) => {
    voiceLevelBar.value = Math.max(1, Math.round(level * 5))
  })
  voiceService.onError((msg) => {
    stopVoiceTimer()
    voicePressActive.value = false
    voiceState.value = 'idle'
    showToast(msg || '识别失败，请重试', 'error')
  })
  voiceService.onResult((text) => {
    stopVoiceTimer()
    voicePressActive.value = false
    voiceState.value = 'idle'
    voiceLevelBar.value = 0
    applyVoiceResult(text)
  })
}

// 备注输入框聚焦时软键盘会弹出，与长按录音冲突，按下前先收起
const dismissKeyboard = () => {
  try {
    const el = document.activeElement
    if (el && typeof el.blur === 'function') el.blur()
    Keyboard.hide().catch(() => {})
  } catch (e) { /* 非原生环境忽略 */ }
}

// 软键盘弹起后可视区被大幅压缩，固定在底部的数字键盘会整块压住表单
// （备注行正好在其下方，看起来就像「被切了」），所以键盘可见时先把数字键盘收起
const keyboardVisible = ref(false)
let keyboardListeners = []
const bindKeyboardListeners = async () => {
  try {
    keyboardListeners = await Promise.all([
      Keyboard.addListener('keyboardWillShow', () => { keyboardVisible.value = true }),
      Keyboard.addListener('keyboardWillHide', () => { keyboardVisible.value = false })
    ])
  } catch (e) { /* 非原生环境忽略 */ }
}

// 手指可能滑出按钮，松手/取消统一挂在 window 捕获阶段，保证录音不会因为「松动」而中断，
// 同时录音期间的全屏遮挡层可以放心拦截所有点击（含第二根手指）
const handleVoicePointerUp = () => {
  if (!voicePressActive.value) return
  voicePressEnd()
}
const handleVoicePointerCancel = () => {
  if (!voicePressActive.value) return
  voicePressCancel()
}
const bindVoiceReleaseListeners = () => {
  window.addEventListener('pointerup', handleVoicePointerUp, true)
  window.addEventListener('pointercancel', handleVoicePointerCancel, true)
}
const unbindVoiceReleaseListeners = () => {
  window.removeEventListener('pointerup', handleVoicePointerUp, true)
  window.removeEventListener('pointercancel', handleVoicePointerCancel, true)
}

const voicePressStart = () => {
  if (voiceState.value === 'processing') return
  if (!voiceService.isNative()) {
    showToast('语音记账仅支持手机端', 'info')
    return
  }
  dismissKeyboard()
  voicePressTime = Date.now()
  voicePressActive.value = true
  // 必须在 await 之前注册：模型首次加载耗时较长，其间松手也要能正常结束
  bindVoiceReleaseListeners()
  voiceService.start().then((res) => {
    if (res && res.error && !res.started) {
      unbindVoiceReleaseListeners()
      voicePressActive.value = false
      showToast(res.error, 'error')
    }
  })
}

const voicePressEnd = async () => {
  unbindVoiceReleaseListeners()
  const duration = Date.now() - voicePressTime
  if (duration < 400) {
    voicePressActive.value = false
    await voiceService.cancel()
    voiceState.value = 'idle'
    stopVoiceTimer()
    showToast('按住语音记账，松开识别', 'info')
    return
  }
  voicePressActive.value = false
  voiceState.value = 'processing'
  await voiceService.stop()
}

const voicePressCancel = async () => {
  unbindVoiceReleaseListeners()
  voicePressActive.value = false
  await voiceService.cancel()
  voiceState.value = 'idle'
  stopVoiceTimer()
}

const startVoiceTimer = () => {
  stopVoiceTimer()
  voiceSeconds.value = 0
  voiceElapsedTimer = setInterval(() => { voiceSeconds.value += 1 }, 1000)
}
const stopVoiceTimer = () => {
  if (voiceElapsedTimer) { clearInterval(voiceElapsedTimer); voiceElapsedTimer = null }
}

const applyVoiceResult = (text) => {
  const parsed = parseVoice(text, {
    categories: categories.value,
    accounts: accounts.value,
    transactions: databaseService.data?.transactions || []
  })

  // 分期意图 → 打开分期表单预填
  if (parsed.installment && (parsed.installment.periods || parsed.installment.amountPerPeriod)) {
    const catName = parsed.category ? parsed.category.name + '分期' : ''
    voiceIntent.value = {
      name: catName,
      periods: parsed.installment.periods,
      amountPerPeriod: parsed.installment.amountPerPeriod,
      dayOfMonth: parsed.installment.dayOfMonth
    }
    showInstallmentSheet.value = true
    return
  }

  // 普通记账 → 填充表单（只填识别到的字段）
  const fill = { amount: false, category: false, account: false, time: false, note: false }
  if (parsed.amount != null) {
    amount.value = String(parsed.amount)
    expression.value = ''
    fill.amount = true
  }
  if (parsed.type && currentType.value !== parsed.type) {
    currentType.value = parsed.type
  }
  if (parsed.category) {
    const cat = categories.value.find((c) => Number(c.id) === Number(parsed.category.id))
    if (cat) {
      selectedCategory.value = { ...cat, parentName: parsed.category.parentName }
      fill.category = true
    }
  }
  if (parsed.accountId != null) {
    const acc = accounts.value.find((a) => Number(a.id) === Number(parsed.accountId))
    if (acc) { selectedAccount.value = acc; fill.account = true }
  }
  if (parsed.note) {
    note.value = parsed.note
    fill.note = true
  }
  if (parsed.time) {
    const t = dayjs(selectedDateTime.value)
    const merged = t.add(parsed.time.dateOffset, 'day')
    if (parsed.time.timeOfDay) {
      const [hh, mm] = parsed.time.timeOfDay.split(':').map(Number)
      selectedDateTime.value = merged.hour(hh).minute(mm).second(0).toDate()
      dateTimeInput.value = dayjs(selectedDateTime.value).format('YYYY-MM-DDTHH:mm')
    } else {
      selectedDateTime.value = merged.toDate()
      dateTimeInput.value = dayjs(selectedDateTime.value).format('YYYY-MM-DDTHH:mm')
    }
    fill.time = true
  }

  voiceFilled.value = fill
  voiceResult.value = parsed
  // 识别成功后不再弹 toast——结果条上能直接看到内容；只有完全没识别到才提示
  if (parsed.filled.length === 0) {
    showToast('未能识别出记账内容，请换个说法', 'error')
  }
}

const resetVoiceFill = () => {
  voiceFilled.value = { amount: false, category: false, account: false, time: false, note: false }
  voiceResult.value = null
  voiceState.value = 'idle'
  voiceLevelBar.value = 0
  voicePressActive.value = false
  stopVoiceTimer()
  // 一并清空金额与备注，避免上一次识别的内容残留到下一次
  clearInput()
  note.value = ''
}

// ✕ 会把结果条立刻从 DOM 移除，松手时的 click 可能穿透到下一层的分类/时间行造成连击
const clearVoiceFill = () => {
  armTapGuard()
  resetVoiceFill()
}

const onInstallmentCreated = (info) => {
  showToast(`已生成 ${info.periods} 条分期记录`, 'success')
  voiceIntent.value = null
  router.push('/transactions')
}

// 分期弹窗关闭后清掉语音意图，避免下次打开仍是上一次的预填
watch(showInstallmentSheet, (v) => {
  if (!v) voiceIntent.value = null
})

const saveTransaction = async () => {
  const amt = parseFloat(amount.value)
  if (isNaN(amt) || amt <= 0) {
    showToast('请输入金额', 'error')
    hapticFeedback.vibrate('heavy')
    return
  }
  if (!selectedCategory.value) {
    showToast('请选择分类', 'error')
    hapticFeedback.vibrate('heavy')
    return
  }
  if (!selectedAccount.value) {
    showToast('请选择账户', 'error')
    hapticFeedback.vibrate('heavy')
    return
  }

  calculateResult()

  const data = {
    type: currentType.value,
    amount: parseFloat(amount.value),
    category_id: selectedCategory.value?.id || null,
    account_id: selectedAccount.value.id,
    to_account_id: null,
    datetime: dayjs(selectedDateTime.value).format('YYYY-MM-DD HH:mm:ss'),
    note: note.value
  }

  try {
    await request.post('/transactions', data)
    localStorage.setItem(`lastCategoryId_${currentType.value}`, selectedCategory.value.id)
    localStorage.setItem('lastCategoryId', selectedCategory.value.id)
    localStorage.setItem('lastCategoryType', currentType.value)
    localStorage.setItem('lastAccountId', selectedAccount.value.id)
    showToast('保存成功', 'success')
    hapticFeedback.vibrate('tick')
    clearInput()
    note.value = ''
    resetVoiceFill() // 一并清空识别结果，恢复到可长按识别新的一条
    fetchAccounts()
    loadRecentCategories() // 刚保存的分类立刻进入"近期使用过的"
  } catch (error) {
    console.error('保存失败:', error)
    showToast('保存失败', 'error')
    hapticFeedback.vibrate('heavy')
  }
}

onMounted(async () => {
  try { await databaseService.init() }
  catch (error) { console.error('数据库初始化失败:', error); showToast('数据库初始化失败', 'error') }

  await fetchCategories()
  await fetchAccounts()
  loadRecentCategories()

  const lastCategoryType = localStorage.getItem('lastCategoryType')
  if (lastCategoryType) {
    currentType.value = lastCategoryType
  }
  
  updateCategoryForType(currentType.value)

  bindVoiceListeners()
  bindKeyboardListeners()
  // 预热模型，避免首次长按等待
  if (voiceService.isNative()) {
    voiceService.loadModel().then((r) => {
      if (!r.ready && r.error) {
        console.warn('语音模型预热失败:', r.error)
      }
    })
  }
})

onUnmounted(() => {
  unbindVoiceReleaseListeners()
  keyboardListeners.forEach(l => l?.remove?.())
  keyboardListeners = []
  if (tapGuardTimer) clearTimeout(tapGuardTimer)
  voiceService.reset()
})
</script>

<style scoped>
.record-page { height: 100dvh; min-height: 100dvh; display: flex; flex-direction: column; background-color: var(--bg-secondary); overflow: hidden; padding: 0; box-sizing: border-box }
.page-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 16px; padding-top: calc(8px + env(safe-area-inset-top, 33px)); background-color: var(--bg-secondary); flex-shrink: 0; min-height: 56px; box-sizing: border-box }
.page-title { font-size: 20px; font-weight: 600; color: var(--text-primary); margin: 0 }
.nav-btn { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: transparent; border: none; border-radius: var(--radius-md); color: var(--text-primary); cursor: pointer; transition: background 0.2s }
.nav-btn:active { background: var(--bg-hover) }
/* 右上角「分期」入口：做成一眼可见的胶囊按钮 */
.header-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px 0 11px;
  border: 1px solid var(--primary-color);
  border-radius: var(--radius-full);
  background: var(--primary-soft);
  color: var(--primary-color);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  touch-action: manipulation;
  transition: transform 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}
.header-action-btn svg { flex-shrink: 0 }
.header-action-btn:active { transform: scale(0.95); background: var(--primary-color); color: var(--on-primary); border-color: var(--primary-color) }
/* 类型切换：分段控件（segmented control） */
/* 纵向留白整体收紧：手机系统字体放大后（本机 15px 实际渲染成 21.75px），
   表单会比可视区高十几像素，底部「备注」行会被固定的数字键盘压住，
   看起来像被切掉一截，所以这里把上方几处留白压一压给表单让出空间 */
/* 支出/收入 滑块 + 金额区：整块可左右滑动切换。pan-y 让纵向滚动仍然交给页面 */
.type-swipe-zone { flex-shrink: 0; touch-action: pan-y; -webkit-user-select: none; user-select: none }
.seg-control { position: relative; display: flex; background-color: var(--bg-tertiary); border-radius: var(--radius-md); padding: 3px; gap: 3px; margin: 2px 16px 10px; flex-shrink: 0 }
/* 选中态背景改成一块会滑动的「档块」，而不是两格各自亮灭 */
.seg-thumb { position: absolute; top: 3px; bottom: 3px; left: 3px; width: calc((100% - 9px) / 2); border-radius: var(--radius-sm); background-color: var(--bg-elevated); box-shadow: var(--shadow); pointer-events: none; transition: transform 0.28s cubic-bezier(0.2, 0, 0, 1); will-change: transform }
.seg-thumb.dragging { transition: none }
.seg-item { position: relative; z-index: 1; flex: 1; text-align: center; font-size: 14px; font-weight: 600; letter-spacing: 0.02em; color: var(--text-muted); cursor: pointer; padding: 8px 0; border-radius: var(--radius-sm); transition: color 0.2s ease }
.seg-item.active { background-color: transparent; box-shadow: none }
.amount-display { background-color: var(--bg-secondary); padding: 4px 16px 8px; text-align: center; flex-shrink: 0 }
.amount-label { font-size: 12px; letter-spacing: 0.06em; color: var(--text-muted); margin-bottom: 4px }
.amount-value { font-size: 34px; line-height: 42px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums }
.currency { font-size: 18px; line-height: 22px; font-weight: 600; letter-spacing: 0; margin-right: 4px }
.number { font-size: 34px; line-height: 42px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums }
.expression { font-size: 11px; color: var(--text-muted); margin-top: 2px; min-height: 14px }
.form-scroll { flex: 1; overflow-y: auto; min-height: 0; padding-bottom: calc(414px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px))); -webkit-mask-image: linear-gradient(to bottom, black 94%, transparent 100%); mask-image: linear-gradient(to bottom, black 94%, transparent 100%) }
.form-section { background-color: var(--bg-tertiary); margin: 2px 12px; border-radius: var(--radius-lg); overflow: hidden }
.form-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; min-height: 52px; border-bottom: 1px solid var(--border-color); position: relative }
.form-row:last-child { border-bottom: none }
.form-label { min-width: 50px; font-size: 14px; color: var(--text-secondary); flex-shrink: 0; margin: 0; line-height: 1; display: inline-flex; align-items: center }
.form-value { flex: 1; font-size: 15px; font-weight: 500; color: var(--text-primary); text-align: right; margin: 0; line-height: 1; display: inline-flex; align-items: center; justify-content: flex-end }
.form-value.placeholder { color: var(--text-muted); font-weight: 400 }
.arrow { color: var(--text-disabled); font-size: 16px; flex-shrink: 0; margin-left: 6px; line-height: 1; display: inline-flex; align-items: center }
/* min-width:0 必须保留：<input> 自带 size=20 的固有宽度，Android WebView 的文本
   自动放大还会把它进一步撑大，flex 下不肯收缩就会把内容顶出可视区（备注被裁） */
.form-input-inline { flex: 1; min-width: 0; border: none; background: transparent; font-size: 15px; color: var(--text-primary); outline: none; text-align: right }

.number-pad {
  background-color: var(--bg-secondary);
  padding: 0 6px 18px;
  flex-shrink: 0;
  position: fixed;
  bottom: var(--nav-bar-height, env(safe-area-inset-bottom, 0px));
  left: 0;
  right: 0;
  z-index: 100;
}
/* 软键盘弹出时收起数字键盘，否则它会整块盖住备注行 */
.number-pad.keyboard-open { display: none }
.pad-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 6px 2px 2px;
}
.pad-btn {
  border: none;
  border-radius: var(--radius-md);
  background-color: var(--bg-tertiary);
  font-size: 21px;
  font-weight: 500;
  color: var(--text-primary);
  cursor: pointer;
  transition: transform 0.14s ease, background-color 0.14s ease;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  height: 50px;
}
.pad-btn svg { width: 20px; height: 20px }
.pad-btn:active { background-color: var(--bg-hover); transform: scale(0.94) }
.pad-btn:focus-visible, .pad-btn:focus { outline: none }
.pad-btn.operator {
  background-color: var(--bg-tertiary);
  color: var(--primary-color);
  font-weight: 600;
}
.pad-btn.save-btn {
  grid-column: span 2 !important;
  width: auto !important;
  height: 50px !important;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.06em;
  box-shadow: var(--shadow);
}
.pad-btn.save-btn:active { transform: scale(0.96); filter: brightness(0.95) }
.pad-btn.delete-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  grid-column: span 2;
  height: 50px;
  color: var(--text-secondary);
}
.picker-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(6, 9, 16, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); z-index: 200; display: flex; align-items: flex-end }
.picker-content { width: 100%; max-width: 768px; margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px)); background-color: var(--bg-primary); border-radius: var(--radius-2xl) var(--radius-2xl) 0 0; max-height: 85vh; overflow-y: auto; -webkit-overflow-scrolling: touch }
.picker-header { display: flex; justify-content: space-between; align-items: center; padding: 16px; border-bottom: 1px solid var(--border-color); font-size: 16px; font-weight: 500 }
.header-actions { display: flex; gap: 4px; align-items: center }
.close-btn { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; background: none; border: none; border-radius: 8px; color: var(--text-secondary, #4B5563); font-size: 20px; cursor: pointer; transition: background 0.2s ease; -webkit-tap-highlight-color: transparent; margin-left: 4px }
.close-btn:active { background: var(--bg-tertiary, #F3F4F6) }
.quick-add-form { padding: 20px }
.quick-add-form .form-group { margin-bottom: 20px }
.quick-add-form .form-label { display: block; font-size: 14px; color: var(--text-secondary); margin-bottom: 12px }
.quick-add-form .form-input { width: 100%; padding: 14px 16px; font-size: 16px; background: var(--bg-tertiary); border: 1px solid transparent; border-radius: var(--radius-md); color: var(--text-primary); outline: none; transition: border-color 0.2s; box-sizing: border-box }
.quick-add-form .form-input:focus { border-color: var(--primary-color); box-shadow: 0 0 0 4px var(--primary-soft) }
.quick-add-form .form-input::placeholder { color: var(--text-muted) }
.type-selector { display: flex; gap: 12px }
.type-btn { flex: 1; padding: 14px; background: var(--bg-tertiary); border: 1.5px solid transparent; border-radius: var(--radius-md); color: var(--text-secondary); font-size: 16px; font-weight: 500; cursor: pointer; transition: all 0.2s; -webkit-tap-highlight-color: transparent }
.type-btn.active { border-color: var(--primary-color); background: var(--primary-soft); color: var(--primary-color) }
.type-btn:active { background: var(--bg-hover) }
.form-actions { display: flex; gap: 12px; margin-top: 24px }
.form-actions button { flex: 1; padding: 14px; border: none; border-radius: var(--radius-md); font-size: 16px; font-weight: 600; cursor: pointer; transition: opacity 0.2s; -webkit-tap-highlight-color: transparent }
.form-actions .btn-cancel { background: var(--bg-tertiary); color: var(--text-secondary) }
.form-actions .btn-confirm { background: var(--primary-color); color: var(--on-primary) }
.form-actions button:active { opacity: 0.8 }
.category-picker-content { display: flex; flex-direction: column; max-height: 85vh }
.category-picker-body { display: flex; flex: 1; overflow: hidden }
.parent-category-sidebar { width: 90px; background-color: var(--bg-secondary); overflow-y: auto; flex-shrink: 0; border-right: 1px solid var(--border-color) }
.parent-category-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 6px; font-size: 11px; color: var(--text-secondary); cursor: pointer; transition: all 0.2s; border-left: 3px solid transparent; text-align: center }
.parent-category-item.active { background-color: var(--bg-primary); color: var(--primary-color); border-left-color: var(--primary-color) }
.parent-icon-small { width: 22px; height: 22px; display: flex; align-items: center; justify-content: center }
.child-category-scroll { flex: 1; overflow-y: auto; padding: 8px 12px }
.parent-section { margin-bottom: 16px }
.parent-section:last-child { margin-bottom: 0 }
.parent-section-header { display: flex; align-items: center; gap: 8px; padding: 8px 0; margin-bottom: 8px }
.parent-section-icon { width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; color: var(--text-muted) }
.parent-section-name { font-size: 13px; font-weight: 500; color: var(--text-secondary); white-space: nowrap }
.parent-section-divider { flex: 1; height: 1px; background: linear-gradient(to right, var(--border-color), transparent); margin-left: 4px }
.child-category-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px }
.category-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 6px; text-align: center; background-color: var(--bg-secondary); border-radius: var(--radius); font-size: 12px; cursor: pointer; transition: all 0.2s; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.category-item:hover { background-color: var(--bg-tertiary) }
.category-item.active { background-color: var(--primary-color); color: white }
.child-icon { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; color: var(--text-secondary) }
.category-item.active .child-icon { color: white }
.child-icon :deep(img) { width: 100%; height: 100%; object-fit: contain }
:deep(.category-icon-img) { width: 100%; height: 100%; object-fit: contain }
.account-list { padding: 8px }
.account-item { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--border-color); cursor: pointer }
.account-item.active { background-color: var(--bg-secondary) }
.account-icon { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--primary-color) }
.account-icon :deep(img) { width: 28px; height: 28px; object-fit: contain; border-radius: 4px }
.account-name { font-size: 14px; flex: 1 }
.account-balance { font-size: 14px; color: var(--text-muted) }
.account-icon-small { width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; margin-right: 4px; color: var(--primary-color) }
.account-icon-small :deep(img) { width: 18px; height: 18px; object-fit: contain; border-radius: 2px }
.date-picker { padding: 24px }
.datetime-input { width: 100%; padding: 12px; font-size: 16px; border: 1px solid var(--border-color); border-radius: var(--radius); margin-bottom: 16px; background-color: var(--bg-primary); color: var(--text-primary) }

/* ==================== 语音记账 ==================== */
.number-pad { padding-top: 4px }

.voice-btn {
  width: calc(100% - 12px);
  margin: 6px;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  position: relative;
  border: none;
  border-radius: var(--radius-md);
  background-color: var(--primary-soft);
  color: var(--primary-color);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  /* none：滑动手指不会被识别成滚动手势，避免触发 pointercancel 中断录音 */
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.16s ease, background-color 0.16s ease;
}
.voice-btn:active { transform: scale(0.98) }
/* 按住/录音中整体放大一圈（微信风格），手指轻微滑动也不会中断 */
.voice-btn.pressed,
.voice-btn.recording { transform: scale(1.04) }
.voice-btn.pressed::after,
.voice-btn.recording::after {
  content: '';
  position: absolute;
  inset: -3px;
  border-radius: inherit;
  border: 2px solid var(--expense-color);
  animation: voice-ring 1.1s ease-out infinite;
  pointer-events: none;
}
@keyframes voice-ring {
  0% { transform: scale(1); opacity: 0.85 }
  100% { transform: scale(1.07); opacity: 0 }
}
.voice-btn.recording {
  background-color: var(--expense-color);
  color: var(--on-expense);
}
.voice-btn.processing { color: var(--text-muted); background-color: var(--bg-tertiary) }
.voice-btn.recording .voice-btn-mic { animation: voice-pulse 1s ease-in-out infinite }
@keyframes voice-pulse { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.15) } }
.voice-btn-mic { display: flex; align-items: center; justify-content: center }
.voice-btn-label { line-height: 1 }
.voice-btn-level { display: flex; align-items: flex-end; gap: 2px; height: 14px }
.voice-btn-level i { width: 3px; height: 4px; border-radius: 2px; background: var(--bg-tertiary); transition: height 0.1s }
.voice-btn-level i.on { background: var(--primary-color) }
.voice-btn.recording .voice-btn-level i { background: rgba(0,0,0,0.18) }
.voice-btn.recording .voice-btn-level i.on { background: var(--on-expense) }
.voice-btn-level i:nth-child(1).on { height: 6px }
.voice-btn-level i:nth-child(2).on { height: 9px }
.voice-btn-level i:nth-child(3).on { height: 14px }
.voice-btn-level i:nth-child(4).on { height: 10px }
.voice-btn-level i:nth-child(5).on { height: 12px }
.voice-btn-timer { font-size: 12px; color: inherit; opacity: 0.7; min-width: 28px; text-align: right; line-height: 1 }

/* 结果条固定在数字键盘上方（都属于 fixed 的 .number-pad），永远不会被表单/按钮挡住。
   高度严格受控（约 80px）：真机状态栏安全区会往下推内容，留出余量避免压住「备注」行 */
.voice-result-bar { margin: 2px 6px 6px; padding: 8px 12px; background: var(--bg-tertiary); border-radius: var(--radius-md); border: 1px solid var(--border-color); position: relative }
.voice-result-text { font-size: 13px; line-height: 17px; color: var(--text-primary); font-weight: 500; margin-bottom: 6px; padding-right: 26px; word-break: break-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden }
/* 固定单行高度 + 横向滚动：无论识别出多少字段都不会把结果条撑高 */
.voice-result-summary { display: flex; flex-wrap: nowrap; gap: 5px; height: 22px; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; scrollbar-width: none }
.voice-result-summary::-webkit-scrollbar { display: none }
.vr-chip { flex: 0 0 auto; font-size: 11px; line-height: 16px; font-weight: 500; color: var(--primary-color); background: var(--primary-soft); padding: 3px 9px; border-radius: var(--radius-full); white-space: nowrap }
.vr-chip.muted { color: var(--text-muted); background: var(--bg-hover) }
.voice-result-close { position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; background: none; border: none; border-radius: var(--radius-full); color: var(--text-muted); font-size: 14px; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation }
.voice-result-close:active { background: var(--bg-hover); color: var(--text-primary) }

/* 结果条被 ✕ 立刻移除时，用一层透明遮罩吃掉穿透到下层的松手/点击事件 */
.tap-guard { position: fixed; inset: 0; z-index: 450; background: transparent; touch-action: none }

.form-row.voice-filled { background: var(--primary-soft) }
.form-row.voice-filled .form-label::after { content: ' ·语音'; font-size: 10px; color: var(--primary-color) }

/* 长按录音时的全屏遮挡层（微信风格）
   pointer-events:auto + touch-action:none → 完全挡住下层所有点击（含第二根手指误触），
   且滑动手指不会变成滚动手势，录音只在松手时结束（松手事件由 window 捕获阶段兜底） */
.voice-mask {
  position: fixed;
  inset: 0;
  z-index: 500;
  /* 在语音按钮位置留一圈柔光，让被放大的按钮透出来，其余区域重遮挡
     290px 由 .number-pad 内部高度算出（键盘 24 + 数字区 234 + 按钮上下留白 6 + 按钮半径 27） */
  background: radial-gradient(150% 110px at 50% calc(100% - var(--nav-bar-height, env(safe-area-inset-bottom, 0px)) - 290px), rgba(6, 9, 16, 0.10) 0%, rgba(6, 9, 16, 0.46) 45%, rgba(6, 9, 16, 0.78) 100%);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  /* 面板整体上移，避开底部键盘上方的语音按钮，避免被手指遮挡 */
  padding-top: 13vh;
  pointer-events: auto;
  touch-action: none;
  overscroll-behavior: contain;
  -webkit-user-select: none;
  user-select: none;
}
.voice-mask-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  min-width: 176px;
  padding: 30px 34px;
  border-radius: var(--radius-2xl);
  background: rgba(255, 255, 255, 0.10);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  /* 让触摸穿透到遮罩本体，统一由遮罩处理 */
  pointer-events: none;
}
.voice-mask-mic {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--primary-color);
  color: #fff;
  animation: voice-pulse 1s ease-in-out infinite;
}
/* 麦克风外扩一圈的呼吸环，呼应底部被放大的按钮 */
.voice-mask-mic::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid var(--primary-color);
  animation: voice-ring 1.2s ease-out infinite;
}
.voice-mask-wave { display: flex; align-items: flex-end; gap: 4px; height: 26px }
.voice-mask-wave i {
  width: 5px;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.35);
  transition: height 0.1s;
}
.voice-mask-wave i.on { background: var(--primary-color) }
.voice-mask-wave i:nth-child(1).on { height: 10px }
.voice-mask-wave i:nth-child(2).on { height: 16px }
.voice-mask-wave i:nth-child(3).on { height: 26px }
.voice-mask-wave i:nth-child(4).on { height: 18px }
.voice-mask-wave i:nth-child(5).on { height: 22px }
.voice-mask-timer { font-size: 13px; color: rgba(255, 255, 255, 0.7) }
.voice-mask-hint { font-size: 14px; color: #fff }
</style>
