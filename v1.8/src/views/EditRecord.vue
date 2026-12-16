<template>
  <div class="record-page">
    <div class="page-header">
      <button class="nav-btn" @pointerdown.prevent.stop="goBack">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
      <h1 class="page-title">编辑记录</h1>
      <button class="confirm-btn" :style="{ color: '#e5534b' }" @pointerdown.prevent.stop="deleteTransaction">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
    <div class="seg-control">
      <div class="seg-thumb" :class="{ right: currentType === 'income' }" aria-hidden="true"></div>
      <div
        v-for="type in transactionTypes"
        :key="type.value"
        class="seg-item"
        :class="{ active: currentType === type.value }"
        :style="{ color: currentType === type.value ? type.color : '' }"
        @click="currentType = type.value"
      >{{ type.label }}</div>
    </div>
    <div class="amount-display">
      <div class="amount-label">{{ amountLabel }}</div>
      <div class="amount-value" :style="{ color: currentTypeColor }"><span class="currency">¥</span><span class="number">{{ displayAmount }}</span></div>
      <div v-if="expression" class="expression">{{ expression }}</div>
    </div>
    <div class="form-scroll">
      <div class="form-section">
        <div class="form-row" @click="openCategoryPicker"><span class="form-label">分类</span><span class="form-value" :class="{ placeholder: !selectedCategory }">{{ selectedCategory ? selectedCategory.name : '请选择分类' }}</span><span class="arrow">›</span></div>
        <div class="form-row" @click="showAccountPicker = true"><span class="form-label">账户</span><span class="form-value" :class="{ placeholder: !selectedAccount }"><span class="account-icon-small" v-html="getAccountIcon(selectedAccount)" v-if="selectedAccount"></span>{{ selectedAccount ? selectedAccount.name : '请选择账户' }}</span><span class="arrow">›</span></div>
        <div class="form-row" @click="showDatePicker = true"><span class="form-label">时间</span><span class="form-value">{{ formatDateTime(selectedDateTime) }}</span><span class="arrow">›</span></div>
        <div class="form-row"><span class="form-label">备注</span><input v-model="note" type="text" class="form-input-inline" placeholder="添加备注..." enterkeyhint="done" /></div>
      </div>
    </div>
    <div class="number-pad">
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
        <button class="pad-btn confirm-btn" :style="{ backgroundColor: currentTypeColor }" @pointerdown="handlePadClick('confirm')" @contextmenu.prevent>确定</button>
      </div>
    </div>
    <transition name="slide-up"><div v-if="showCategoryPicker" class="picker-overlay" @pointerdown.self.prevent="showCategoryPicker = false"><div class="picker-content category-picker-content"><div class="picker-header"><span>选择分类</span><div class="header-actions"><button class="header-btn" @click.stop="openCategoryManage" title="管理分类"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button><button class="header-btn" @click.stop="showAddCategoryInRecord = true" title="添加分类"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button><button class="close-btn" @click="showCategoryPicker = false">✕</button></div></div><div class="category-picker-body"><div class="parent-category-sidebar"><div v-for="category in filteredCategories" :key="category.id" class="parent-category-item" :class="{ active: selectedParentCategory?.id === category.id }" @click="selectParentCategory(category)"><div class="parent-icon-small" v-html="getCategoryIcon(category)"></div><span>{{ category.name }}</span></div></div><div class="child-category-scroll" @scroll="handleCategoryScroll"><div v-for="parent in filteredCategories" :key="parent.id" :id="`parent-section-${parent.id}`" class="parent-section"><div class="parent-section-header"><div class="parent-section-icon" v-html="getCategoryIcon(parent)"></div><span class="parent-section-name">{{ parent.name }}</span><div class="parent-section-divider"></div></div><div class="child-category-grid"><div v-for="child in parent.children" :key="child.id" class="category-item" :class="{ active: selectedCategory?.id === child.id }" @click="selectCategory(child, parent)"><div class="child-icon" v-html="getCategoryIcon(child)"></div><span>{{ child.name }}</span></div></div></div></div></div></div></div></transition>
    <transition name="slide-up"><div v-if="showAddCategoryInRecord" class="picker-overlay" @pointerdown.self.prevent="showAddCategoryInRecord = false"><div class="picker-content"><div class="picker-header"><span>添加新分类</span><button class="close-btn" @click="showAddCategoryInRecord = false">✕</button></div><div class="quick-add-form"><div class="form-group"><label class="form-label">分类名称</label><input v-model="newCategory.name" type="text" class="form-input" placeholder="如：餐饮、交通" maxlength="10" enterkeyhint="done" /></div><div class="form-group"><label class="form-label">分类类型</label><div class="type-selector"><button class="type-btn" :class="{ active: newCategory.type === 'expense' }" @click="newCategory.type = 'expense'">支出</button><button class="type-btn" :class="{ active: newCategory.type === 'income' }" @click="newCategory.type = 'income'">收入</button></div></div><div class="form-actions"><button class="btn-cancel" @click="showAddCategoryInRecord = false">取消</button><button class="btn-confirm" @click="confirmAddCategory">添加</button></div></div></div></div></transition>
    <transition name="slide-up"><div v-if="showAccountPicker" class="picker-overlay" @pointerdown.self.prevent="showAccountPicker = false"><div class="picker-content"><div class="picker-header"><span>选择账户</span><button class="close-btn" @click="showAccountPicker = false">✕</button></div><div class="account-list"><div v-for="account in accounts" :key="account.id" class="account-item" :class="{ active: selectedAccount?.id === account.id }" @click="selectAccount(account)"><span class="account-icon" v-html="getAccountIcon(account)"></span><span class="account-name">{{ account.name }}</span><span class="account-balance">¥{{ account.balance }}</span></div></div></div></div></transition>
    <DateTimeWheel v-model="showDatePicker" :model-datetime="dateTimeInput" @confirm="handleDateTimeConfirm" @cancel="handleDateTimeCancel" @update:model-datetime="handleDateTimeUpdate" />

    <ConfirmDialog
      v-model="showDeleteConfirm"
      title="删除记录"
      message="确定要删除这条记录吗？此操作不可撤销。"
      icon="delete"
      confirm-text="删除"
      confirm-button-type="danger"
      @confirm="confirmDeleteTransaction"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import dayjs from 'dayjs'
import { useAppStore } from '../stores/app'
import { useUiStore } from '../stores/ui'
import { localDatabaseService as databaseService } from '../utils/localDatabase'
import { request } from '../utils/request'
import { hapticFeedback } from '../utils/haptic'
import { getIconByKey, defaultIcon } from '../utils/icons'
import DateTimeWheel from '../components/DateTimeWheel.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()
const ui = useUiStore()

const showToast = (message, type = 'info', duration = 3000) => {
  ui.showToast(message, type, duration)
}

hapticFeedback.init()
const transactionTypes = appStore.transactionTypes

const recordId = ref(null)
const currentType = ref('expense')
const amount = ref('')
const expression = ref('')
const note = ref('')
const selectedCategory = ref(null)
const selectedAccount = ref(null)
const selectedDateTime = ref(new Date())
const dateTimeInput = ref(dayjs().format('YYYY-MM-DDTHH:mm'))
const categories = ref([])
const accounts = ref([])
const showCategoryPicker = ref(false)
const showAccountPicker = ref(false)
const showDatePicker = ref(false)
const showAddCategoryInRecord = ref(false)
const newCategory = ref({ name: '', type: 'expense' })
const selectedParentCategory = ref(null)

const selectParentCategory = (category) => {
  selectedParentCategory.value = category
  scrollToParentCategory(category.id)
}

const openCategoryPicker = () => {
  showCategoryPicker.value = true
  if (filteredCategories.value.length > 0 && !selectedParentCategory.value) {
    selectedParentCategory.value = filteredCategories.value[0]
  }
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

const scrollToParentCategory = (parentId) => {
  const element = document.getElementById(`parent-section-${parentId}`)
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

const handleCategoryScroll = (e) => {
  const container = e.target
  const scrollTop = container.scrollTop
  const containerHeight = container.clientHeight
  let currentParent = null
  let minDistance = Infinity
  const viewportCenter = scrollTop + containerHeight / 2

  for (const parent of filteredCategories.value) {
    const element = document.getElementById(`parent-section-${parent.id}`)
    if (element) {
      const offsetTop = element.offsetTop
      const offsetHeight = element.offsetHeight
      const elementCenter = offsetTop + offsetHeight / 2
      const distance = Math.abs(viewportCenter - elementCenter)
      if (distance < minDistance) {
        minDistance = distance
        currentParent = parent
      }
    }
  }

  if (currentParent && selectedParentCategory.value?.id !== currentParent.id) {
    selectedParentCategory.value = currentParent
    nextTick(() => {
      const sidebar = document.querySelector('.parent-category-sidebar')
      const activeItem = sidebar?.querySelector('.parent-category-item.active')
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

const currentTypeColor = computed(() => {
  const type = transactionTypes.find(t => t.value === currentType.value)
  return type?.color || '#333'
})

const amountLabel = computed(() => {
  const labels = { expense: '支出金额', income: '收入金额' }
  return labels[currentType.value]
})

const displayAmount = computed(() => {
  return amount.value || '0.00'
})

const filteredCategories = computed(() => {
  const type = currentType.value
  const parents = categories.value.filter(c => c.type === type
    && (c.parent_id === null || c.parent_id === undefined || c.parent_id === 0))
  const result = parents.map(parent => {
    const children = categories.value.filter(c => c.type === type
      && (Number(c.parent_id) === Number(parent.id)))
    return { ...parent, children }
  })
  return result
})

const getCategoryIcon = (category) => {
  if (category.custom_icon) {
    return `<img src="${category.custom_icon}" class="category-icon-img" />`
  }
  const iconKey = category.icon
  if (iconKey) {
    const icon = getIconByKey(iconKey)
    return icon.svg
  }
  return defaultIcon.svg
}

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

const goBack = () => {
  router.replace('/transactions')
}

const showDeleteConfirm = ref(false)

const deleteTransaction = () => {
  showDeleteConfirm.value = true
}

const confirmDeleteTransaction = async () => {
  try {
    await request.delete(`/transactions/${recordId.value}`)
    showToast('已删除', 'success')
    hapticFeedback.vibrate('tick')
    goBack()
  } catch (e) {
    console.error('删除失败:', e)
    showToast('删除失败', 'error')
    hapticFeedback.vibrate('heavy')
  }
}

const loadRecord = async () => {
  const id = parseInt(route.params.id)
  if (isNaN(id) || id <= 0) { showToast('记录ID无效', 'error'); goBack(); return }

  recordId.value = id
  try {
    const records = await databaseService.query('SELECT * FROM transactions WHERE id = ?', [id])
    if (records.values && records.values.length > 0) {
      const record = records.values[0]
      currentType.value = record.type || 'expense'
      amount.value = record.amount?.toString() || ''
      note.value = record.note || ''
      selectedDateTime.value = new Date(record.datetime || new Date())
      dateTimeInput.value = dayjs(record.datetime).format('YYYY-MM-DDTHH:mm')

      if (record.category_id) {
        try {
          const catResult = await databaseService.query('SELECT * FROM categories WHERE id = ?', [record.category_id])
          if (catResult.values && catResult.values.length > 0) {
            const cat = catResult.values[0]
            const parentResult = await databaseService.query('SELECT * FROM categories WHERE id = ?', [cat.parent_id])
            let parent = null
            if (parentResult.values && parentResult.values.length > 0) {
              parent = parentResult.values[0]
            }
            selectedCategory.value = { ...cat, parentName: parent?.name }
          }
        } catch (error) { console.error('加载分类失败:', error) }
      }

      if (record.account_id) {
        try {
          const accResult = await databaseService.query('SELECT * FROM accounts WHERE id = ?', [record.account_id])
          if (accResult.values && accResult.values.length > 0) {
            selectedAccount.value = accResult.values[0]
          }
        } catch (error) { console.error('加载账户失败:', error) }
      }
    } else {
      showToast('记录不存在', 'error')
      goBack()
    }
  } catch (error) {
    console.error('加载记录失败:', error)
    showToast('加载失败', 'error')
    goBack()
  }
}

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
    datetime: dayjs(selectedDateTime.value).format('YYYY-MM-DD HH:mm:ss'),
    note: note.value
  }

  try {
    await request.put(`/transactions/${recordId.value}`, data)
    showToast('保存成功', 'success')
    hapticFeedback.vibrate('tick')
    clearInput()
    note.value = ''
    selectedCategory.value = null
    fetchAccounts()
    goBack()
  } catch (error) {
    console.error('保存失败:', error)
    showToast('保存失败', 'error')
    hapticFeedback.vibrate('heavy')
  }
}

onMounted(async () => {
  try { await databaseService.init() }
  catch (error) { console.error('数据库初始化失败:', error); showToast('数据库初始化失败', 'error') }

  fetchCategories()
  fetchAccounts()
  loadRecord()
})
</script>

<style scoped>
.record-page { height: 100dvh; min-height: 100dvh; display: flex; flex-direction: column; background-color: var(--bg-secondary); overflow: hidden; padding: 0; box-sizing: border-box }
.page-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; padding-top: calc(8px + env(safe-area-inset-top, 33px)); background-color: var(--bg-secondary); border-bottom: 1px solid var(--border-color); flex-shrink: 0; min-height: 56px; box-sizing: border-box }
.nav-btn { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: transparent; border: none; border-radius: 20px; color: var(--text-primary); cursor: pointer; transition: background 0.2s }
.nav-btn:active { background: var(--bg-hover) }
.page-title { font-size: 18px; font-weight: 600; color: var(--text-primary); margin: 0 }
.confirm-btn { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: transparent; border: none; border-radius: 20px; cursor: pointer; transition: background 0.2s }
.confirm-btn:active { background: var(--bg-hover) }
/* 支出/收入分段滑块：与记账页保持同一套控件，不再用旧的小字下划线 tab */
.seg-control { position: relative; display: flex; background-color: var(--bg-tertiary); border-radius: var(--radius-md); padding: 3px; gap: 3px; margin: 8px 16px 4px; flex-shrink: 0 }
.seg-thumb { position: absolute; top: 3px; bottom: 3px; left: 3px; width: calc((100% - 9px) / 2); border-radius: var(--radius-sm); background-color: var(--bg-elevated); box-shadow: var(--shadow); pointer-events: none; transition: transform 0.28s cubic-bezier(0.2, 0, 0, 1); will-change: transform }
.seg-thumb.right { transform: translateX(calc(100% + 3px)) }
.seg-item { position: relative; z-index: 1; flex: 1; text-align: center; font-size: 14px; font-weight: 600; letter-spacing: 0.02em; color: var(--text-muted); cursor: pointer; padding: 8px 0; border-radius: var(--radius-sm); transition: color 0.2s ease }
.amount-display { background-color: var(--bg-secondary); padding: 4px 16px 8px; text-align: center; flex-shrink: 0 }
.amount-label { font-size: 12px; letter-spacing: 0.06em; color: var(--text-muted); margin-bottom: 4px }
.amount-value { font-size: 34px; line-height: 42px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums }
.currency { font-size: 18px; line-height: 22px; font-weight: 600; margin-right: 4px }
.number { font-size: 34px; line-height: 42px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums }
.expression { font-size: 11px; color: var(--text-muted); margin-top: 2px; min-height: 14px }
.form-scroll { flex: 1; overflow-y: auto; min-height: 0; padding-bottom: calc(240px + var(--nav-bar-height, env(safe-area-inset-bottom, 0px))); -webkit-mask-image: linear-gradient(to bottom, black 90%, transparent 100%); mask-image: linear-gradient(to bottom, black 90%, transparent 100%) }
.form-section { background-color: var(--bg-tertiary); margin: 2px 12px; border-radius: var(--radius-lg); overflow: hidden }
.form-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; min-height: 52px; border-bottom: 1px solid var(--border-color); position: relative }
.form-row:last-child { border-bottom: none }
.form-label { min-width: 50px; font-size: 14px; color: var(--text-secondary); flex-shrink: 0; margin: 0; line-height: 1; display: inline-flex; align-items: center }
.form-value { flex: 1; font-size: 15px; font-weight: 500; color: var(--text-primary); text-align: right; margin: 0; line-height: 1; display: inline-flex; align-items: center; justify-content: flex-end }
.form-value.placeholder { color: var(--text-muted); font-weight: 400 }
.arrow { color: var(--text-disabled); font-size: 16px; flex-shrink: 0; margin-left: 6px; line-height: 1; display: inline-flex; align-items: center }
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
.pad-btn.confirm-btn {
  grid-column: span 2 !important;
  width: auto !important;
  height: 50px !important;
  color: white;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.06em;
  box-shadow: var(--shadow);
}
.pad-btn.confirm-btn:active { transform: scale(0.96); filter: brightness(0.95) }
.pad-btn.delete-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  grid-column: span 2;
  height: 50px;
  color: var(--text-secondary);
}
.picker-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(0, 0, 0, 0.5); z-index: 200; display: flex; align-items: flex-end }
.picker-content { width: 100%; max-width: 768px; margin: 0 auto var(--nav-bar-height, env(safe-area-inset-bottom, 0px)); background-color: var(--bg-primary); border-radius: var(--radius-lg) var(--radius-lg) 0 0; max-height: 85vh; overflow-y: auto; -webkit-overflow-scrolling: touch }
.picker-header { display: flex; justify-content: space-between; align-items: center; padding: 16px; border-bottom: 1px solid var(--border-color); font-size: 16px; font-weight: 500 }
.header-actions { display: flex; gap: 4px; align-items: center }
.header-btn { min-width: 48px; min-height: 48px; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; background: none; border: none; border-radius: var(--radius, 8px); color: var(--primary-color, #f59e0b); cursor: pointer; transition: all 0.2s ease; -webkit-tap-highlight-color: transparent; touch-action: manipulation }
.header-btn:hover { background: rgba(245, 158, 11, 0.08) }
.header-btn:active { background: rgba(245, 158, 11, 0.12); transform: scale(0.95) }
.header-btn:focus-visible { outline: 2px solid var(--primary-color, #f59e0b); outline-offset: 2px }
.header-btn svg { width: 22px; height: 22px; stroke-width: 2 }
.close-btn { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; background: none; border: none; border-radius: 8px; color: var(--text-secondary, #4B5563); font-size: 20px; cursor: pointer; transition: background 0.2s ease; -webkit-tap-highlight-color: transparent; margin-left: 4px }
.close-btn:active { background: var(--bg-tertiary, #F3F4F6) }
.quick-add-form { padding: 20px }
.quick-add-form .form-group { margin-bottom: 20px }
.quick-add-form .form-label { display: block; font-size: 14px; color: var(--text-secondary); margin-bottom: 12px }
.quick-add-form .form-input { width: 100%; padding: 14px 16px; font-size: 16px; background: var(--bg-secondary, #FFFFFF); border: 1px solid var(--border-color, #E5E7EB); border-radius: 8px; color: var(--text-primary, #1F2937); outline: none; transition: border-color 0.2s }
.quick-add-form .form-input:focus { border-color: var(--primary-color, #f59e0b) }
.quick-add-form .form-input::placeholder { color: var(--text-muted, #9CA3AF) }
.type-selector { display: flex; gap: 12px }
.type-btn { flex: 1; padding: 14px; background: var(--bg-secondary, #FFFFFF); border: 2px solid var(--border-color, #E5E7EB); border-radius: 8px; color: var(--text-secondary, #4B5563); font-size: 16px; font-weight: 500; cursor: pointer; transition: all 0.2s; -webkit-tap-highlight-color: transparent }
.type-btn.active { border-color: var(--primary-color, #f59e0b); background: rgba(245, 158, 11, 0.1); color: var(--primary-color, #f59e0b) }
.type-btn:active { background: var(--bg-tertiary, #F3F4F6) }
.form-actions { display: flex; gap: 12px; margin-top: 24px }
.form-actions button { flex: 1; padding: 14px; border: none; border-radius: 8px; font-size: 16px; font-weight: 500; cursor: pointer; transition: opacity 0.2s; -webkit-tap-highlight-color: transparent }
.form-actions .btn-cancel { background: var(--bg-secondary, #FFFFFF); color: var(--text-secondary, #4B5563) }
.form-actions .btn-confirm { background: var(--primary-color, #f59e0b); color: white }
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
.parent-section-header { display: flex; align-items: center; gap: 8px; padding: 8px 0; margin-bottom: 8px; position: sticky; top: 0; background-color: var(--bg-primary); z-index: 1 }
.parent-section-icon { width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; color: var(--text-muted) }
.parent-section-name { font-size: 13px; font-weight: 500; color: var(--text-secondary); white-space: nowrap }
.parent-section-divider { flex: 1; height: 1px; background: linear-gradient(to right, var(--border-color), transparent); margin-left: 4px }
.child-category-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px }
.category-item { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 8px; text-align: center; background-color: var(--bg-secondary); border-radius: var(--radius); font-size: 14px; cursor: pointer; transition: all 0.2s }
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
</style>
